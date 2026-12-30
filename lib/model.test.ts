import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, addDrafts, inDiscipline, renameDiscipline, delay, docState, dueText, reminders, target, PROJECTS, USERS, nextItem, readFileName, sendDraft, signIn, today } from './model.ts'
import { applyList, checkList, readDate, readList, sampleList, template } from './import.ts'
import { workbook } from './xlsx.ts'
import { sampleFiles, sampleState } from './sample.ts'

const s = sampleState(PROJECTS[1])
const reason = (r: ReturnType<typeof readFileName>) => 'error' in r ? r.error : ''

test('delay counts calendar days after the due date', () => {
  assert.equal(delay('2025-02-27', '2025-03-06'), 'Delay 7')
  assert.equal(delay('2025-03-20', '2025-03-06'), 'On time')
  assert.equal(addDays('2024-02-28', 2), '2024-03-01')
})
test('every sample project covers all document states and is consistent', () => {
  for (const p of PROJECTS) {
    const s = sampleState(p)
    const used = s.docs.some(d => d.revs.length)
    if (used) assert.equal(new Set(s.docs.map(d => docState(d, p.codes))).size, 4, p.code)
    assert.equal(new Set(s.docs.map(d => d.no)).size, s.docs.length)
    assert.equal(new Set(s.trns.map(t => t.no)).size, s.trns.length)
    if (used) assert.ok(sampleFiles(s, 'Instrument').length > 1, `${p.code} has no document to resubmit`)
    for (const t of s.trns) { assert.ok(t.sent <= today(), `${t.no} is dated in the future`); assert.ok(!t.no || t.no.startsWith(p.code)) }
    for (const d of s.docs) for (const r of d.revs) assert.ok(s.trns.some(t => t.no === r.transmittal))
  }
})
test('the GEPP list is complete and only MiCE documents have sample dates and people', () => {
  const { docs, project } = sampleState(PROJECTS[0]), n = (f: (d: typeof docs[number]) => boolean) => docs.filter(f).length
  assert.deepEqual(['Process', 'Mechanical', 'Piping', 'Civil and structural', 'Electrical', 'Instrument'].map(x => n(d => d.discipline === x)), [242, 106, 74, 583, 1143, 58])
  assert.equal(docs.length, 2206); assert.equal(n(d => !!d.by), 152)
  assert.ok(docs.every(d => !d.pic === !!d.by && !d.plan === !!d.by && !d.revs.length && docState(d, project.codes) === 'Not submitted'))
  const due = reminders({ docs, project }, USERS[0]).length
  assert.ok(due > 10 && due < 60, `${due} reminders`)
  const r = checkList([{ row: 1, cells: ['Document no.', 'Title', 'Discipline', 'First plan', 'PIC'] }, { row: 2, cells: [docs[0].no, docs[0].title, docs[0].discipline, '2027-01-15', 'engineer'] }], docs, project)
  assert.ok('rows' in r && r.rows[0].result === 'Update')
})
test('file names are checked against the format and the document list', () => {
  const d = s.docs.find(x => x.discipline === 'Instrument' && x.revs.length)!
  assert.match(reason(readFileName('scan.pdf', s.docs, 'Instrument', [])), /DOCNO_REV_STATUS/)
  assert.match(reason(readFileName('XX-1_0A_IFA.pdf', s.docs, 'Instrument', [])), /not in the project/)
  assert.match(reason(readFileName(`${d.no}_9A_ABC.pdf`, s.docs, 'Instrument', [])), /not IFA/)
  assert.match(reason(readFileName(`${d.no}_9A_IFC.pdf`, s.docs, 'Piping', [])), /belongs to/)
  assert.match(reason(readFileName(`${d.no}_${d.revs[0].rev}_IFC.pdf`, s.docs, 'Instrument', [])), /already submitted/)
  assert.match(reason(readFileName(`${d.no}_9A_IFC.pdf`, s.docs, 'Instrument', [d.no])), /already in this/)
  assert.ok('item' in readFileName(`${d.no.toLowerCase()}_9a_ifc.ZIP`, s.docs, 'Instrument', []))
})
test('sending a draft numbers it once and opens a new revision', () => {
  const [f] = sampleFiles(s, 'Instrument')
  const r = readFileName(f, s.docs, 'Instrument', [])
  assert.ok('item' in r)
  const st = { ...s, trns: s.trns.map(t => t.id === 'draft1' ? { ...t, items: [{ ...r.item, due: addDays(today(), 14), remark: '' }] } : t) }
  const out = sendDraft(st, 'draft1'), sent = out.trns.find(t => t.id === 'draft1')!
  assert.equal(sent.status, 'Sent')
  assert.equal(out.trns.filter(t => t.no === sent.no).length, 1)
  assert.equal(docState(out.docs.find(d => d.no === r.item.docNo)!, s.project.codes), 'Open client')
  assert.equal(sendDraft(out, 'draft1'), out)
})
test('changing the effect of a review code moves its documents', () => {
  const [code] = s.project.codes, d = s.docs.find(x => x.revs[0]?.code === code.code)!
  assert.equal(docState(d, s.project.codes), 'Ready for final')
  assert.equal(docState(d, [{ ...code, closes: false }]), 'Open consultant')
})
test('bulk items become one draft per discipline', () => {
  const picked = ['Process', 'Instrument', 'Process'].map(d => s.docs.find(x => x.discipline === d)!)
  const { state, ids } = addDrafts(s, picked.map(d => nextItem(d, s.project, today())), d => `${d}@x.example`)
  assert.equal(ids.length, 2)
  assert.deepEqual(ids.map(id => state.trns.find(t => t.id === id)!.items.length), [2, 1])
})
test('new deliverables start at Rev 0 and follow the configured purpose sequence', () => {
  const p = { ...PROJECTS[0], revisionSequences: { IFA: ['0', '1', '2', '3'], IFI: ['0', '2', '2', '3'], IFC: ['0', 'A', 'B', 'C', 'D'] } }
  const fresh = { no: 'NEW-001', ownNo: '', title: 'New deliverable', discipline: 'Process', pic: 'engineer', plan: '', purpose: 'IFI' as const, revs: [] }
  assert.equal(nextItem(fresh, p, today()).rev, '0')
  const afterFirst = { ...fresh, revs: [{ transmittal: 'T1', prevDue: '', sent: today(), rev: '0', purpose: 'IFI' as const, due: today(), file: '' }] }
  assert.equal(nextItem(afterFirst, p, today()).rev, '2')
  const afterSecond = { ...afterFirst, revs: [{ ...afterFirst.revs[0], rev: '2' }, afterFirst.revs[0]] }
  assert.equal(nextItem(afterSecond, p, today()).rev, '2')
  const letters = { ...fresh, purpose: 'IFC' as const }
  assert.equal(nextItem(letters, p, today()).rev, '0')
})
test('bulk sample files are valid except the last', () => {
  for (const p of PROJECTS) { const { docs } = sampleState(p); assert.deepEqual(sampleFiles({ docs, project: p }, '').map(f => 'item' in readFileName(f, docs, '', [])).filter(x => !x).length, 1) }
})
test('the workbook is a zip and escapes markup', () => {
  const text = new TextDecoder().decode(workbook('Documents', [['A<b>&"', 'x']]))
  assert.ok(text.startsWith('PK')); assert.ok(text.includes('A&lt;b&gt;&amp;'))
})
test('the target follows the plan first and the last received date afterwards', () => {
  const p = { ...s.project, resubmitDays: 10, remindDays: 7 }, first = s.docs.find(d => !d.revs.length)!, back = s.docs.find(d => docState(d, p.codes) === 'Open consultant')!
  assert.equal(target(first, p), first.plan)
  assert.equal(target(back, p), addDays(back.revs[0].responded!, 10))
  assert.equal(target({ ...back, revs: [{ ...back.revs[0], nextDue: '2030-01-02' }] }, p), '2030-01-02')
  assert.equal(target(s.docs.find(d => docState(d, p.codes) === 'Ready for final')!, p), '')
  assert.deepEqual([-1, 0, 1, 7, 8].map(n => dueText(addDays(today(), n), p)), ['Delay 1', 'Due today', 'Due in 1 day', 'Due in 7 days', 'In 8 days'])
  const docs = [8, 7, -3].map((n, i) => ({ ...first, no: `X${i}`, plan: addDays(today(), n) }))
  assert.deepEqual(reminders({ docs, project: p }, USERS[0]).map(d => d.no), ['X2', 'X1'])
})
test('list dates are read day first, from text or from Excel', () => {
  for (const x of ['46037', '15-Jan-2026', '15/01/2026', '2026-01-15', '15 January 2026', '46037.5']) assert.equal(readDate(x), '2026-01-15', x)
  assert.equal(readDate('17-Agu-2026'), '2026-08-17')
  for (const x of ['', '31/02/2026', '01/15/2026', 'soon', '15-Xyz-2026', '12']) assert.equal(readDate(x), '', x)
})
test('an imported list adds, updates and refuses rows', async () => {
  const r = checkList(await readList('a.xlsx', sampleList(s.project, s.docs)), s.docs, s.project)
  assert.ok('rows' in r)
  assert.deepEqual(r.rows.map(x => x.result), ['New', 'New', 'New', 'New', 'Update', 'Error', 'Error'])
  const out = applyList(s, r.rows)
  assert.equal(out.docs.length, s.docs.length + 4)
  assert.equal(out.docs.find(d => d.no === r.rows[4].no)!.plan, addDays(today(), 5))
  const again = checkList(await readList('a.xlsx', sampleList(s.project, s.docs)), out.docs, s.project)
  assert.ok('rows' in again && again.rows.slice(0, 5).every(x => x.result === 'No change'))
  const empty = checkList(await readList('t.xlsx', template()), s.docs, s.project)
  assert.match('error' in empty ? empty.error : '', /no documents/)
  const csv = checkList(await readList('a.csv', new TextEncoder().encode('\ufeffDocument no.;Document title;Discipline;First submission plan;PIC\r\nab-1;"Pump; ""A"" type";instrument;15/01/2027;CIVIL@mice.example\r\n')), s.docs, s.project)
  assert.deepEqual('rows' in csv && [csv.rows[0].no, csv.rows[0].title, csv.rows[0].discipline, csv.rows[0].plan], ['AB-1', 'Pump; "A" type', 'Instrument', '2027-01-15'])
  const wrong = checkList([{ row: 1, cells: ['Document no.', 'Title'] }], s.docs, s.project)
  assert.match('error' in wrong ? wrong.error : '', /Discipline, First submission plan, Responsible/)
})
test('people see their own reminders and Document Control sees all of them', () => {
  for (const p of PROJECTS) {
    const s = sampleState(p), all = reminders(s, USERS[0]), own = USERS.slice(1).map(u => reminders(s, u))
    assert.ok(s.docs.every(d => !d.pic && !d.plan || USERS.some(u => u.id === d.pic && !u.docon)))
    assert.equal(own.reduce((n, l) => n + l.length, 0), all.length)
    own.forEach((l, i) => assert.ok(l.every(d => d.pic === USERS[i + 1].id)))
    if (s.docs.some(d => d.plan)) assert.ok(all.length > 3 && own.filter(l => l.length).length > 1, p.code)
  }
})

