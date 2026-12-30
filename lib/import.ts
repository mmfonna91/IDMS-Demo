import { addDays, DISCIPLINES, fmt, iso, nameOf, today, type Doc, type Project, type State } from './model.ts'
import { workbook } from './xlsx.ts'

/** Reads a document list from Excel or CSV and checks every row before anything is added. */
export interface Line { row: number; cells: string[] }
export type Result = 'New' | 'Update' | 'No change' | 'Error'
export interface Check { row: number; no: string; ownNo: string; title: string; discipline: string; plan: string; pic: string; picId: string; result: Result; problem: string }

export const COLUMNS = ['Document no.', 'Document title', 'Discipline', 'First submission plan', 'Responsible', 'Consultant doc no.']
/** The last column may be left out. */
export const REQUIRED = COLUMNS.slice(0, 5)
const EXAMPLE = 'EXAMPLE-0001', LIMIT = 50e6
export const template = () => workbook('Document list', [COLUMNS, [EXAMPLE, 'This example row is skipped. Replace it or leave it.', 'Process', '15-Jan-2027', 'Engineer', 'MC-1001']])

async function unzip(b: Uint8Array): Promise<Map<string, () => Promise<string>>> {
  const v = new DataView(b.buffer, b.byteOffset, b.length), dec = new TextDecoder(), out = new Map<string, () => Promise<string>>()
  let end = b.length - 22
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('not a zip')
  let p = v.getUint32(end + 16, true)
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true)
    out.set(dec.decode(b.subarray(p + 46, p + 46 + n)), async () => {
      if (full > LIMIT) throw new Error('too large')
      const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.slice(start, start + size)
      return method ? new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : dec.decode(data)
    })
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
  }
  return out
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plain = (s: string) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : NAMED[n] ?? m)
/** All elements with this name, with or without a namespace prefix. */
const each = (xml: string, name: string) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(?=[\\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map(m => ({ attr: m[1], body: m[2] || '' }))
const attr = (s: string, name: string) => plain(new RegExp(`(?:^|\\s)${name}=["']([^"']*)["']`).exec(s)?.[1] || '')
const text = (xml: string) => each(xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map(t => plain(t.body)).join('')
const column = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

async function readExcel(b: Uint8Array): Promise<Line[]> {
  const zip = await unzip(b), part = async (name: string) => await zip.get(name)?.() ?? ''
  const book = await part('xl/workbook.xml'), first = attr(each(book, 'sheet')[0]?.attr || '', 'r:id')
  const target = each(await part('xl/_rels/workbook.xml.rels'), 'Relationship').map(r => r.attr).find(a => attr(a, 'Id') === first)
  const path = attr(target || '', 'Target'), xml = await part(path.startsWith('/') ? path.slice(1) : `xl/${path}`)
  if (!xml) throw new Error('no sheet')
  const shared = each(await part('xl/sharedStrings.xml'), 'si').map(s => text(s.body))
  return each(xml, 'row').map((r, i) => {
    const cells: string[] = []
    each(r.body, 'c').forEach((c, k) => {
      const ref = attr(c.attr, 'r'), type = attr(c.attr, 't'), v = plain(each(c.body, 'v')[0]?.body || '')
      cells[ref ? column(ref) : k] = (type === 's' ? shared[Number(v)] || '' : type === 'inlineStr' ? text(c.body) : type === 'e' ? '' : v).trim()
    })
    return { row: Number(attr(r.attr, 'r')) || i + 1, cells: Array.from(cells, c => c || '') }
  })
}

function readCsv(s: string): Line[] {
  const head = s.split('\n', 1)[0], by = [';', '\t', ','].reduce((a, c) => head.split(c).length > head.split(a).length ? c : a)
  const rows: string[][] = [[]]
  let cell = '', quoted = false
  const push = () => { rows[rows.length - 1].push(cell.trim()); cell = '' }
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += c; i++ } else quoted = false }
    else if (c === '"' && !cell.trim()) { cell = ''; quoted = true }
    else if (c === by) push()
    else if (c === '\n') { push(); rows.push([]) }
    else if (c !== '\r') cell += c
  }
  push()
  return rows.map((cells, i) => ({ row: i + 1, cells }))
}
export const readList = async (name: string, b: Uint8Array): Promise<Line[]> => /\.csv$/i.test(name) ? readCsv(new TextDecoder().decode(b)) : readExcel(b)

