import { addDays, DISCIPLINES, DOCON, draft, ME, PROJECTS, subjectFor, target, today, VIEW, type Doc, type Item, type Project, type Purpose, type State, type Transmittal } from './model.ts'

/** Invented data. Replace this module with API calls when the server exists. */
const TITLES: Record<string, string[]> = {
  Process: ['Process flow diagram, fuel gas system', 'P&ID, fuel gas metering skid', 'P&ID, lube oil system', 'P&ID, cooling water system', 'Heat and mass balance', 'Line list', 'Process datasheet, fuel gas filter', 'Operating philosophy', 'Relief load summary', 'Utility consumption list'],
  Instrument: ['Datasheet for pressure regulator valve', 'Datasheet for on-off valve', 'Datasheet for pressure safety valve', 'Datasheet for pressure gauge', 'Datasheet for pressure transmitter', 'Datasheet for flow transmitter', 'Datasheet for level transmitter', 'Datasheet for temperature gauge', 'Instrument index', 'Instrument hook-up drawing', 'Cable schedule, instrument'],
  'Mechanical rotating': ['Datasheet for lube oil pump', 'Datasheet for cooling water pump', 'Datasheet for air compressor', 'General arrangement, compressor skid', 'Performance curve, cooling water pump', 'Vibration test procedure', 'Specification for centrifugal pump', 'Lubricant schedule'],
  'Mechanical static': ['Calculation for lube oil storage tank', 'General arrangement, air receiver', 'Datasheet for heat exchanger', 'Nozzle load calculation', 'Welding procedure specification', 'Hydrotest procedure'],
  Electrical: ['Single line diagram, 11 kV', 'Cable sizing calculation', 'Datasheet for motor control centre', 'Earthing layout', 'Lighting layout', 'Load list'],
  Piping: ['Plot plan', 'Piping general arrangement, engine hall', 'Isometric drawings, fuel gas', 'Pipe support standard', 'Stress analysis report'],
}
const kind = (t: string) => t.startsWith('Datasheet') || t.includes('datasheet') ? 'DAT' : /P&ID|diagram|layout|arrangement|drawing|Plot|Isometric/.test(t) ? 'DWG' : /alculation|analysis|balance/.test(t) ? 'CAL' : /pecification|standard/.test(t) ? 'SPC' : 'DOC'
/** By position in the project's code list: approved, with comments, revise, information. */
const COMMENT = ['', 'Update the marked-up notes and resubmit.', 'Design basis does not match the latest process data. Revise and resubmit.', '']
const REVIEWER: Record<string, string> = {
  Process: 'process.lead', Instrument: 'instrument.lead', 'Mechanical rotating': 'rotating.lead', 'Mechanical static': 'static.lead', Electrical: 'electrical.lead', Piping: 'piping.lead',
}
export const CONTACTS = [
  ...Object.entries(REVIEWER).flatMap(([d, u]) => [
    { email: `${u}@client.example`, role: 'Lead engineer', discipline: d },
    { email: `${u.replace('lead', 'engineer')}@client.example`, role: 'Engineer', discipline: d },
  ]),
  { email: DOCON[0], role: 'Lead', discipline: 'Document control' },
  { email: 'project.manager@client.example', role: 'Project', discipline: 'Project' },
]
export const PO_LIST = Object.keys(DISCIPLINES).map(d => ({ discipline: d, consultant: 'MiCE Enjinering', pics: [ME, 'engineer@mice.example'] }))
export const leadOf = (discipline: string) => `${REVIEWER[discipline]}@client.example`

