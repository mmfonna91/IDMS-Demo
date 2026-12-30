'use client'
import { useState, type ReactNode } from 'react'
import type { DisciplineSetting, Project, Purpose, ReviewCode } from '@/lib/model.ts'
import { useStore, useUser } from '@/lib/store.tsx'

type Section = 'General' | 'Disciplines' | 'Revision' | 'Workflow' | 'Notifications'
const sections: Section[] = ['General', 'Disciplines', 'Revision', 'Workflow', 'Notifications']

/** One label and its value. The value looks like text until someone points at it or selects it. */
const Row = ({ label, help, children }: { label: string; help?: string; children: ReactNode }) => <label className="srow"><span>{label}</span><div>{children}{help && <small>{help}</small>}</div></label>
const Text = ({ label, value, change, help }: { label: string; value: string; change: (v: string) => void; help?: string }) => <Row label={label} help={help}><input value={value} placeholder="Not set" onChange={e => change(e.target.value)} /></Row>

/** Keeps the typed text until the person leaves the field, so a comma can be typed before the next revision. */
function Sequence({ purpose, values, change }: { purpose: Purpose; values: string[]; change: (v: string[]) => void }) {
  const [text, setText] = useState<string | null>(null)
  const save = () => {
    if (text === null) return
    const v = text.split(',').map(x => x.trim()).filter(Boolean)
    change(v[0] === '0' ? v : ['0', ...v]); setText(null)
  }
  return <Row label={purpose}><input value={text ?? values.join(', ')} placeholder="0, 1, 2, 3" onChange={e => setText(e.target.value)} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') save() }} /></Row>
}

