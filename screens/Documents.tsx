'use client'
import { useMemo, useState } from 'react'
import { DataTable, type Col } from '@/components/DataTable.tsx'
import { Late, Tag } from '@/components/bits.tsx'
import { delay, DISCIPLINES, docState, fmt, isLate, PURPOSES, type Doc, type DocState, type Revision } from '@/lib/model.ts'
import { A, useStore } from '@/lib/store.tsx'

const CODES = ['AP', 'AC', 'RE', 'NC']
const days = (v: string) => v.startsWith('Delay') ? Number(v.slice(6)) : v ? 0 : -1
const review = (r?: Revision) => r ? delay(r.due, r.responded) : ''
const resubmit = (d: Doc) => docState(d) === 'Open vendor' ? delay(d.revs[0].nextDue) : ''
const submit = (d: Doc) => delay(d.plan, d.revs[0]?.sent)

function Revisions({ doc }: { doc: Doc }) {
  const { trns } = useStore()
  const cols = useMemo<Col<Revision>[]>(() => {
    const link = (no?: string) => { const t = trns.find(x => x.no === no); return t ? <A to={`/transmittals/${t.id}`}>{no}</A> : no }
    return [
      { key: 'rev', label: 'Rev', width: 60, get: r => r.rev, cell: r => <b>{r.rev}</b> },
      { key: 'purpose', label: 'Status', width: 74, get: r => r.purpose },
      { key: 'trn', label: 'Transmittal no.', width: 220, get: r => r.transmittal, cell: r => link(r.transmittal) },
      { key: 'prev', label: 'Previous due', width: 116, get: r => fmt(r.prevDue), sort: r => r.prevDue, wide: true },
      { key: 'sent', label: 'Send date', width: 116, get: r => fmt(r.sent), sort: r => r.sent },
      { key: 'sd', label: 'Submission', width: 104, get: r => delay(r.prevDue, r.sent), cell: r => <Late v={delay(r.prevDue, r.sent)} />, sort: r => days(delay(r.prevDue, r.sent)) },
      { key: 'due', label: 'Review due', width: 116, get: r => fmt(r.due), sort: r => r.due },
      { key: 'rd', label: 'Review', width: 104, get: review, cell: r => <Late v={review(r)} />, sort: r => days(review(r)) },
      { key: 'ret', label: 'Return no.', width: 300, get: r => r.returnNo || '', cell: r => link(r.returnNo) },
      { key: 'code', label: 'Code', width: 70, get: r => r.code || '', cell: r => r.code && <Tag v={r.code} /> },
      { key: 'com', label: 'Contractor comment', width: 260, get: r => r.comment || '' },
      { key: 'file', label: 'Vendor file', width: 230, get: r => r.file, wide: true },
      { key: 'rf', label: 'Contractor file', width: 250, get: r => r.returnFile || '', wide: true },
    ]
  }, [trns])
  return <section className="history"><h2>Revision history: {doc.no}</h2><p>{doc.title}</p>
    <DataTable id="revisions" cols={cols} rows={doc.revs} rowKey={r => r.rev} filters={false} empty="This document has not been submitted yet." /></section>
}

