export type Purpose = 'IFA' | 'IFI' | 'IFC'
/** One review code of a project. `closes` ends the review; otherwise the document goes back to the consultant. */
export interface ReviewCode { code: string; label: string; closes: boolean }
export type DocState = 'Not submitted' | 'Open client' | 'Open consultant' | 'Ready for final'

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
  code?: string
  /** A target set by hand. Without it the target follows the last received date and the project's own number of days. */
  nextDue?: string
  comment?: string
  response?: string
  returnFile?: string
}
export interface Doc {
  no: string
  ownNo: string
  title: string
  discipline: string
  /** Id of the user who must submit it. The reminder goes to this person. */
  pic: string
  plan: string
  /** Newest first. */
  revs: Revision[]
}
/** `file` is empty until the consultant attaches one. */
export interface Item { file: string; docNo: string; title: string; rev: string; purpose: Purpose; due: string; remark: string }
export interface Transmittal {
  id: string
  no: string
  dir: 'Consultant to client' | 'Client to consultant'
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
  log?: LogEntry[]
}
export interface LogEntry { date: string; by: string; text: string }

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

/** The project's own code list decides whether a reviewed document is finished or goes back. */
export function docState(d: Doc, codes: ReviewCode[]): DocState {
  const r = d.revs[0]
  if (!r) return 'Not submitted'
  if (!r.code) return 'Open client'
  return codes.find(c => c.code === r.code)?.closes ? 'Ready for final' : 'Open consultant'
}
/** What MiCE must submit next: the first planned date, or after a return a date counted from the last received date. */
export function target(d: Doc, p: Project): string {
  const s = docState(d, p.codes), r = d.revs[0]
  return s === 'Not submitted' ? d.plan : s === 'Open consultant' ? r.nextDue || addDays(r.responded!, p.resubmitDays) : ''
}
/** "Delay 3", "Due today", "Due in 5 days" inside the reminder period, "In 20 days" beyond it. */
export function dueText(date: string, p: Project): string {
  if (!date) return ''
  const n = daysBetween(today(), date), days = `${n} ${n === 1 ? 'day' : 'days'}`
  return n < 0 ? `Delay ${-n}` : !n ? 'Due today' : n <= p.remindDays ? `Due in ${days}` : `In ${days}`
}
/** Documents due now or soon, most urgent first: a person's own, or everyone's for Document Control. */
export const reminders = ({ docs, project }: Pick<State, 'docs' | 'project'>, user: User): Doc[] => {
  const until = addDays(today(), project.remindDays), t = (d: Doc) => target(d, project)
  return docs.filter(d => (user.docon || d.pic === user.id) && t(d) && t(d) <= until).sort((a, b) => t(a) < t(b) ? -1 : t(a) > t(b) ? 1 : 0)
}
export function isLate(d: Doc, p: Project): boolean {
  const s = docState(d, p.codes), t = today()
  return s === 'Open client' ? t > d.revs[0].due : !!target(d, p) && t > target(d, p)
}

export const PURPOSES: Purpose[] = ['IFA', 'IFI', 'IFC']

/** Checks an upload against DOCNO_REV_STATUS.pdf or .zip and the project document list. An empty discipline accepts every discipline. */
export function readFileName(file: string, docs: Doc[], discipline: string, taken: string[]): { item: Omit<Item, 'due' | 'remark'> } | { error: string } {
  const m = /^([^_]+)_([0-9]+[A-Z]?)_([A-Z]{3})\.(pdf|zip)$/i.exec(file)
  if (!m) return { error: 'Name must be DOCNO_REV_STATUS.pdf or DOCNO_REV_STATUS.zip' }
  const no = m[1].toUpperCase(), rev = m[2].toUpperCase(), purpose = m[3].toUpperCase() as Purpose
  if (!PURPOSES.includes(purpose)) return { error: `Status ${purpose} is not IFA, IFI or IFC` }
  const doc = docs.find(d => d.no === no)
  if (!doc) return { error: `${no} is not in the project document list` }
  if (discipline && doc.discipline !== discipline) return { error: `${no} belongs to ${doc.discipline}, not to the selected discipline` }
  if (doc.revs.some(r => r.rev === rev)) return { error: `${no} revision ${rev} was already submitted` }
  if (taken.includes(no)) return { error: `${no} is already in this transmittal` }
  return { item: { file, docNo: no, title: doc.title, rev, purpose } }
}

