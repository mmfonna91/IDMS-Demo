export type Purpose = 'IFA' | 'IFI' | 'IFC'
export type Code = 'AP' | 'AC' | 'RE' | 'NC'
export type DocState = 'Not submitted' | 'Open contractor' | 'Open vendor' | 'Ready for final'

export interface Revision {
  transmittal: string
  prevDue: string
  sent: string
  rev: string
  purpose: Purpose
  due: string
  file: string
  responded?: string
  returnNo?: string
  code?: Code
  nextDue?: string
  comment?: string
  response?: string
  returnFile?: string
}
export interface Doc {
  no: string
  vendorNo: string
  title: string
  discipline: string
  plan: string
  /** Newest first. */
  revs: Revision[]
}
export interface Item { file: string; docNo: string; title: string; rev: string; purpose: Purpose; due: string; remark: string }
export interface Transmittal {
  id: string
  no: string
  dir: 'Vendor to contractor' | 'Contractor to vendor'
  discipline: string
  subject: string
  from: string
  to: string[]
  cc: string[]
  sent: string
  due: string
  type: 'Public' | 'Private'
  status: 'Draft' | 'Sent' | 'FYI'
  body: string
  items: Item[]
  attachments: string[]
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Local calendar date as yyyy-mm-dd. toISOString would shift the day in UTC+7. */
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const today = () => iso(new Date())
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const fmt = (s?: string) => { if (!s) return ''; const d = parse(s); return `${pad(d.getDate())}-${MONTHS[d.getMonth()]}-${d.getFullYear()}` }

/** "On time" or "Delay n", comparing a due date with the date it happened (or today). */
export const delay = (due?: string, actual?: string) => {
  if (!due) return ''
  const n = daysBetween(due, actual || today())
  return n > 0 ? `Delay ${n}` : 'On time'
}

/** AP and NC close the review; AC and RE send the document back to the vendor. */
export function docState(d: Doc): DocState {
  const r = d.revs[0]
  if (!r) return 'Not submitted'
  if (!r.code) return 'Open contractor'
  return r.code === 'AP' || r.code === 'NC' ? 'Ready for final' : 'Open vendor'
}
export function isLate(d: Doc): boolean {
  const s = docState(d), r = d.revs[0], t = today()
  if (s === 'Not submitted') return t > d.plan
  if (s === 'Open contractor') return t > r.due
  if (s === 'Open vendor') return !!r.nextDue && t > r.nextDue
  return false
}

export const PURPOSES: Purpose[] = ['IFA', 'IFI', 'IFC']

/** Checks an upload against DOCNO_REV_STATUS.pdf or .zip and the vendor document list. */
export function readFileName(file: string, docs: Doc[], discipline: string, taken: string[]): { item: Omit<Item, 'due' | 'remark'> } | { error: string } {
  const m = /^([^_]+)_([0-9]+[A-Z]?)_([A-Z]{3})\.(pdf|zip)$/i.exec(file)
  if (!m) return { error: 'Name must be DOCNO_REV_STATUS.pdf or DOCNO_REV_STATUS.zip' }
  const no = m[1].toUpperCase(), rev = m[2].toUpperCase(), purpose = m[3].toUpperCase() as Purpose
  if (!PURPOSES.includes(purpose)) return { error: `Status ${purpose} is not IFA, IFI or IFC` }
  const doc = docs.find(d => d.no === no)
  if (!doc) return { error: `${no} is not in the vendor document list` }
  if (doc.discipline !== discipline) return { error: `${no} belongs to ${doc.discipline}, not to the selected PO` }
  if (doc.revs.some(r => r.rev === rev)) return { error: `${no} revision ${rev} was already submitted` }
  if (taken.includes(no)) return { error: `${no} is already in this transmittal` }
  return { item: { file, docNo: no, title: doc.title, rev, purpose } }
}

export interface Project { code: string; prefix: string; name: string; employer: string }
/** Invented projects. */
export const PROJECTS: Project[] = [
  { code: '24117', prefix: 'TB', name: 'Tanjung Baru Gas Engine Power Plant 60 MW', employer: 'PT Contoh Energi' },
  { code: '25042', prefix: 'SR', name: 'Sungai Rimba Gas Processing Plant Upgrade', employer: 'PT Contoh Gas' },
  { code: '25108', prefix: 'PK', name: 'Pulau Karang LNG Receiving Terminal', employer: 'PT Contoh Terminal' },
  { code: '26015', prefix: 'BM', name: 'Bukit Merah Substation 150 kV', employer: 'PT Contoh Listrik' },
]
export const ME = 'docon@vendor.example'
export const DOCON = ['doc.control@contractor.example', 'doc.control2@contractor.example']
export const DISCIPLINES: Record<string, string> = {
  Process: 'PRS', Instrument: 'INC', 'Mechanical rotating': 'ROT', 'Mechanical static': 'STA', Electrical: 'ELE', Piping: 'PIP',
}
export const nextNumber = (project: Project, trns: Transmittal[], discipline: string) => {
  const used = trns.filter(t => t.dir === 'Vendor to contractor' && t.discipline === discipline && t.no).map(t => Number(t.no.slice(-4)))
  return `${project.code}-${DISCIPLINES[discipline]}-VND-CTR-T-${String(Math.max(0, ...used) + 1).padStart(4, '0')}`
}

/** Everything that belongs to one project. */
export interface State { project: Project; docs: Doc[]; trns: Transmittal[] }

/** Sending gives the draft its number and adds a revision to each document in it. */
export function sendDraft(s: State, id: string): State {
  const t = s.trns.find(x => x.id === id)
  if (!t || t.status !== 'Draft') return s
  const no = nextNumber(s.project, s.trns, t.discipline), sent = today()
  return {
    ...s,
    trns: s.trns.map(x => x.id === id ? { ...x, no, sent, status: 'Sent' } : x),
    docs: s.docs.map(d => {
      const i = t.items.find(x => x.docNo === d.no)
      if (!i) return d
      const last = d.revs[0]
      return { ...d, revs: [{ transmittal: no, prevDue: last?.nextDue || d.plan, sent, rev: i.rev, purpose: i.purpose, due: i.due, file: i.file }, ...d.revs] }
    }),
  }
}