const COLS: Col<Doc>[] = [
  { key: 'no', label: 'Document no.', width: 160, get: d => d.no, cell: d => <b className="docno">{d.no}</b> },
  { key: 'title', label: 'Document title', width: 270, get: d => d.title },
  { key: 'state', label: 'Position', width: 140, get: docState, cell: d => <Tag v={docState(d)} />, options: ['Not submitted', 'Open contractor', 'Open vendor', 'Ready for final'] },
  { key: 'rev', label: 'Rev', width: 74, get: d => d.revs[0]?.rev || '' },
  { key: 'purpose', label: 'Status', width: 84, get: d => d.revs[0]?.purpose || '', options: PURPOSES },
  { key: 'code', label: 'Code', width: 84, get: d => d.revs[0]?.code || '', cell: d => d.revs[0]?.code && <Tag v={d.revs[0].code} />, options: CODES },
  { key: 'disc', label: 'Discipline', width: 150, get: d => d.discipline, options: Object.keys(DISCIPLINES) },
  { key: 'plan', label: 'Plan date', width: 116, get: d => fmt(d.plan), sort: d => d.plan, wide: true },
  { key: 'sent', label: 'Send date', width: 116, get: d => fmt(d.revs[0]?.sent), sort: d => d.revs[0]?.sent || '' },
  { key: 'ds', label: 'Submission', width: 108, get: submit, cell: d => <Late v={submit(d)} />, sort: d => days(submit(d)), wide: true },
  { key: 'due', label: 'Review due', width: 116, get: d => fmt(d.revs[0]?.due), sort: d => d.revs[0]?.due || '' },
  { key: 'dr', label: 'Review', width: 108, get: d => review(d.revs[0]), cell: d => <Late v={review(d.revs[0])} />, sort: d => days(review(d.revs[0])) },
  { key: 'resp', label: 'Respond date', width: 122, get: d => fmt(d.revs[0]?.responded), sort: d => d.revs[0]?.responded || '', wide: true },
  { key: 'next', label: 'Resubmit due', width: 122, get: d => fmt(d.revs[0]?.nextDue), sort: d => d.revs[0]?.nextDue || '' },
  { key: 'dv', label: 'Resubmission', width: 116, get: resubmit, cell: d => <Late v={resubmit(d)} />, sort: d => days(resubmit(d)) },
  { key: 'com', label: 'Contractor comment', width: 260, get: d => d.revs[0]?.comment || '', wide: true },
  { key: 'vr', label: 'Vendor response', width: 180, get: d => d.revs[0]?.response || '', wide: true },
  { key: 'vno', label: 'Vendor doc no.', width: 128, get: d => d.vendorNo, wide: true },
  { key: 'trn', label: 'Transmittal no.', width: 220, get: d => d.revs[0]?.transmittal || '', wide: true },
  { key: 'file', label: 'Vendor file', width: 230, get: d => d.revs[0]?.file || '', wide: true },
  { key: 'rf', label: 'Contractor file', width: 250, get: d => d.revs[0]?.returnFile || '', wide: true },
]
const STATES: DocState[] = ['Open contractor', 'Open vendor', 'Ready for final', 'Not submitted']

export function Documents() {
  const { docs } = useStore()
  const [state, setState] = useState<DocState | ''>(''), [late, setLate] = useState(false), [q, setQ] = useState(''), [sel, setSel] = useState(docs[0].no)
  const base = useMemo(() => docs.filter(d => (!late || isLate(d)) && `${d.no} ${d.title} ${d.vendorNo}`.toLowerCase().includes(q.toLowerCase())), [docs, late, q])
  const rows = useMemo(() => base.filter(d => !state || docState(d) === state), [base, state])
  const doc = docs.find(d => d.no === sel)
  return <>
    <div className="head"><h1>Vendor document status</h1><input id="doc-search" type="search" placeholder="Search number or title" aria-label="Search number or title" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="states" role="group" aria-label="Filter by position">{STATES.map(s => {
      const n = base.filter(d => docState(d) === s)
      return <button key={s} aria-pressed={state === s} onClick={() => setState(state === s ? '' : s)} style={{ flexGrow: Math.max(n.length, 4) }} className={s.toLowerCase().replace(/ /g, '-')}><strong>{n.length}</strong><span>{s}</span>{!late && n.some(isLate) && <small>{n.filter(isLate).length} overdue</small>}</button>
    })}</div>
    <label className="toggle"><input id="late-only" type="checkbox" checked={late} onChange={e => setLate(e.target.checked)} /> Overdue only</label>
    <DataTable key={`${state}${late}${q}`} id="documents" cols={COLS} rows={rows} rowKey={d => d.no} pageSize={10} selected={sel} onSelect={d => setSel(d.no)} empty="No documents match." />
    {doc && <Revisions doc={doc} />}
  </>
}
