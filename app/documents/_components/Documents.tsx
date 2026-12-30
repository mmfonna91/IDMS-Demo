'use client'
import { useEffect, useMemo, useState } from 'react'
import { arrange, DataTable, type Col } from '@/components/DataTable.tsx'
import { CodeTag, Dialog, Late, Menu, Tag } from '@/components/bits.tsx'
import { addDays, addDrafts, daysBetween, delay, DISCIPLINES, docState, dueText, fmt, isLate, nameOf, nextItem, PURPOSES, reminders, target, today, VIEW, type Doc, type DocState, type Project, type Revision, type View, type State, USERS } from '@/lib/model.ts'
import { Dates } from '@/app/documents/_components/Dates.tsx'
import { A, useNav, useProjects, useStore, useUser } from '@/lib/store.tsx'
import { download, workbook } from '@/lib/xlsx.ts'
import { leadOf } from '@/lib/sample.ts'

const days = (v: string) => v.startsWith('Delay') ? Number(v.slice(6)) : v ? 0 : -1
const review = (r?: Revision) => r ? delay(r.due, r.responded) : ''
const submit = (d: Doc) => delay(d.plan, d.revs[0]?.sent)

function Revisions({ doc }: { doc: Doc }) {
  const { trns } = useStore(), { docon } = useUser()
  const cols = useMemo<Col<Revision>[]>(() => {
    const link = (no?: string) => { const t = trns.find(x => x.no === no); return t ? <A to={`/transmittals/${t.id}`}>{no}</A> : no }
    const all: Col<Revision>[] = [
      { key: 'rev', label: 'Rev', width: 50, get: r => r.rev, cell: r => <b>{r.rev}</b> },
      { key: 'purpose', label: 'Purpose', width: 70, get: r => r.purpose },
      { key: 'code', label: 'Code', width: 64, get: r => r.code || '', cell: r => <CodeTag v={r.code} /> },
      { key: 'trn', label: 'Transmittal no.', width: 200, get: r => r.transmittal, cell: r => link(r.transmittal) },
      { key: 'prev', label: 'Previous due', width: 112, get: r => fmt(r.prevDue), sort: r => r.prevDue, wide: true },
      { key: 'sent', label: 'Send date', width: 108, get: r => fmt(r.sent), sort: r => r.sent },
      { key: 'sd', label: 'Submission', width: 100, get: r => delay(r.prevDue, r.sent), cell: r => <Late v={delay(r.prevDue, r.sent)} />, sort: r => days(delay(r.prevDue, r.sent)) },
      { key: 'due', label: 'Review due', width: 108, get: r => fmt(r.due), sort: r => r.due },
      { key: 'rd', label: 'Review', width: 96, get: review, cell: r => <Late v={review(r)} />, sort: r => days(review(r)) },
      { key: 'ret', label: 'Return no.', width: 280, get: r => r.returnNo || '', cell: r => link(r.returnNo) },
      { key: 'com', label: 'Client comment', width: 260, get: r => r.comment || '' },
      { key: 'file', label: 'Consultant file', width: 230, get: r => r.file, wide: true },
      { key: 'rf', label: 'Client file', width: 250, get: r => r.returnFile || '', wide: true },
    ]
    return all.filter(c => docon || (c.key !== 'trn' && c.key !== 'ret'))
  }, [trns, docon])
  return <><p>{doc.title}</p><Dates key={`${doc.no}|${doc.revs.length}`} doc={doc} /><h3>Revisions</h3><DataTable id="revisions" cols={cols} rows={doc.revs} rowKey={r => r.rev} filters={false} empty="This document has not been submitted yet." /></>
}