export function Settings() {
  const { project, docs, set } = useStore(), user = useUser()
  const [section, setSection] = useState<Section>('General')
  const [code, setCode] = useState(''), [label, setLabel] = useState(''), [err, setErr] = useState('')
  const edit = (p: Partial<Project>) => set(s => ({ ...s, project: { ...s.project, ...p } }))
  if (!user.docon) return <div className="settings"><h1>Project settings</h1><p>Only an administrator can change project settings.</p></div>
  const one = (c: ReviewCode, p: Partial<ReviewCode>) => edit({ codes: project.codes.map(x => x.code === c.code ? { ...x, ...p } : x) })
  const addCode = () => {
    const v = code.trim().toUpperCase()
    if (!v || !label.trim()) return setErr('Enter a code and its meaning.')
    if (project.codes.some(c => c.code === v)) return setErr(`Code ${v} is already in the list.`)
    edit({ codes: [...project.codes, { code: v, label: label.trim(), closes: false }] }); setCode(''); setLabel(''); setErr('')
  }
  const updateDiscipline = (id: string, patch: Partial<DisciplineSetting>) => edit({ disciplines: project.disciplines.map(d => d.id === id ? { ...d, ...patch } : d) })
  const addDiscipline = () => {
    const name = label.trim(), v = code.trim().toUpperCase()
    if (!name || !/^[A-Z0-9]{2,5}$/.test(v)) return setErr('Enter a discipline name and a 2–5 character code.')
    if (project.disciplines.some(d => d.code === v || d.name.toLowerCase() === name.toLowerCase())) return setErr('Discipline name or code already exists.')
    edit({ disciplines: [...project.disciplines, { id: `d${Date.now()}`, name, code: v, active: true, pic: '', reviewer: '' }] }); setCode(''); setLabel(''); setErr('')
  }
  const num = (key: 'reviewDays' | 'resubmitDays' | 'remindDays', title: string, help: string) => <Row label={title} help={help}><input type="number" min={1} max={90} value={project[key]} onChange={e => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 90) edit({ [key]: n }) }} /></Row>
  const open = (s: Section) => { setSection(s); setErr(''); setCode(''); setLabel('') }
  return <div className="settings">
    <div className="head"><h1>Project settings</h1><span>Administrator only</span></div>
    <div className="settings-tabs" role="tablist" aria-label="Project settings sections">{sections.map(s => <button key={s} role="tab" aria-selected={section === s} onClick={() => open(s)}>{s}</button>)}</div>
    <section className="card" role="tabpanel" aria-label={section}>
      {section === 'General' && <><h2>Project information</h2><p>Select a value to change it.</p>
        <div className="entry">
          <Text label="Project name" value={project.name} change={name => edit({ name })} />
          <Text label="Project number" value={project.code} change={code => edit({ code })} />
          <Text label="Document prefix" value={project.prefix} change={prefix => edit({ prefix })} />
        </div>
        <div className="entry">
          <Text label="Service" value={project.service} change={service => edit({ service })} />
          <Text label="Location" value={project.place} change={place => edit({ place })} />
          <Text label="Client" value={project.client} change={client => edit({ client })} />
        </div></>}
      {section === 'Disciplines' && <><h2>Project disciplines</h2><p>Each project keeps its own list. Select a value to change it.</p>
        {project.disciplines.map(d => <div key={d.id} className="entry pair">
          <Text label="Discipline" value={d.name} change={name => updateDiscipline(d.id, { name })} />
          <Text label="PIC user ID" value={d.pic} change={pic => updateDiscipline(d.id, { pic })} />
          <Text label="Code" value={d.code} change={v => updateDiscipline(d.id, { code: v.toUpperCase() })} />
          <Text label="Reviewer" value={d.reviewer} change={reviewer => updateDiscipline(d.id, { reviewer })} />
          <Row label="Active"><input type="checkbox" checked={d.active} onChange={e => updateDiscipline(d.id, { active: e.target.checked })} /></Row>
        </div>)}
        <div className="entry bar addcode"><input aria-label="Code of the new discipline" placeholder="Code" maxLength={5} value={code} onChange={e => setCode(e.target.value)} /><input aria-label="Name of the new discipline" placeholder="Discipline name" value={label} onChange={e => setLabel(e.target.value)} /><button onClick={addDiscipline}>Add discipline</button></div></>}
      {section === 'Revision' && <><h2>Revision sequence</h2><p>The revisions each document purpose goes through, separated by commas. Every new deliverable starts at Rev 0. Duplicate values are allowed.</p>
        <div className="entry">{(['IFA', 'IFI', 'IFC'] as Purpose[]).map(purpose => <Sequence key={purpose} purpose={purpose} values={project.revisionSequences?.[purpose] || ['0', '1', '2', '3']} change={v => edit({ revisionSequences: { ...project.revisionSequences, [purpose]: v } })} />)}</div></>}
      {section === 'Workflow' && <><h2>Review codes</h2><p>The codes the client can give. A code that documents already use cannot be removed.</p>
        {project.codes.map(c => { const n = docs.filter(d => d.revs.some(r => r.code === c.code)).length; return <div key={c.code} className="entry">
          <div className="srow"><span>Code</span><div className="codeline"><b>{c.code}</b><button className="link" aria-label={`Remove ${c.code}`} disabled={n > 0} onClick={() => edit({ codes: project.codes.filter(x => x.code !== c.code) })}>Remove</button></div></div>
          <Text label="Meaning" value={c.label} change={label => one(c, { label })} />
          <Row label="Effect"><select value={c.closes ? 'y' : 'n'} onChange={e => one(c, { closes: e.target.value === 'y' })}><option value="y">Closes the review</option><option value="n">Returns to consultant</option></select></Row>
          <div className="srow"><span>In use</span><div className="plain">{n} {n === 1 ? 'document' : 'documents'}</div></div>
        </div> })}
        <div className="entry bar addcode"><input aria-label="New code" placeholder="Code" maxLength={4} value={code} onChange={e => setCode(e.target.value)} /><input aria-label="Meaning of the new code" placeholder="Meaning" value={label} onChange={e => setLabel(e.target.value)} /><button onClick={addCode}>Add code</button></div></>}
      {section === 'Notifications' && <><h2>Dates and reminders</h2><p>Select a number to change it, from 1 to 90 days.</p>
        <div className="entry">{num('reviewDays', 'Client review', 'days after sending. New transmittals use this for their due date.')}{num('resubmitDays', 'Resubmission', 'days after the last received date.')}{num('remindDays', 'Reminder', 'days before a target date.')}</div></>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
    <p className="hint">Changes are stored for this project in this browser only. Shared storage and server-side permissions come with the backend.</p>
  </div>
}
