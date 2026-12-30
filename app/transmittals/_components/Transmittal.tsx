'use client'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { DataTable, type Col } from '@/components/DataTable.tsx'
import { CodeTag, Dialog, DropFiles, Editor, Rejected, Tag } from '@/components/bits.tsx'
import { nameOf, DOCON, draft, fmt, ME, readFileName, sendDraft, subjectFor, target, today, type Doc, type Project, type Item, type Transmittal } from '@/lib/model.ts'
import { CONTACTS, sampleFiles } from '@/lib/sample.ts'
import { A, useNav, useStore } from '@/lib/store.tsx'

const Row = ({ label, id, children }: { label: string; id?: string; children: ReactNode }) => <div className="row"><label htmlFor={id}>{label}</label><div>{children}</div></div>

const PO_COLS: Col<{ discipline: string; consultant: string; pics: string[] }>[] = [
  { key: 'd', label: 'Discipline', get: p => p.discipline, cell: p => <b>{p.discipline}</b> }, { key: 'v', label: 'Consultant', get: p => p.consultant }, { key: 'p', label: 'PIC', get: p => p.pics.join(', ') },
]
const PEOPLE: Col<typeof CONTACTS[number]>[] = [
  { key: 'e', label: 'User name', width: 230, get: c => c.email }, { key: 'r', label: 'Job title', get: c => c.role }, { key: 'd', label: 'Discipline', width: 150, get: c => c.discipline },
]
const documentCols = (p: Project): Col<Doc>[] => [
  { key: 'no', label: 'Document no.', width: 150, get: d => d.no, cell: d => <b>{d.no}</b> }, { key: 't', label: 'Document title', width: 220, get: d => d.title },
  { key: 'r', label: 'Rev', get: d => d.revs[0]?.rev || '' }, { key: 's', label: 'Status', get: d => d.revs[0]?.purpose || '' }, { key: 'c', label: 'Code', get: d => d.revs[0]?.code || '', cell: d => <CodeTag v={d.revs[0]?.code} /> },
  { key: 'm', label: 'Client comment', width: 220, get: d => d.revs[0]?.comment || '' }, { key: 'u', label: 'Target submit', width: 110, get: d => fmt(target(d, p)), sort: d => target(d, p) || '9' },
]

function Header({ t, edit, errors }: { t: Transmittal; edit: (p: Partial<Transmittal>) => void; errors: Record<string, string> }) {
  const { project } = useStore()
  const [pick, setPick] = useState<'' | 'po' | 'to' | 'cc'>(''), [chosen, setChosen] = useState<string[]>([])
  const people = (k: 'to' | 'cc', label: string) => <Row label={label}>
    <div className="people">{t[k].map(e => <span key={e}>{e}<button aria-label={`Remove ${e}`} onClick={() => edit({ [k]: t[k].filter(x => x !== e) })}>×</button></span>)}
      <button onClick={() => { setChosen(t[k]); setPick(k) }}>Choose {label}</button></div>{errors[k] && <p className="err">{errors[k]}</p>}</Row>
  return <div className="sheet">
    <div>
      <Row label="Category">Transmittal</Row>
      <Row label="Transmittal no.">Given when you send</Row>
      <Row label="From">{t.from}</Row>
      <Row label="Discipline"><button className="field" onClick={() => setPick('po')}>{t.discipline || 'Choose discipline'}</button>{errors.discipline && <p className="err">{errors.discipline}</p>}</Row>
      {people('to', 'To')}{people('cc', 'CC')}
      <Row label="Subject" id="t-subject"><input id="t-subject" value={t.subject} onChange={e => edit({ subject: e.target.value })} />{errors.subject && <p className="err">{errors.subject}</p>}</Row>
    </div>
    <div>
      <Row label="Status"><Tag v="Draft" /></Row>
      <Row label="Due date" id="t-due"><input id="t-due" type="date" min={today()} value={t.due} onChange={e => edit({ due: e.target.value })} />{errors.due && <p className="err">{errors.due}</p>}</Row>
      <Row label="Type"><div className="seg" role="group" aria-label="Type">{(['Public', 'Private'] as const).map(x => <button key={x} aria-pressed={t.type === x} onClick={() => edit({ type: x })}>{x}</button>)}</div></Row>
      <Row label="Document control">{DOCON.map(x => <span className="line" key={x}>{x}</span>)}</Row>
    </div>
    <Dialog title="Choose discipline" open={pick === 'po'} onClose={() => setPick('')}>
      {t.items.length > 0 && <p>Choosing another discipline removes the documents already added to this draft.</p>}
      <DataTable id="po" cols={PO_COLS} rows={project.disciplines.filter(d => d.active).map(d => ({ discipline: d.name, consultant: 'MiCE Enjinering', pics: [nameOf(d.pic, project) || 'Not set'] }))} rowKey={p => p.discipline} selected={t.discipline} onSelect={p => { edit({ discipline: p.discipline, subject: !t.subject || t.subject === subjectFor(project, t.discipline) ? subjectFor(project, p.discipline) : t.subject, items: p.discipline === t.discipline ? t.items : [] }); setPick('') }} />
    </Dialog>
    <Dialog title={pick === 'cc' ? 'Choose CC' : 'Choose To'} open={pick === 'to' || pick === 'cc'} onClose={() => setPick('')}
      foot={<button className="main" onClick={() => { edit({ [pick]: chosen }); setPick('') }}>Use {chosen.length} selected</button>}>
      <DataTable id="people" cols={PEOPLE} rows={CONTACTS} rowKey={c => c.email} checks={{ allowed: () => true, value: chosen, set: setChosen }}
        onSelect={c => setChosen(v => v.includes(c.email) ? v.filter(x => x !== c.email) : [...v, c.email])} />
    </Dialog>
  </div>
}