const columns = (p: Project, makers: string[], docon: boolean, onEdit: (d: Doc) => void, onPurposeChange: (d: Doc, purpose: Doc['purpose']) => void): Col<Doc>[] => {
  const { codes } = p, state = (d: Doc) => docState(d, codes), left = (d: Doc) => dueText(target(d, p), p)
  const all: Col<Doc>[] = [
    { key: 'no', label: 'Document no.', width: 150, get: d => d.no, cell: d => <span className="docno open">{d.no}</span> },
    { key: 'title', label: 'Document title', width: 290, get: d => d.title },
    { key: 'state', label: 'Status', width: 140, get: state, options: STATES },
    { key: 'code', label: 'Code', width: 84, get: d => d.revs[0]?.code || '', cell: d => <CodeTag v={d.revs[0]?.code} />, options: codes.map(c => c.code) },
    { key: 'next', label: 'Target submit', width: 118, get: d => fmt(target(d, p)), sort: d => target(d, p) || '9999' },
    { key: 'dv', label: 'Reminder', width: 112, get: left, cell: d => <Late v={left(d)} />, sort: d => target(d, p) ? daysBetween(today(), target(d, p)) : 99999 },
    { key: 'resp', label: 'Last received', width: 118, get: d => fmt(d.revs[0]?.responded), sort: d => d.revs[0]?.responded || '' },
    { key: 'pic', label: 'Responsible', width: 160, get: d => nameOf(d.pic), options: USERS.map(u => u.name) },
    { key: 'rev', label: 'Rev', width: 74, get: d => d.revs[0]?.rev || (d.purpose ? '0' : '') },
    { key: 'purpose', label: 'Purpose', width: 84, get: d => d.revs[0]?.purpose || d.purpose || '', cell: d => docon && !d.revs.length ? <select aria-label={`Purpose for ${d.no}`} value={d.purpose || ''} onClick={e => e.stopPropagation()} onChange={e => onPurposeChange(d, e.target.value as Doc['purpose'])}><option value="">Select</option>{PURPOSES.filter(x => x !== 'IFC').map(x => <option key={x}>{x}</option>)}</select> : <Tag v={d.revs[0]?.purpose || d.purpose || ''} />, options: PURPOSES },
    { key: 'disc', label: 'Discipline', width: 160, get: d => d.discipline, options: Object.keys(DISCIPLINES) },
    { key: 'by', label: 'Prepared by', width: 140, get: d => d.by || 'MiCE', options: ['MiCE', ...makers] },
    { key: 'trn', label: 'Transmittal no.', width: 200, get: d => d.revs[0]?.transmittal || '', wide: true },
    { key: 'plan', label: 'First plan', width: 112, get: d => fmt(d.plan), sort: d => d.plan, wide: true },
    { key: 'sent', label: 'Send date', width: 112, get: d => fmt(d.revs[0]?.sent), sort: d => d.revs[0]?.sent || '' },
    { key: 'ds', label: 'Submission', width: 108, get: submit, cell: d => <Late v={submit(d)} />, sort: d => days(submit(d)), wide: true },
    { key: 'due', label: 'Review due', width: 112, get: d => fmt(d.revs[0]?.due), sort: d => d.revs[0]?.due || '' },
    { key: 'dr', label: 'Review', width: 104, get: d => review(d.revs[0]), cell: d => <Late v={review(d.revs[0])} />, sort: d => days(review(d.revs[0])) },
    { key: 'com', label: 'Client comment', width: 300, get: d => d.revs[0]?.comment || '', wide: true },
    { key: 'vr', label: 'Consultant response', width: 180, get: d => d.revs[0]?.response || '', wide: true },
    { key: 'vno', label: 'Consultant doc no.', width: 128, get: d => d.ownNo, wide: true },
    { key: 'file', label: 'Consultant file', width: 230, get: d => d.revs[0]?.file || '', wide: true },
    { key: 'rf', label: 'Client file', width: 250, get: d => d.revs[0]?.returnFile || '', wide: true },
  ]
  const order = ['no', 'title', 'rev', 'disc', 'purpose', 'code', 'state', 'next', 'resp', 'pic', 'trn']
  return [...order.map(key => all.find(c => c.key === key)!), ...all.filter(c => !order.includes(c.key))]
}
const STATES: DocState[] = ['Open consultant', 'Open client', 'Ready for final', 'Not submitted']
const GROUPS = [['disc', 'Discipline'], ['state', 'Status'], ['pic', 'Responsible'], ['code', 'Review code'], ['purpose', 'Purpose']]