test('the configured demo logins open the correct app roles', () => {
  assert.equal(signIn(' Docont@MiceEnjinering.com ', '12345'), 'docon')
  assert.equal(signIn('mirza.fonna@miceenjinering.com', '12345'), 'engineer')
  assert.equal(signIn('administrator', 'administrator'), 'administrator')
  assert.equal(signIn(USERS[1].email, '1234'), undefined)
  assert.equal(signIn(USERS[2].email, ''), undefined)
})

test('a renamed discipline keeps its documents, and the import reads the project lists', () => {
  const p = PROJECTS[1], s = sampleState(p), d = p.disciplines[0], n = inDiscipline(s, d.name), r = renameDiscipline(s, d.id, 'Process design')
  assert.ok(n > 0); assert.equal(inDiscipline(r, d.name), 0); assert.equal(inDiscipline(r, 'Process design'), n)
  const project = { ...r.project, users: [...p.users, { id: 'u1', name: 'Engineer', email: 'new@mice.example', role: 'Internal' as const }] }
  const c = checkList([{ row: 1, cells: ['Document no.', 'Title', 'Discipline', 'First plan', 'PIC'] }, { row: 2, cells: ['N-1', 'New', 'process design', '2027-01-15', 'NEW@mice.example'] }, { row: 3, cells: ['N-2', 'New', 'Process', '2027-01-15', 'doc.control@client.example'] }], r.docs, project)
  assert.ok('rows' in c); assert.deepEqual(c.rows.map(x => x.result), ['New', 'Error'])
  assert.equal(applyList({ ...r, project }, c.rows).docs.at(-1)!.pic, 'u1')
})
