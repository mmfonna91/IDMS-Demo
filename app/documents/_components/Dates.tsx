'use client'
import { useState } from 'react'
import { Late } from '@/components/bits.tsx'
import { addDays, docState, dueText, fmt, internal, nameOf, target, today, type Doc, type Revision } from '@/lib/model.ts'
import { useStore, useUser } from '@/lib/store.tsx'

/** The dates of one document that drive its reminder. Which ones can be entered depends on where the document is. */
export function Dates({ doc }: { doc: Doc }) {
  const { project, set } = useStore(), state = docState(doc, project.codes), r = doc.revs[0], { docon } = useUser()
  const [plan, setPlan] = useState(doc.plan), [got, setGot] = useState(r?.responded || today()), [code, setCode] = useState(r?.code || ''), [comment, setComment] = useState(r?.comment || '')
  const [own, setOwn] = useState(r?.nextDue || ''), [err, setErr] = useState(''), [saved, setSaved] = useState(false)
  const back = !!code && !project.codes.find(c => c.code === code)?.closes, auto = got ? addDays(got, project.resubmitDays) : ''
  const save = () => {
    const bad = !r ? !plan && 'Enter the first planned submission date.'
      : !got ? 'Enter the date you received the document.' : got < r.sent ? `The document was sent on ${fmt(r.sent)}, so it cannot be received before that.` : got > today() ? 'The received date cannot be in the future.'
      : !code ? 'Choose the review code the client gave.' : back && own && own < got && 'The target cannot be before the last received date.'
    setErr(bad || ''); setSaved(!bad)
    if (bad) return
    const next: Partial<Revision> = { responded: got, code, comment, nextDue: back && own && own !== auto ? own : undefined }
    set(s => ({ ...s, docs: s.docs.map(d => d.no !== doc.no ? d : r ? { ...d, revs: [{ ...d.revs[0], ...next }, ...d.revs.slice(1)] } : { ...d, plan }) }))
  }
  const on = <T,>(f: (v: T) => void) => (v: T) => { f(v); setSaved(false); setErr('') }
  const due = target(doc, project), assign = (pic: string) => set(s => ({ ...s, docs: s.docs.map(d => d.no === doc.no ? { ...d, pic } : d) }))
  return <section className="dates">
    <div className="now"><h3>{!r ? 'First submission' : state === 'Open client' ? 'Record the client return' : 'Last return'}</h3>{due && <span>Target {fmt(due)} <Late v={dueText(due, project)} /></span>}</div>
    <div className="fields">
      {!r ? <label>First submission plan<input id="d-plan" type="date" value={plan} onChange={e => on(setPlan)(e.target.value)} /></label> : <>
        <label>Last received<input id="d-got" type="date" min={r.sent} max={today()} value={got} onChange={e => on(setGot)(e.target.value)} /></label>
        <label>Review code<select id="d-code" value={code} onChange={e => on(setCode)(e.target.value)}><option value="">Choose</option>{project.codes.map(c => <option key={c.code} value={c.code}>{c.code}: {c.label}</option>)}</select></label>
        {back && <label>Target resubmission<input id="d-target" type="date" value={own || auto} onChange={e => on(setOwn)(e.target.value)} /></label>}
        <label className="long">Client comment<input id="d-comment" value={comment} onChange={e => on(setComment)(e.target.value)} /></label></>}
      <button className="main" onClick={save}>Save dates</button>
    </div>
    <p className="who-does">{docon ? <label>Responsible, gets the reminder <select id="d-pic" value={doc.pic} onChange={e => assign(e.target.value)}><option value="">Not assigned</option>{internal(project, doc.pic).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label> : <>Responsible: <b>{nameOf(doc.pic, project) || 'Not assigned'}</b></>}</p>
    {back && <p className="hint">{own && own !== auto ? <>Set by hand. <button className="link" onClick={() => on(setOwn)('')}>Use {project.resubmitDays} days after receipt</button></> : `${project.resubmitDays} days after the last received date, from Project settings. Change the date to set it by hand.`}</p>}
    {err && <p className="err" role="alert">{err}</p>}{saved && <p role="status">Dates saved.</p>}
  </section>
}