/** Clears the message on a field as soon as that field changes. */
const drop = (e: Record<string, string>, p: object) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p)))

const check = (t: Transmittal, sending: boolean) => {
  const e: Record<string, string> = {}
  if (!t.discipline) e.discipline = 'Choose the discipline this transmittal belongs to.'
  if (!t.subject.trim()) e.subject = 'Enter a subject.'
  if (!t.due) e.due = 'Choose a due date.'
  if (sending && !t.to.length) e.to = 'Choose at least one recipient.'
  const missing = t.items.filter(i => !i.file).length
  if (sending && !t.items.length) e.items = 'Add at least one document before sending.'
  else if (sending && missing) e.items = missing === 1 ? 'One document still needs its file.' : `${missing} documents still need their files.`
  return e
}

/** Notes kept by the consultant's own team. */
function WorkLog({ t }: { t: Transmittal }) {
  const { set } = useStore(), [text, setText] = useState('')
  const add = () => { set(s => ({ ...s, trns: s.trns.map(x => x.id === t.id ? { ...x, log: [{ date: today(), by: ME, text: text.trim() }, ...(x.log || [])] } : x) })); setText('') }
  return <div role="tabpanel"><div className="bar addlog"><input id="log-text" aria-label="New log entry" placeholder="What was done" value={text} onChange={e => setText(e.target.value)} /><button disabled={!text.trim()} onClick={add}>Add entry</button></div>
    <Table heads={['Date', 'By', 'Description']} empty="No entries yet." rows={(t.log || []).map(l => [fmt(l.date), l.by, l.text])} /></div>
}
const Table = ({ heads, rows, empty }: { heads: string[]; rows: ReactNode[][]; empty: string }) => <div className="grid"><div className="scroll"><table><thead><tr>{heads.map(h => <th key={h}>{h}</th>)}</tr></thead>
  <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k} data-l={heads[k]} className={c ? '' : 'blank'}>{c}</td>)}</tr>)}{!rows.length && <tr><td className="none" colSpan={heads.length}>{empty}</td></tr>}</tbody></table></div></div>

export function NewTransmittal() {
  const { set, project } = useStore(), { go } = useNav()
  const [t, setT] = useState(() => draft(project, '')), [errors, setErrors] = useState<Record<string, string>>({})
  const save = () => {
    const e = check(t, false); setErrors(e)
    if (Object.keys(e).length) return
    const id = `d${Date.now()}`
    set(s => ({ ...s, trns: [...s.trns, { ...t, id }] })); go(`/transmittals/${id}`)
  }
  return <>
    <div className="head"><h1>New transmittal</h1><button className="main" onClick={save}>Save draft</button></div>
    <Header t={t} errors={errors} edit={p => { setT({ ...t, ...p }); setErrors(e => drop(e, p)) }} />
    <h2>Message</h2><Editor id="new-body" value={t.body} onChange={body => setT(x => ({ ...x, body }))} />
    <p className="hint">Save the draft first. You add the documents on the next screen.</p>
  </>
}