const MONTH = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), LOCAL: Record<string, string> = { mei: 'may', agu: 'aug', agt: 'aug', okt: 'oct', des: 'dec' }
/** An Excel date, 15-Jan-2027, 2027-01-15, or day first as in 15/01/2027. Returns '' when it is none of these. */
export function readDate(s: string): string {
  if (/^\d{5}(\.\d+)?$/.test(s)) return iso(new Date(1899, 11, 30 + Math.floor(Number(s))))
  let y = 0, m = 0, d = 0, x = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s)
  if (x) [y, m, d] = [Number(x[1]), Number(x[2]), Number(x[3])]
  else if ((x = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [d, m, y] = [Number(x[1]), Number(x[2]), Number(x[3])]
  else if ((x = /^(\d{1,2})[ -]([a-z]{3})[a-z]*[ -](\d{4})$/i.exec(s))) { const k = x[2].toLowerCase(); d = Number(x[1]); m = MONTH.indexOf(LOCAL[k] || k) + 1; y = Number(x[3]) }
  const t = new Date(y, m - 1, d)
  return y >= 2000 && y < 2100 && m && t.getMonth() === m - 1 && t.getDate() === d ? iso(t) : ''
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const NAMES = [['documentno', 'documentnumber', 'docno'], ['documenttitle', 'title'], ['discipline'], ['firstsubmissionplan', 'firstplan', 'plandate'], ['responsible', 'responsibleperson', 'pic'], ['consultantdocno', 'consultantdocumentno']]

export function checkList(lines: Line[], docs: Doc[], p: Project): { rows: Check[] } | { error: string } {
  const at = lines.slice(0, 20).findIndex(l => l.cells.some(c => NAMES[0].includes(key(c))))
  if (at < 0) return { error: 'No column named "Document no." was found. Use the column names shown above.' }
  const heads = lines[at].cells.map(key), pos = NAMES.map(n => heads.findIndex(h => n.includes(h)))
  const missing = REQUIRED.filter((_, i) => pos[i] < 0)
  if (missing.length) return { error: `Missing ${missing.length > 1 ? 'columns' : 'column'}: ${missing.join(', ')}.` }
  const seen = new Set<string>(), rows: Check[] = [], equal = (a: string, b: string) => !!b && a.toLowerCase() === b.toLowerCase()
  for (const { row, cells } of lines.slice(at + 1)) {
    const [rawNo, title, disc, date, who, ownNo] = pos.map(p => p < 0 ? '' : cells[p] || ''), no = rawNo.toUpperCase()
    if (!(no || title || disc || date || who || ownNo) || no === EXAMPLE) continue
    const discipline = p.disciplines.find(d => [d.name, d.code, DISCIPLINES[d.name] || d.code].some(x => equal(x, disc)))?.name || ''
    const pic = p.users.find(u => u.role !== 'External' && [u.email, u.id].some(x => equal(x, who)))?.id || p.users.find(u => u.role !== 'External' && equal(u.name, who))?.id || ''
    const plan = readDate(date), old = docs.find(d => d.no === no), bad: string[] = []
    if (!no) bad.push('Document no. is empty')
    else if (!/^[A-Z0-9.-]+$/.test(no)) bad.push('Document no. may only have letters, numbers, dots and hyphens')
    else if (seen.has(no)) bad.push('Document no. appears twice in this file')
    if (!title) bad.push('Document title is empty')
    if (!discipline) bad.push(disc ? `Discipline "${disc}" is not known` : 'Discipline is empty')
    else if (old?.revs.length && old.discipline !== discipline) bad.push(`Already submitted under ${old.discipline}`)
    if (!plan) bad.push(date ? `Date "${date}" cannot be read` : 'First submission plan is empty')
    if (!pic) bad.push(who ? `Responsible "${who}" is not a user` : 'Responsible is empty')
    if (no) seen.add(no)
    const same = old && old.title === title && old.discipline === discipline && old.plan === plan && old.pic === pic && (!ownNo || old.ownNo === ownNo)
    rows.push({ row, no, ownNo, title, discipline: discipline || disc, plan: plan || date, pic: pic ? nameOf(pic, p) : who, picId: pic, result: bad.length ? 'Error' : !old ? 'New' : same ? 'No change' : 'Update', problem: bad.join('. ') })
  }
  return rows.length ? { rows } : { error: 'The file has no documents below the column names.' }
}

/** Adds new documents and updates existing ones. Rows with errors are left out, and revisions are never touched. */
export function applyList(s: State, rows: Check[]): State {
  const of = (r: Check) => ({ no: r.no, title: r.title, discipline: r.discipline, plan: r.plan, pic: r.picId }), up = new Map(rows.filter(r => r.result === 'Update').map(r => [r.no, r]))
  return { ...s, docs: [
    ...s.docs.map(d => { const r = up.get(d.no); return r ? { ...d, ...of(r), ownNo: r.ownNo || d.ownNo } : d }),
    ...rows.filter(r => r.result === 'New' && !s.docs.some(d => d.no === r.no)).map(r => ({ ...of(r), ownNo: r.ownNo, revs: [] })),
  ] }
}

/** A small list with new, changed and faulty rows, so the import can be tried without a file. */
export function sampleList(p: Project, docs: Doc[]): Uint8Array {
  const old = docs.find(d => !d.revs.length) || docs[0], ds = [...new Set(docs.map(d => d.discipline))], who = (id: string) => nameOf(id, p) || p.users.find(u => u.role !== 'External')!.name, day = (n: number) => fmt(addDays(today(), n))
  const row = (k: number, title: string, days: number) => { const d = ds[k % ds.length]; return [`${p.prefix}-${p.disciplines.find(x => x.name === d)?.code || 'GEN'}-DOC-${9001 + k}`, title, d, day(days), who(docs.find(x => x.discipline === d)!.pic), `MC-${9001 + k}`] }
  return workbook('Document list', [COLUMNS,
    row(0, 'General notes and symbols', 3), row(1, 'Material take-off', 6), row(2, 'Installation details', 20), row(3, 'As-built mark-up', 34),
    [old.no, old.title, old.discipline, day(5), who(old.pic), ''],
    row(0, 'General notes and symbols', 3),
    [`${p.prefix}-XXX-DOC-9005`, 'Landscape plan', 'Landscape', '31/02/2027', 'Nobody', ''],
  ])
}