export function Documents() {
  const { data, put } = useProjects()
  const { docs, project, view, views, set } = useStore(), { go, canDownload } = useNav(), { codes } = project
  const [sel, setSel] = useState<string[]>([]), [open, setOpen] = useState(data.open || ''), [name, setName] = useState(''), [adding, setAdding] = useState(false), [newTitle, setNewTitle] = useState(''), [newNo, setNewNo] = useState(''), [newDisc, setNewDisc] = useState(project.disciplines[0]?.name || ''), [newPurpose, setNewPurpose] = useState<'IFA' | 'IFI'>('IFA'), [newPic, setNewPic] = useState('engineer'), [newPlan, setNewPlan] = useState(''), [newError, setNewError] = useState(''), [editing, setEditing] = useState(''), [editNo, setEditNo] = useState(''), [editTitle, setEditTitle] = useState(''), [editDisc, setEditDisc] = useState(''), [editPurpose, setEditPurpose] = useState<'IFA' | 'IFI'>('IFA'), [editPic, setEditPic] = useState(''), [editPlan, setEditPlan] = useState(''), [editError, setEditError] = useState('')
  useEffect(() => { if (data.open) put({ open: undefined }) }, [data.open, put])
  const user = useUser(), { docon } = user, makers = useMemo(() => [...new Set(docs.flatMap(d => d.by || []))], [docs])
  const startEdit = (d: Doc) => {
    setEditing(d.no); setOpen(''); setEditNo(d.no); setEditTitle(d.title); setEditDisc(d.discipline); setEditPurpose((d.purpose || d.revs[0]?.purpose || 'IFA') as 'IFA' | 'IFI'); setEditPic(d.pic); setEditPlan(d.plan); setEditError('')
  }
  const cols = useMemo(() => columns(project, makers, !!docon, startEdit, (d, purpose) => set(s => ({ ...s, docs: s.docs.map(x => x.no === d.no ? { ...x, purpose } : x) }))).filter(c => (docon || c.key !== 'trn') && (makers.length || c.key !== 'by')), [project, makers, docon, docs])
  const edit = (p: Partial<View>) => set(s => ({ ...s, view: { ...s.view, ...p } }))
  const base = useMemo(() => (view.when === 'due' ? reminders({ docs, project }, user) : docs).filter(d => (view.when !== 'late' || isLate(d, project)) && `${d.no} ${d.title} ${d.ownNo}`.toLowerCase().includes(view.q.toLowerCase())), [docs, project, user, view.when, view.q])
  const rows = useMemo(() => base.filter(d => !view.state || docState(d, codes) === view.state), [base, codes, view.state])
  const doc = docs.find(d => d.no === open), same = (a: View, b: View) => JSON.stringify(a) === JSON.stringify(b), current = views.find(v => same(v.view, view))?.name || ''
  const saveEdit = () => {
    const original = docs.find(d => d.no === editing)
    if (!original) return
    if (original.revs.length) {
      if (!editPic) { setEditError('Select a responsible person.'); return }
      set(s => ({ ...s, docs: s.docs.map(d => d.no === editing ? { ...d, pic: editPic } : d) }))
    } else {
      const title = editTitle.trim(), no = editNo.trim()
      if (!no || !title || !editDisc || !editPurpose || !editPic) { setEditError('Enter a document number, title, discipline and purpose.'); return }
      if (docs.some(d => d.no.toLowerCase() === no.toLowerCase() && d.no !== editing)) { setEditError('Document number ' + no + ' already exists.'); return }
      set(s => ({ ...s, docs: s.docs.map(d => d.no === editing ? { ...d, no, title, discipline: editDisc, purpose: editPurpose, pic: editPic, plan: editPlan } : d) }))
    }
    setEditing(''); setEditNo(''); setEditError('')
  }
  const addDeliverable = () => {
    const title = newTitle.trim()
    const no = newNo.trim()
    if (!no || !title || !newDisc || !newPurpose) { setNewError('Enter a document number, title, discipline and purpose.'); return }
    if (docs.some(d => d.no.toLowerCase() === no.toLowerCase())) { setNewError('Document number ' + no + ' already exists.'); return }
    const created: Doc = { no, ownNo: '', title, discipline: newDisc, pic: newPic, plan: newPlan, purpose: newPurpose, revs: [] }
    set(s => ({ ...s, docs: [...s.docs, created] }))
    setAdding(false); setNewNo(''); setNewTitle(''); setNewPlan(''); setNewError('')
  }
  const create = () => {
    const due = addDays(today(), project.reviewDays), items = docs.filter(d => sel.includes(d.no)).map(d => nextItem(d, project, due))
    let ids: string[] = []
    set(s => { const r = addDrafts(s, items, leadOf); ids = r.ids; return r.state })
    setSel([]); go(new Set(docs.filter(d => sel.includes(d.no)).map(d => d.discipline)).size === 1 && ids.length ? `/transmittals/${ids[0]}` : '/transmittals/drafts')
  }
  const excel = () => { const shown = cols.filter(c => !view.hidden.includes(c.key)); download(`${project.code} document status ${today()}.xlsx`, workbook('Document status', [shown.map(c => c.label), ...arrange(cols, rows, view).map(d => shown.map(c => c.get(d)))])) }
  return <>
    <div className="head many"><h1>Document status</h1><div className="bar acts">
      {docon && <><button onClick={() => setAdding(true)}>Add deliverable</button><button disabled={sel.length !== 1} onClick={() => { const selectedDoc = docs.find(d => d.no === sel[0]); if (selectedDoc) startEdit(selectedDoc) }}>Edit deliverable</button><button className="main" disabled={!sel.length} onClick={create}>Create transmittal{sel.length ? ` (${sel.length})` : ''}</button></>}
      {canDownload && <button onClick={excel}>Excel download</button>}</div></div>
    <div className="states" role="group" aria-label="Filter by position">{STATES.map(s => {
      const n = base.filter(d => docState(d, codes) === s), late = n.filter(d => isLate(d, project)).length
      return <button key={s} aria-pressed={view.state === s} onClick={() => edit({ state: view.state === s ? '' : s })}><strong>{n.length}</strong><span>{s}</span>{view.when !== 'late' && late > 0 && <small>{late} overdue</small>}</button>
    })}</div>
    <div className="bar tools2">
      <input id="doc-search" type="search" placeholder="Search number or title" aria-label="Search number or title" value={view.q} onChange={e => edit({ q: e.target.value })} />
      <label className="pickone">Show <select id="doc-when" value={view.when} onChange={e => edit({ when: e.target.value as View['when'] })}><option value="">All dates</option><option value="due">{docon ? 'Reminders' : 'My reminders'}</option><option value="late">Overdue</option></select></label>
      <label className="pickone">Group by <select id="doc-group" value={view.group} onChange={e => edit({ group: e.target.value })}><option value="">None</option>{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <Menu label="Columns" className="box" stay>{cols.slice(1).map(c => <label key={c.key}><input id={`col-${c.key}`} type="checkbox" checked={!view.hidden.includes(c.key)} onChange={e => edit({ hidden: e.target.checked ? view.hidden.filter(k => k !== c.key) : [...view.hidden, c.key] })} />{c.label}</label>)}</Menu>
      <Menu label={current ? `View: ${current}` : 'Views'} className="box" stay>
        {views.map(v => <div key={v.name}><button className="link" onClick={() => edit(v.view)}>{v.name}</button><button aria-label={`Delete view ${v.name}`} onClick={() => set(s => ({ ...s, views: s.views.filter(x => x.name !== v.name) }))}>×</button></div>)}
        {!views.length && <p>No saved views yet.</p>}
        <div><input id="view-name" aria-label="Name for this view" placeholder="Name for this view" value={name} onChange={e => setName(e.target.value)} /><button disabled={!name.trim()} onClick={() => { set(s => ({ ...s, views: [...s.views.filter(x => x.name !== name.trim()), { name: name.trim(), view: s.view }] })); setName('') }}>Save</button></div>
      </Menu>
      {!same(view, VIEW) && <button className="link" onClick={() => edit({ ...VIEW, sort: undefined })}>Reset</button>}
    </div>
    <DataTable fill id="documents" cols={cols} rows={rows} rowKey={d => d.no} view={view} onView={edit} selected={open} onSelect={d => setOpen(d.no)} empty="No documents match."
      checks={!docon ? undefined : { why: 'Still with the client', allowed: d => docState(d, codes) !== 'Open client', value: sel, set: setSel }} />
    {docon && <p className="hint small">Documents still with the client cannot be selected for a new transmittal.</p>}
    <Dialog title="Add deliverable" open={adding} onClose={() => { setAdding(false); setNewError('') }} foot={<><button onClick={() => setAdding(false)}>Cancel</button><button className="main" onClick={addDeliverable}>Add deliverable</button></>}>
      <div className="row"><label htmlFor="new-doc-no">Document no.</label><div><input id="new-doc-no" value={newNo} onChange={e => setNewNo(e.target.value)} placeholder="Enter document number" /></div></div>
      <div className="row"><label htmlFor="new-doc-title">Document title</label><div><input id="new-doc-title" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Enter deliverable title" /></div></div>
      <div className="row"><label htmlFor="new-doc-disc">Discipline</label><div><select id="new-doc-disc" value={newDisc} onChange={e => setNewDisc(e.target.value)}>{project.disciplines.filter(d => d.active).map(d => <option key={d.id} value={d.name}>{d.name}</option>)}</select></div></div>
      <div className="row"><label htmlFor="new-doc-purpose">Purpose</label><div><select id="new-doc-purpose" value={newPurpose} onChange={e => setNewPurpose(e.target.value as 'IFA' | 'IFI')}><option value="IFA">IFA</option><option value="IFI">IFI</option></select><small className="hint">Initial revision will be Rev 0.</small></div></div>
      <div className="row"><label htmlFor="new-doc-pic">Responsible</label><div><select id="new-doc-pic" value={newPic} onChange={e => setNewPic(e.target.value)}>{USERS.filter(u => !u.docon).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div></div>
      <div className="row"><label htmlFor="new-doc-plan">First plan</label><div><input id="new-doc-plan" type="date" value={newPlan} onChange={e => setNewPlan(e.target.value)} /></div></div>
      {newError && <p className="err" role="alert">{newError}</p>}
    </Dialog>
    <Dialog title="Edit deliverable" open={!!editing} onClose={() => { setEditing(''); setEditNo(''); setEditError('') }} foot={<><button onClick={() => { setEditing(''); setEditNo(''); setEditError('') }}>Cancel</button><button className="main" onClick={saveEdit}>Save changes</button></>}>
      <div className="row"><label htmlFor="edit-doc-no">Document no.</label><div><input id="edit-doc-no" value={editNo} readOnly /></div></div>
      <div className="row"><label htmlFor="edit-doc-title">Document title</label><div><input id="edit-doc-title" value={editTitle} disabled={!!docs.find(d => d.no === editing)?.revs.length} onChange={e => setEditTitle(e.target.value)} /></div></div>
      <div className="row"><label htmlFor="edit-doc-disc">Discipline</label><div><select id="edit-doc-disc" value={editDisc} disabled={!!docs.find(d => d.no === editing)?.revs.length} onChange={e => setEditDisc(e.target.value)}>{project.disciplines.filter(d => d.active).map(d => <option key={d.id} value={d.name}>{d.name}</option>)}</select></div></div>
      <div className="row"><label htmlFor="edit-doc-purpose">Purpose</label><div><select id="edit-doc-purpose" value={editPurpose} disabled={!!docs.find(d => d.no === editing)?.revs.length} onChange={e => setEditPurpose(e.target.value as 'IFA' | 'IFI')}><option value="IFA">IFA</option><option value="IFI">IFI</option></select><small className="hint">Initial revision will be Rev 0.</small></div></div>
      <div className="row"><label htmlFor="edit-doc-pic">Responsible</label><div><select id="edit-doc-pic" value={editPic} onChange={e => setEditPic(e.target.value)}>{USERS.filter(u => !u.docon).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div></div>
      <div className="row"><label htmlFor="edit-doc-plan">First plan</label><div><input id="edit-doc-plan" type="date" value={editPlan} disabled={!!docs.find(d => d.no === editing)?.revs.length} onChange={e => setEditPlan(e.target.value)} /></div></div>
      {editError && <p className="err" role="alert">{editError}</p>}
    </Dialog>
    <Dialog wide title={open} open={!!doc} onClose={() => setOpen('')}>{doc && <Revisions doc={doc} />}</Dialog>
  </>
}