function Draft({ t }: { t: Transmittal }) {
  const { docs, project, set } = useStore()
  const [tab, setTab] = useState<'doc' | 'body' | 'log'>('doc'), [errors, setErrors] = useState<Record<string, string>>({}), [bad, setBad] = useState<string[]>([]), [vd, setVd] = useState(false)
  const att = useRef<HTMLInputElement>(null)
  const edit = (p: Partial<Transmittal>) => { setErrors(e => drop(e, p)); set(s => ({ ...s, trns: s.trns.map(x => x.id === t.id ? { ...x, ...p } : x) })) }
  const editItem = (no: string, p: Partial<Item>) => edit({ items: t.items.map(i => i.docNo === no ? { ...i, ...p } : i) })
  const add = (names: string[]) => {
    let items = [...t.items]
    const wrong: string[] = []
    for (const n of names) { const r = readFileName(n, docs, t.discipline, items.filter(i => i.file).map(i => i.docNo)); if ('error' in r) wrong.push(`${n}: ${r.error}.`); else if (items.some(i => i.docNo === r.item.docNo)) items = items.map(i => i.docNo === r.item.docNo ? { ...i, ...r.item } : i); else items.push({ ...r.item, due: t.due, remark: '' }) }
    setBad(wrong); edit({ items })
  }
  const send = () => { const e = check(t, true); setErrors(e); if (e.items) setTab('doc'); if (!Object.keys(e).length) set(s => sendDraft(s, t.id)) }
  const vdRows = useMemo(() => docs.filter(d => d.discipline === t.discipline), [docs, t.discipline])
  return <>
    <div className="head"><h1>Draft transmittal</h1><span className="hint">Changes are kept as you type</span><button className="main" onClick={send}>Send</button></div>
    <Header t={t} edit={edit} errors={errors} />
    <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'doc'} onClick={() => setTab('doc')}>Documents ({t.items.length})</button><button role="tab" aria-selected={tab === 'body'} onClick={() => setTab('body')}>Message{t.attachments.length ? ` (${t.attachments.length})` : ''}</button><button role="tab" aria-selected={tab === 'log'} onClick={() => setTab('log')}>Working log</button></div>
    {tab === 'log' ? <WorkLog t={t} /> : tab === 'body' ? <div role="tabpanel"><Editor id="draft-body" value={t.body} onChange={body => edit({ body })} />
      <div className="bar"><button onClick={() => att.current!.click()}>Add attachment</button><input ref={att} type="file" multiple hidden onChange={e => { edit({ attachments: [...new Set([...t.attachments, ...[...e.target.files!].map(f => f.name)])] }); e.target.value = '' }} /></div>
      <div className="people">{t.attachments.map(a => <span key={a}>{a}<button aria-label={`Remove ${a}`} onClick={() => edit({ attachments: t.attachments.filter(x => x !== a) })}>×</button></span>)}</div></div>
    : <div role="tabpanel">
      <DropFiles add={f => add(f.map(x => x.name))}><button onClick={() => setVd(true)}>Show document list</button><button onClick={() => add(sampleFiles({ docs, project }, t.discipline, t.items.filter(i => !i.file)))}>Try sample files</button></DropFiles>
      <Rejected list={bad} />
      {errors.items && <p className="err" role="alert">{errors.items}</p>}
      <div className="grid"><div className="scroll"><table><thead><tr>{['File name', 'Document no.', 'Document title', 'Rev', 'Status', 'Due date', 'Remark', ''].map((h, i) => <th key={i}>{h || <span className="sr">Remove</span>}</th>)}</tr></thead>
        <tbody>{t.items.map(i => <tr key={i.docNo}><td data-l="File name">{i.file || <span className="late">Needs a file</span>}</td><td data-l="Document no."><b className="docno">{i.docNo}</b></td><td data-l="Document title">{i.title}</td><td data-l="Rev">{i.rev}</td><td data-l="Status">{i.purpose}</td>
          <td data-l="Due date"><input id={`due-${i.docNo}`} type="date" aria-label={`Due date ${i.docNo}`} min={today()} value={i.due} onChange={e => e.target.value && editItem(i.docNo, { due: e.target.value })} /></td>
          <td data-l="Remark"><input id={`rem-${i.docNo}`} aria-label={`Remark ${i.docNo}`} value={i.remark} onChange={e => editItem(i.docNo, { remark: e.target.value })} /></td>
          <td><button onClick={() => edit({ items: t.items.filter(x => x !== i) })} aria-label={`Remove ${i.docNo}`}>Remove</button></td></tr>)}
          {!t.items.length && <tr><td className="none" colSpan={8}>No documents added yet.</td></tr>}</tbody></table></div></div>
    </div>}
    <Dialog title={`Document list, ${t.discipline}`} open={vd} onClose={() => setVd(false)}><DataTable id="vd" cols={documentCols(project)} rows={vdRows} rowKey={d => d.no} pageSize={8} /></Dialog>
  </>
}

