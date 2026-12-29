import { addDays, DISCIPLINES, DOCON, draft, ME, PROJECTS, subjectFor, target, today, VIEW, type Doc, type Item, type Project, type Purpose, type State, type Transmittal } from './model.ts'

/** Invented documents that fit each project's scope. Replace this module with API calls when the server exists. */
const TITLES: Record<string, Record<string, string[]>> = {
  DEMO1: {
    Process: ['Process flow diagram, fuel gas system', 'P&ID, fuel gas metering skid', 'P&ID, lube oil system', 'P&ID, cooling water system', 'Heat and mass balance', 'Line list', 'Process datasheet, fuel gas filter', 'Operating philosophy', 'Utility consumption list'],
    'Mechanical rotating': ['Datasheet for lube oil pump', 'Datasheet for cooling water pump', 'Datasheet for starting air compressor', 'General arrangement, gas engine generator', 'Specification for centrifugal pump', 'Vibration test procedure'],
    'Mechanical static': ['Calculation for lube oil storage tank', 'General arrangement, exhaust stack', 'Datasheet for radiator cooler', 'Datasheet for starting air receiver'],
    Piping: ['Plot plan', 'Piping general arrangement, engine hall', 'Isometric drawings, fuel gas', 'Pipe support standard', 'Stress analysis report, exhaust gas duct', 'Piping material specification'],
    Instrument: ['Instrument index', 'Datasheet for pressure regulator valve', 'Datasheet for pressure transmitter', 'Datasheet for flow transmitter', 'Datasheet for temperature gauge', 'Instrument hook-up drawing', 'Control system architecture diagram', 'Cause and effect diagram', 'Cable schedule, instrument'],
  },
  DEMO2: {
    Process: ['Process flow diagram, gas engine auxiliaries', 'P&ID, fuel gas treatment', 'P&ID, lube oil transfer', 'P&ID, engine cooling water', 'P&ID, compressed air system', 'Heat and mass balance', 'Line list', 'Operating philosophy'],
    'Mechanical rotating': ['General arrangement, gas engine 1 to 4', 'Datasheet for lube oil transfer pump', 'Datasheet for cooling water pump', 'Datasheet for instrument air compressor', 'Pump head calculation', 'Specification for rotating equipment'],
    'Mechanical static': ['Datasheet for lube oil tank', 'Datasheet for exhaust gas silencer', 'Tank thickness calculation', 'General arrangement, ventilation system'],
    Instrument: ['Instrument index', 'Datasheet for control valve', 'Datasheet for gas detector', 'Datasheet for level transmitter', 'Loop diagram, fuel gas', 'Instrument location layout', 'Input and output list'],
    Commissioning: ['Commissioning plan', 'Test procedure, fuel gas system', 'Test procedure, lube oil flushing', 'Test procedure, engine first start', 'Test procedure, reliability run'],
  },
  DEMO3: {
    Process: ['Process flow diagram, produced water system', 'P&ID, produced water degassing', 'P&ID, produced water transfer pump', 'P&ID, tie-in to existing header', 'Mass balance, future water rate', 'Hydraulic calculation, transfer line', 'Process design basis', 'Control narrative', 'Relief load calculation'],
    'Mechanical rotating': ['Datasheet for produced water transfer pump', 'General arrangement, pump skid', 'Specification for water injection pump'],
    'Mechanical static': ['Datasheet for degassing vessel', 'Vessel thickness calculation', 'General arrangement, produced water tank', 'Nozzle load calculation'],
    Piping: ['Plot plan, produced water area', 'Tie-in list', 'Isometric drawings, produced water', 'Stress analysis report, transfer line', 'Pipe support standard'],
    Instrument: ['Instrument index', 'Datasheet for level transmitter', 'Datasheet for on-off valve', 'Datasheet for flow meter', 'Cause and effect diagram', 'Cable schedule, instrument'],
    Electrical: ['Single line diagram, pump supply', 'Load list', 'Cable sizing calculation', 'Hazardous area layout'],
  },
  DEMO4: {
    Process: ['Process flow diagram, regasification', 'P&ID, LNG feed pump', 'P&ID, LNG vaporizer', 'P&ID, boil-off gas handling', 'P&ID, gas metering and send-out', 'Heat and mass balance', 'Relief and blowdown philosophy', 'Line list'],
    'Mechanical static': ['Datasheet for LNG vaporizer', 'Datasheet for boil-off gas heater', 'Datasheet for LNG buffer tank', 'General arrangement, regasification skid'],
    Piping: ['Plot plan, regasification area', 'Piping material specification, cryogenic', 'Isometric drawings, LNG line', 'Stress analysis report, cryogenic line', 'Pipe support standard, cold service'],
    Instrument: ['Instrument index', 'Datasheet for cryogenic control valve', 'Datasheet for gas detector', 'Datasheet for custody flow meter', 'Emergency shutdown logic diagram', 'Control system architecture diagram'],
    Electrical: ['Single line diagram, 400 V', 'Load list', 'Earthing and lightning protection layout', 'Hazardous area layout'],
    'Fire protection': ['Fire protection philosophy', 'P&ID, firewater system', 'Firewater demand calculation', 'Fire and gas detector layout'],
  },
  DEMO5: {
    Process: ['Process flow diagram, liquefaction', 'P&ID, feed gas pretreatment', 'P&ID, refrigerant cycle', 'P&ID, LNG storage and loading', 'Heat and mass balance', 'Line list', 'Operating philosophy'],
    'Mechanical rotating': ['Reconditioning specification, refrigerant compressor', 'Datasheet for LNG loading pump', 'Inspection report, relocated compressor'],
    'Mechanical static': ['Reconditioning specification, cold box', 'Datasheet for feed gas filter', 'Remaining life calculation, existing vessel', 'General arrangement, LNG storage tank'],
    Piping: ['Plot plan, relocated plant', 'Tie-in list', 'Isometric drawings, feed gas', 'Piping general arrangement, loading bay'],
    Instrument: ['Instrument index', 'Replacement list, existing instruments', 'Datasheet for temperature transmitter', 'Datasheet for on-off valve', 'Cause and effect diagram'],
    'Civil and structural': ['Foundation layout, cold box', 'Foundation calculation, compressor', 'Structural refurbishment drawing, pipe rack', 'Steel structure specification'],
  },
  DEMO6: {
    'Civil and structural': ['Foundation layout, substation 1', 'Pile and foundation calculation, substation 1', 'Steel structure drawing, substation 2', 'Reinforced concrete drawing, transformer yard', 'Fire wall drawing, transformer yard', 'Floor plan, service building 3', 'Elevation drawing, service building 3', 'Road and drainage layout', 'Structural design basis'],
    Electrical: ['Single line diagram, substation 1', 'Switchgear room layout', 'Cable tray layout, substation 1', 'Cable sizing calculation', 'Earthing layout, transformer yard', 'Lighting layout, service building 3', 'Load list, service buildings'],
    'Mechanical static': ['Air conditioning load calculation', 'Air conditioning duct layout, substation 1', 'Datasheet for air handling unit'],
    Piping: ['Plumbing layout, service building 3', 'P&ID, potable water', 'Sanitary drainage layout'],
    Instrument: ['Fire alarm system diagram', 'Datasheet for smoke detector', 'Access control layout', 'CCTV layout', 'Telephone and data network diagram', 'Building management system interface list', 'Cable schedule, low current systems'],
    'Fire protection': ['Fire protection philosophy', 'Clean agent calculation, switchgear room', 'Sprinkler layout, service building 3', 'Hydrant layout'],
  },
}
const kind = (t: string) => t.startsWith('Datasheet') || t.includes('datasheet') ? 'DAT' : /P&ID|diagram|layout|arrangement|drawing|[Pp]lot|Isometric|Floor plan/.test(t) ? 'DWG' : /alculation|analysis|balance/.test(t) ? 'CAL' : /pecification|standard/.test(t) ? 'SPC' : 'DOC'
/** By position in the project's code list: approved, with comments, revise, information. */
const COMMENT = ['', 'Update the marked-up notes and resubmit.', 'Design basis does not match the latest process data. Revise and resubmit.', '']
const REVIEWER: Record<string, string> = {
  Process: 'process.lead', Instrument: 'instrument.lead', 'Mechanical rotating': 'rotating.lead', 'Mechanical static': 'static.lead', Electrical: 'electrical.lead', Piping: 'piping.lead',
  'Civil and structural': 'civil.lead', 'Fire protection': 'fire.lead', Commissioning: 'commissioning.lead',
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
/** Who is responsible for a new sample document. */
const PIC: Record<string, string> = {
  Process: 'process', Instrument: 'instrument', 'Mechanical rotating': 'mechanical', 'Mechanical static': 'mechanical', Electrical: 'electrical', Piping: 'mechanical',
  'Civil and structural': 'civil', 'Fire protection': 'process', Commissioning: 'instrument',
}
export const leadOf = (discipline: string) => `${REVIEWER[discipline]}@client.example`

export function sampleState(project: Project): State {
  const at = PROJECTS.indexOf(project)
  const now = today(), docs: Doc[] = [], trns: Transmittal[] = []
  // Submissions made on one day in one discipline travel in one transmittal, as they would in practice.
  const batches = new Map<string, { d: string; day: number; rows: { doc: Doc; rev: number; code?: number; reply?: number }[] }>()
  const codes = [0, undefined, 1, 0, undefined, 2, 3, 0, 1, undefined, 0]
  let n = at * 3
  for (const [d, titles] of Object.entries(TITLES[project.code])) titles.forEach((title, i) => {
    const doc: Doc = {
      no: `${project.prefix}-${DISCIPLINES[d]}-${kind(title)}-${String(i + 1).padStart(4, '0')}`,
      ownNo: `MC-${1200 + n}`, title, discipline: d, pic: PIC[d], plan: addDays(now, -150 + (i % 5) * 7), revs: [],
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