export interface Project { code: string; prefix: string; name: string; service: string; place: string; client: string; reviewDays: number; resubmitDays: number; remindDays: number; codes: ReviewCode[] }
const codes = (...rows: [string, string, boolean][]): ReviewCode[] => rows.map(([code, label, closes]) => ({ code, label, closes }))
const LETTERS = codes(['AP', 'Approved', true], ['AC', 'Approved with comments', false], ['RE', 'Revise and resubmit', false], ['NC', 'No comment', true])
const DAYS = { reviewDays: 14, resubmitDays: 14, remindDays: 7 }
/** Names, places and services follow the MiCE company profile. Clients are described, not named, and every number, date and document is invented. */
export const PROJECTS: Project[] = [
  { code: 'DEMO1', prefix: 'SKP', name: 'PLTMG Sekupang 50 MW', service: 'Detailed engineering design', place: 'Batam', client: 'Power utility', ...DAYS, codes: LETTERS },
  { code: 'DEMO2', prefix: 'MMP', name: 'Gas Engine MM2100 Power Station 50 MW', service: 'Detailed engineering design', place: 'Cikarang', client: 'Power producer', ...DAYS, resubmitDays: 10, codes: codes(['A', 'Approved', true], ['B', 'Approved with comments', false], ['C', 'Revise and resubmit', false], ['D', 'For information', true]) },
  { code: 'DEMO3', prefix: 'SNR', name: 'Senoro Gas Plant, Produced Water System Upgrade', service: 'Detailed engineering design', place: 'Banggai, Central Sulawesi', client: 'Gas field operator', ...DAYS, codes: codes(['1', 'Approved', true], ['2', 'Approved with comments', false], ['3', 'Not approved', false], ['4', 'For information', true]) },
  { code: 'DEMO4', prefix: 'BNO', name: 'LNG Terminal Relocation, Regasification Facilities', service: 'Detailed engineering design', place: 'Tanjung Benoa, Bali', client: 'Port operator', ...DAYS, codes: LETTERS },
  { code: 'DEMO5', prefix: 'CLM', name: 'Mini LNG Plant Cilamaya', service: 'Detailed engineering design', place: 'West Java', client: 'LNG plant owner', ...DAYS, codes: LETTERS },
  { code: 'DEMO6', prefix: 'MNY', name: 'Manyar Smelter, Substations and Service Buildings', service: 'Detailed engineering design and project management', place: 'Gresik, East Java', client: 'Smelter owner', ...DAYS, codes: LETTERS },
]
export const ME = 'docont@miceenjinering.com'
/** Sample accounts, named by job so that no real person appears.
 * Only Document Control works with transmittals and project settings, which hold the review codes, and sees everyone's reminders.
 * The server must check this too: hiding screens protects nothing. */
export interface User { id: string; name: string; email: string; docon?: boolean }
export const USERS: User[] = [
  { id: 'docon', name: 'Document Control', email: ME, docon: true },
  { id: 'engineer', name: 'Engineer', email: 'mirza.fonna@miceenjinering.com' },
  ...['Mechanical', 'Electrical', 'Instrument', 'Civil'].map(n => ({ id: n.toLowerCase(), name: `${n} engineer`, email: `${n.toLowerCase()}@mice.example` })),
]
/** Demo logins, readable by anyone in the built page. They choose which view opens and protect nothing. */
const LOGINS: Record<string, string> = { docon: '12345', engineer: '12345' }
export const signIn = (email: string, password: string) => USERS.find(u => u.email === email.trim().toLowerCase() && LOGINS[u.id] === password)?.id
export const nameOf = (id: string) => USERS.find(u => u.id === id)?.name || ''
export const DOCON = ['doc.control@client.example', 'doc.control2@client.example']
export const DISCIPLINES: Record<string, string> = {
  Process: 'PRS', Instrument: 'INC', 'Mechanical rotating': 'ROT', 'Mechanical static': 'STA', Electrical: 'ELE', Piping: 'PIP',
  'Civil and structural': 'CIV', 'Fire protection': 'FIR', Commissioning: 'COM',
}
export const nextNumber = (project: Project, trns: Transmittal[], discipline: string) => {
  const used = trns.filter(t => t.dir === 'Consultant to client' && t.discipline === discipline && t.no).map(t => Number(t.no.slice(-4)))
  return `${project.code}-${DISCIPLINES[discipline]}-CST-CLT-T-${String(Math.max(0, ...used) + 1).padStart(4, '0')}`
}

/** How the document table is shown. */
export interface View { q: string; state: DocState | ''; when: '' | 'late' | 'due'; f: Record<string, string>; sort?: { key: string; desc?: boolean }; group: string; hidden: string[]; size: number }
export const VIEW: View = { q: '', state: '', when: '', f: {}, group: '', hidden: ['plan', 'ds', 'vr', 'vno', 'file', 'rf'], size: 20 }

/** Everything that belongs to one project. */
export interface State { project: Project; docs: Doc[]; trns: Transmittal[]; view: View; views: { name: string; view: View }[] }

export const draft = (p: Project, discipline: string, more: Partial<Transmittal> = {}): Transmittal => ({
  id: '', no: '', dir: 'Consultant to client', discipline, subject: discipline && subjectFor(p, discipline), from: ME, to: [], cc: [], sent: '',
  due: addDays(today(), p.reviewDays), type: 'Public', status: 'Draft', body: '', items: [], attachments: [], ...more,
})
export const subjectFor = (p: Project, d: string) => `${p.code} | ${d} documents`
/** The next revision to submit for a document, without its file. */
export const nextItem = (d: Doc, due: string): Item => ({ file: '', docNo: d.no, title: d.title, rev: `${d.revs.length}A`, purpose: d.revs[0]?.purpose || 'IFA', due, remark: '' })

/** Puts items into one new draft per discipline, because a transmittal belongs to one discipline. */
export function addDrafts(s: State, items: Item[], to: (discipline: string) => string): { state: State; ids: string[] } {
  const by = new Map<string, Item[]>()
  for (const i of items) { const d = s.docs.find(x => x.no === i.docNo)!.discipline; by.set(d, [...(by.get(d) || []), i]) }
  const made = [...by].map(([d, list], k) => draft(s.project, d, { id: `d${Date.now()}${k}`, to: [to(d)], items: list, body: '<p>Dear all,</p><p>Please find the attached documents for your review.</p>' }))
  return { state: { ...s, trns: [...s.trns, ...made] }, ids: made.map(t => t.id) }
}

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
      return { ...d, revs: [{ transmittal: no, prevDue: target(d, s.project), sent, rev: i.rev, purpose: i.purpose, due: i.due, file: i.file }, ...d.revs] }
    }),
  }
}