function Sent({ t }: { t: Transmittal }) {
  const { docs, trns } = useStore(), [tab, setTab] = useState<'info' | 'log' | 'mail'>('info')
  const back = t.dir === 'Client to consultant', other = back && trns.find(x => x.no === t.no.split('-RETURN-')[0])
  const returned = back ? [] : docs.flatMap(d => d.revs.filter(r => r.transmittal === t.no && r.returnFile).map(r => ({ d, r })))
  const link = (no?: string) => { const x = trns.find(y => y.no === no); return x ? <A to={`/transmittals/${x.id}`}>{no}</A> : no }
  return <>
    <div className="head"><h1 className="long">{t.no}</h1><Tag v={back ? 'Returned by client' : 'Sent to client'} /></div>
    <div className="tabs" role="tablist">{([['info', 'Transmittal'], ['log', `Working log${t.log?.length ? ` (${t.log.length})` : ''}`], ['mail', 'Email log']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'log' ? <WorkLog t={t} /> : tab === 'mail' ? <div role="tabpanel"><Table heads={['Date', 'To', 'Title']} empty="No email yet." rows={[[fmt(t.sent), [...t.to, ...t.cc].join(', '), `${t.no} ${back ? 'returned' : 'submitted'}, ${t.items.length} ${t.items.length === 1 ? 'document' : 'documents'}`]]} /><p className="hint">Example of the record the live system would keep. This preview sends no email.</p></div> : <div role="tabpanel">
      <div className="sheet"><div><Row label="Subject">{t.subject}</Row><Row label="From">{t.from}</Row><Row label="To">{t.to.map(x => <span className="line" key={x}>{x}</span>)}</Row>{t.cc.length > 0 && <Row label="CC">{t.cc.map(x => <span className="line" key={x}>{x}</span>)}</Row>}</div>
        <div><Row label="Discipline">{t.discipline}</Row><Row label="Send date">{fmt(t.sent)}</Row><Row label="Due date">{fmt(t.due)}</Row><Row label="Type">{t.type}</Row>{other && <Row label="In reply to">{link(other.no)}</Row>}</div></div>
      <h2>{back ? 'Files returned by the client' : 'Files submitted by the consultant'}</h2>
      <Table heads={['Document no.', 'Document title', 'Rev', 'Status', back ? 'Code' : 'Remark', 'File name']} empty="No documents." rows={t.items.map(i => [<b className="docno">{i.docNo}</b>, i.title, i.rev, i.purpose, back ? <CodeTag v={i.remark} /> : i.remark, i.file])} />
      {!back && <><h2>Files returned by the client</h2><Table heads={['Document no.', 'Code', 'Comment', 'File name', 'Return no.']} empty="The client has not returned these documents yet." rows={returned.map(({ d, r }) => [<b className="docno">{d.no}</b>, <CodeTag v={r.code} />, r.comment, r.returnFile, link(r.returnNo)])} /></>}
      <h2>Message</h2><div className="message" dangerouslySetInnerHTML={{ __html: t.body || '<p>No message.</p>' }} />
      {t.attachments.length > 0 && <><h2>Attachments</h2><div className="people">{t.attachments.map(a => <span key={a}>{a}</span>)}</div></>}
    </div>}
  </>
}

export function TransmittalScreen({ id }: { id: string }) {
  const t = useStore().trns.find(x => x.id === id)
  if (!t) return <><h1>Transmittal not found</h1><p>It may have been deleted, or the sample data was reset when the page reloaded.</p><p><A to="/home">Back to the dashboard</A></p></>
  return t.status === 'Draft' ? <Draft key={id} t={t} /> : <Sent key={id} t={t} />
}
