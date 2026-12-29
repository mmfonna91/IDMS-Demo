import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, addDrafts, delay, docState, PROJECTS, nextItem, readFileName, sendDraft, today } from './model.ts'
import { workbook } from './xlsx.ts'
import { sampleFiles, sampleState } from './sample.ts'

const s = sampleState(PROJECTS[0])
const reason = (r: ReturnType<typeof readFileName>) => 'error' in r ? r.error : ''

test('delay counts calendar days after the due date', () => {
  assert.equal(delay('2025-02-27', '2025-03-06'), 'Delay 7')
  assert.equal(delay('2025-03-20', '2025-03-06'), 'On time')
  assert.equal(addDays('2024-02-28', 2), '2024-03-01')
})
test('every sample project covers all document states and is consistent', () => {
  for (const p of PROJECTS) {
    const s = sampleState(p)
    assert.equal(new Set(s.docs.map(d => docState(d, p.codes))).size, 4, p.code)
    assert.equal(new Set(s.docs.map(d => d.no)).size, s.docs.length)
    assert.equal(new Set(s.trns.map(t => t.no)).size, s.trns.length)
    assert.ok(sampleFiles(s.docs, 'Instrument').length > 1, `${p.code} has no document to resubmit`)
    for (const t of s.trns) { assert.ok(t.sent <= today(), `${t.no} is dated in the future`); assert.ok(!t.no || t.no.startsWith(p.code)) }
    for (const d of s.docs) for (const r of d.revs) assert.ok(s.trns.some(t => t.no === r.transmittal))
  }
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
  const [f] = sampleFiles(s.docs, 'Instrument')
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
  const picked = ['Process', 'Piping', 'Process'].map((d, i) => s.docs.filter(x => x.discipline === d)[i])
  const { state, ids } = addDrafts(s, picked.map(d => nextItem(d, today())), d => `${d}@x.example`)
  assert.equal(ids.length, 2)
  assert.deepEqual(ids.map(id => state.trns.find(t => t.id === id)!.items.length), [2, 1])
})
test('bulk sample files are valid except the last', () => {
  for (const p of PROJECTS) { const { docs } = sampleState(p); assert.deepEqual(sampleFiles(docs, '').map(f => 'item' in readFileName(f, docs, '', [])).filter(x => !x).length, 1) }
})
test('the workbook is a zip and escapes markup', () => {
  const text = new TextDecoder().decode(workbook('Documents', [['A<b>&"', 'x']]))
  assert.ok(text.startsWith('PK')); assert.ok(text.includes('A&lt;b&gt;&amp;'))
})