export function sampleState(project: Project): State {
  const at = PROJECTS.indexOf(project)
  const now = today(), docs: Doc[] = [], trns: Transmittal[] = []
  // Submissions made on one day in one discipline travel in one transmittal, as they would in practice.
  const batches = new Map<string, { d: string; day: number; rows: { doc: Doc; rev: number; code?: number; reply?: number }[] }>()
  const codes = [0, undefined, 1, 0, undefined, 2, 3, 0, 1, undefined, 0]
  let n = at * 3
  for (const [d, titles] of Object.entries(TITLES)) titles.slice(0, titles.length - at).forEach((title, i) => {
    const doc: Doc = {
      no: `${project.prefix}-${DISCIPLINES[d]}-${kind(title)}-${String(i + 1).padStart(4, '0')}`,
      ownNo: `MC-${1200 + n}`, title, discipline: d, plan: addDays(now, -150 + (i % 5) * 7), revs: [],
    }
    docs.push(doc)
    const last = codes[n % codes.length], rounds = n % 9 === 8 ? 0 : 1 + (n % 3)
    if (!rounds) doc.plan = addDays(now, n % 2 ? 12 : -6)
    // An unanswered last round is recent, so some reviews are still inside their due date.
    const end = last !== undefined ? -26 - (i % 3) * 7 : i % 2 ? -5 : -23
    for (let r = 0; r < rounds; r++) {
      const day = end - (rounds - 1 - r) * 40, final = r === rounds - 1
      const code = final ? last : r ? 1 : 2
      const key = `${d}|${day}`
      if (!batches.has(key)) batches.set(key, { d, day, rows: [] })
      batches.get(key)!.rows.push({ doc, rev: r, code, reply: code === undefined ? undefined : 9 + ((n + r) % 4) * 3 })
    }
    n++
  })
  const seq: Record<string, number> = {}
  for (const b of [...batches.values()].sort((x, y) => x.day - y.day)) {
    const no = `${project.code}-${DISCIPLINES[b.d]}-CST-CLT-T-${String(seq[b.d] = (seq[b.d] || 0) + 1).padStart(4, '0')}`
    const sent = addDays(now, b.day), due = addDays(sent, 14), lead = leadOf(b.d)
    const base = { discipline: b.d, cc: DOCON, type: 'Public' as const, attachments: [] }
    const items = b.rows.map(({ doc, rev }) => {
      const purpose: Purpose = rev === 0 ? 'IFA' : rev === 1 ? 'IFI' : 'IFC', r = `${rev}A`
      return { file: `${doc.no}_${r}_${purpose}.pdf`, docNo: doc.no, title: doc.title, rev: r, purpose, due, remark: '' }
    })
    trns.push({ ...base, id: `t${trns.length + 1}`, no, dir: 'Consultant to client', subject: subjectFor(project, b.d), from: ME, to: [lead], sent, due, status: 'Sent', items, body: '<p>Dear all,</p><p>Please find the attached documents for your review.</p>' })
    const byReply = new Map<number, number[]>()
    b.rows.forEach((x, i) => { if (x.reply) byReply.set(x.reply, [...(byReply.get(x.reply) || []), i]) })
    b.rows.forEach((x, i) => { const it = items[i]; x.doc.revs.unshift({ transmittal: no, prevDue: x.doc.revs[0]?.responded ? addDays(x.doc.revs[0].responded, project.resubmitDays) : x.doc.plan, sent, rev: it.rev, purpose: it.purpose, due, file: it.file }) });
    [...byReply].sort((a, z) => a[0] - z[0]).forEach(([after, idx], k) => {
      const returnNo = `${no}-RETURN-${String(k + 1).padStart(3, '0')}`, responded = addDays(sent, after), nextDue = addDays(responded, project.resubmitDays)
      const back = idx.map(i => {
        const { doc, code: at } = b.rows[i], r = doc.revs[0], { code } = project.codes[at!]
        Object.assign(r, { responded, returnNo, code, comment: COMMENT[at!], returnFile: r.file.replace('.pdf', `_${code}.pdf`) })
        return { ...items[i], file: r.returnFile!, remark: code }
      })
      trns.push({ ...base, id: `t${trns.length + 1}`, no: returnNo, dir: 'Client to consultant', subject: `${subjectFor(project, b.d)} (return)`, from: lead, to: [ME], sent: responded, due: nextDue, status: 'FYI', items: back, body: '<p>Dear MiCE team,</p><p>The reviewed documents are returned with their review codes. Please act on the comments by the due date.</p>' })
    })
  }
  trns.push(draft(project, 'Instrument', { id: 'draft1', to: [leadOf('Instrument')], body: '<p>Dear all,</p><p>Please find the attached instrument documents for your review.</p>' }))
  return { project, docs, trns, view: VIEW, views: [] }
}

/** Valid names plus one invalid one, so the upload checks can be tried without real files. */
export function sampleFiles({ docs, project }: Pick<State, 'docs' | 'project'>, discipline: string, waiting: Item[] = []): string[] {
  const name = (d: Doc, i?: Item) => `${d.no}_${i?.rev || `${d.revs.length}A`}_${i?.purpose || (d.revs.length > 1 ? 'IFC' : 'IFI')}.pdf`
  if (waiting.length) return waiting.map(i => name(docs.find(d => d.no === i.docNo)!, i))
  const open = docs.filter(d => d.revs.length && target(d, project) && (!discipline || d.discipline === discipline))
  const picked = discipline ? open.slice(0, 2) : open.filter((d, i) => open.findIndex(x => x.discipline === d.discipline) === i || i % 3 === 0)
  return [...picked.map(d => name(d)), 'Datasheet final (2).pdf']
}
