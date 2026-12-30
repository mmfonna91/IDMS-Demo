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
  /** Who prepares it, when that is not MiCE. */
  by?: string
  /** Id of the user who must submit it, or empty while nobody is assigned. The reminder goes to this person. */
  pic: string
  /** Empty until a date is planned. */
  plan: string
  purpose?: Purpose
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
  return docs.filter(d => (user.docon || d.pic === user.id || d.pic === user.email) && t(d) && t(d) <= until).sort((a, b) => t(a) < t(b) ? -1 : t(a) > t(b) ? 1 : 0)
}
export function isLate(d: Doc, p: Project): boolean {
  const s = docState(d, p.codes), t = today()
  return s === 'Open client' ? t > d.revs[0].due : !!target(d, p) && t > target(d, p)
}

export const PURPOSES: Purpose[] = ['IFA', 'IFI', 'IFC']

/** Checks an upload against DOCNO_REV_STATUS.pdf or .zip and the project document list. An empty discipline accepts every discipline. */
export function readFileName(file: string, docs: Doc[], discipline: string, taken: string[]): { item: Omit<Item, 'due' | 'remark'> } | { error: string } {
  const m = /^([^_]+)_([A-Z0-9]+)_([A-Z]{3})\.(pdf|zip)$/i.exec(file)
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

export interface DisciplineSetting { id: string; name: string; code: string; active: boolean; pic: string; reviewer: string }
export interface DocumentTypeSetting { id: string; name: string; code: string; active: boolean }
export type Role = 'Admin' | 'Internal' | 'External'
/** A person in one project. The email is unique in the project; screens show the name. Documents and disciplines point to the id. */
export interface Member { id: string; name: string; company?: string; email: string; role: Role }
export interface Project { code: string; prefix: string; name: string; service: string; place: string; client: string; owner: string; users: Member[]; reviewDays: number; resubmitDays: number; remindDays: number; codes: ReviewCode[]; disciplines: DisciplineSetting[]; documentTypes: DocumentTypeSetting[]; numbering: { separator: string; sequenceLength: number; transmittalPrefix: string }; revisionSequences: Record<Purpose, string[]> }
const codes = (...rows: [string, string, boolean][]): ReviewCode[] => rows.map(([code, label, closes]) => ({ code, label, closes }))
const LETTERS = codes(['AP', 'Approved', true], ['AC', 'Approved with comments', false], ['RE', 'Revise and resubmit', false], ['NC', 'No comment', true])
const DAYS = { reviewDays: 14, resubmitDays: 14, remindDays: 7 }
/** Names, places and services follow the MiCE company profile. Clients are described, not named, and every number, date and document is invented, except the real deliverable titles of 2625 in gepp.ts. */
const DISCIPLINE_CONFIG: Record<string, DisciplineSetting[]> = {
  '2625': ['Process','Mechanical','Electrical','Instrument','Civil and structural','Piping','Commissioning'].map((name, i) => ({ id: `d${i+1}`, name, code: ['PRS','MEC','ELE','INS','CIV','PIP','COM'][i], active: true, pic: '', reviewer: '' })),
  DEMO2: ['Process','Mechanical rotating','Mechanical static','Instrument','Commissioning'].map((name, i) => ({ id: `d${i+1}`, name, code: ['PRS','ROT','STA','INS','COM'][i], active: true, pic: '', reviewer: '' })),
  DEMO6: ['Civil and structural','Electrical','Mechanical static','Piping','Instrument','Fire protection'].map((name, i) => ({ id: `d${i+1}`, name, code: ['CIV','ELE','STA','PIP','INS','FIR'][i], active: true, pic: '', reviewer: '' })),
}
const DOCUMENT_TYPES: DocumentTypeSetting[] = [{ id: 'dt1', name: 'Drawing', code: 'DWG', active: true }, { id: 'dt2', name: 'Document', code: 'DOC', active: true }, { id: 'dt3', name: 'Calculation', code: 'CAL', active: true }, { id: 'dt4', name: 'Datasheet', code: 'DAT', active: true }, { id: 'dt5', name: 'Specification', code: 'SPC', active: true }]
const NUMBERING = { separator: '-', sequenceLength: 4, transmittalPrefix: 'T' }
const REVISION_SEQUENCES: Record<Purpose, string[]> = { IFA: ['0', '1', '2', '3'], IFI: ['0', '1', '2', '3'], IFC: ['0', 'A', 'B', 'C', 'D'] }

export const ME = 'docont@miceenjinering.com'
/** Sample accounts, named by job so that no real person appears.
 * Only Document Control works with transmittals and project settings, which hold the review codes, and sees everyone's reminders.
 * The server must check this too: hiding screens protects nothing. */
export interface User { id: string; name: string; email: string; docon?: boolean }
export const USERS: User[] = [
  { id: 'administrator', name: 'Administrator', email: 'administrator@miceenjinering.com', docon: true },
  { id: 'docon', name: 'Document Control', email: ME },
  { id: 'engineer', name: 'Engineer', email: 'mirza.fonna@miceenjinering.com' },
  ...['Mechanical', 'Electrical', 'Instrument', 'Civil'].map(n => ({ id: n.toLowerCase(), name: `${n} engineer`, email: `${n.toLowerCase()}@mice.example` })),
]
/** The people every project starts with. */
const MEMBERS: Member[] = [
  ...USERS.map(({ id, name, email, docon }): Member => ({ id, name, email, role: docon ? 'Admin' : 'Internal' })),
  { id: 'client', name: 'Client document control', email: 'doc.control@client.example', role: 'External' },
]

export const PROJECTS: Project[] = [
  { code: '2625', prefix: '2625', name: 'GEPP Minahasa 150 MW Project', service: 'EPC', place: 'Minahasa, North Sulawesi', client: 'Power project owner', owner: '', users: MEMBERS, ...DAYS, codes: LETTERS, disciplines: DISCIPLINE_CONFIG['2625'], documentTypes: DOCUMENT_TYPES, numbering: NUMBERING, revisionSequences: REVISION_SEQUENCES },
  { code: 'DEMO2', prefix: 'MMP', name: 'Gas Engine MM2100 Power Station 50 MW', service: 'Detailed engineering design', place: 'Cikarang', client: 'Power producer', owner: '', users: MEMBERS, ...DAYS, resubmitDays: 10, codes: codes(['A', 'Approved', true], ['B', 'Approved with comments', false], ['C', 'Revise and resubmit', false], ['D', 'For information', true]), disciplines: DISCIPLINE_CONFIG.DEMO2, documentTypes: DOCUMENT_TYPES, numbering: NUMBERING, revisionSequences: REVISION_SEQUENCES },
  { code: 'DEMO6', prefix: 'MNY', name: 'EPC Building Works for Manyar Smelter Project', service: 'EPC Building Works', place: 'Gresik, East Java', client: 'Smelter owner', owner: '', users: MEMBERS, ...DAYS, codes: LETTERS, disciplines: DISCIPLINE_CONFIG.DEMO6, documentTypes: DOCUMENT_TYPES, numbering: NUMBERING, revisionSequences: REVISION_SEQUENCES },
]
/** Demo logins, readable by anyone in the built page. They choose which view opens and protect nothing. */
const LOGINS: Record<string, string> = { administrator: 'administrator', docon: '12345', engineer: '12345' }
export const signIn = (login: string, password: string) => USERS.find(u => (u.email === login.trim().toLowerCase() || u.id === login.trim().toLowerCase()) && LOGINS[u.id] === password)?.id
export const nameOf = (id: string, p: Pick<Project, 'users'>) => p.users.find(u => u.id === id || u.email.toLowerCase() === id.toLowerCase())?.name || ''
/** Internal users to choose from, plus the person already chosen. */
export const internal = (p: Pick<Project, 'users'>, chosen = '') => p.users.filter(u => u.role === 'Internal' || u.id === chosen || u.email === chosen)
/** The project's disciplines, plus any that older records still use. */
export const disciplineNames = (p: Project, used: { discipline: string }[]) => [...new Set([...p.disciplines.map(d => d.name), ...used.map(x => x.discipline).filter(Boolean)])]
export const inDiscipline = (s: Pick<State, 'docs' | 'trns'>, name: string) => [...s.docs, ...s.trns].filter(x => x.discipline === name).length
/** Renames a discipline and moves its documents and transmittals along. */
export const renameDiscipline = (s: State, id: string, name: string): State => {
  const old = s.project.disciplines.find(d => d.id === id)!.name, move = <T extends { discipline: string }>(x: T): T => x.discipline === old ? { ...x, discipline: name } : x
  return { ...s, project: { ...s.project, disciplines: s.project.disciplines.map(d => d.id === id ? { ...d, name } : d) }, docs: s.docs.map(move), trns: s.trns.map(move), view: s.view.f.disc === old ? { ...s.view, f: { ...s.view.f, disc: name } } : s.view }
}
export const DOCON = ['doc.control@client.example', 'doc.control2@client.example']
export const DISCIPLINES: Record<string, string> = {
  Process: 'PRS', Instrument: 'INC', 'Mechanical rotating': 'ROT', 'Mechanical static': 'STA', Mechanical: 'MEC', Electrical: 'ELE', Piping: 'PIP',
  'Civil and structural': 'CIV', 'Fire protection': 'FIR', Commissioning: 'COM',
}
export const nextNumber = (project: Project, trns: Transmittal[], discipline: string) => {
  const used = trns.filter(t => t.dir === 'Consultant to client' && t.discipline === discipline && t.no).map(t => Number(t.no.slice(-4)))
  const code = project.disciplines.find(d => d.name === discipline)?.code || DISCIPLINES[discipline] || 'GEN'
  return `${project.code}-${code}-CST-CLT-${project.numbering.transmittalPrefix}-${String(Math.max(0, ...used) + 1).padStart(project.numbering.sequenceLength, '0')}`
}

/** How the document table is shown. */
export interface View { q: string; state: DocState | ''; when: '' | 'late' | 'due'; f: Record<string, string>; sort?: { key: string; desc?: boolean }; group: string; hidden: string[]; size: number }
export const VIEW: View = { q: '', state: '', when: '', f: {}, group: '', hidden: ['dv', 'by', 'plan', 'sent', 'ds', 'due', 'dr', 'com', 'vr', 'vno', 'file', 'rf'], size: 20 }

/** Everything that belongs to one project. */
export interface State { project: Project; docs: Doc[]; trns: Transmittal[]; view: View; views: { name: string; view: View }[] }

export const draft = (p: Project, discipline: string, more: Partial<Transmittal> = {}): Transmittal => ({
  id: '', no: '', dir: 'Consultant to client', discipline, subject: discipline && subjectFor(p, discipline), from: ME, to: [], cc: [], sent: '',
  due: addDays(today(), p.reviewDays), type: 'Public', status: 'Draft', body: '', items: [], attachments: [], ...more,
})
export const subjectFor = (p: Project, d: string) => `${p.code} | ${d} documents`
/** The next revision to submit for a document, without its file. */
export const nextItem = (d: Doc, p: Project, due: string): Item => { const purpose = d.purpose || d.revs[0]?.purpose || 'IFA'; const configured = p.revisionSequences?.[purpose] || ['0', '1', '2', '3']; const sequence = configured[0] === '0' ? configured : ['0', ...configured]; return { file: '', docNo: d.no, title: d.title, rev: sequence[Math.min(d.revs.length, sequence.length - 1)] || String(d.revs.length), purpose, due, remark: '' } }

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
      return { ...d, purpose: i.purpose, revs: [{ transmittal: no, prevDue: target(d, s.project), sent, rev: i.rev, purpose: i.purpose, due: i.due, file: i.file }, ...d.revs] }
    }),
  }
}
