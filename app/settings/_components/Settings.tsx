'use client'
import { useState } from 'react'
import type { DisciplineSetting, DocumentTypeSetting, Project, ReviewCode } from '@/lib/model.ts'
import { useStore, useUser } from '@/lib/store.tsx'

type Section = 'General' | 'Disciplines' | 'Document types' | 'Numbering' | 'Workflow' | 'Notifications'
const sections: Section[] = ['General', 'Disciplines', 'Document types', 'Numbering', 'Workflow', 'Notifications']
const field = (label: string, value: string, change: (v: string) => void) => <label className="setting-field"><b>{label}</b><input value={value} onChange={e => change(e.target.value)} /></label>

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
  const updateType = (id: string, patch: Partial<DocumentTypeSetting>) => edit({ documentTypes: project.documentTypes.map(d => d.id === id ? { ...d, ...patch } : d) })
  const addType = () => {
    const name = label.trim(), v = code.trim().toUpperCase()
    if (!name || !/^[A-Z0-9]{2,5}$/.test(v)) return setErr('Enter a document type and a 2–5 character code.')
    if (project.documentTypes.some(d => d.code === v || d.name.toLowerCase() === name.toLowerCase())) return setErr('Document type name or code already exists.')
    edit({ documentTypes: [...project.documentTypes, { id: `dt${Date.now()}`, name, code: v, active: true }] }); setCode(''); setLabel(''); setErr('')
  }
  const num = (key: 'reviewDays' | 'resubmitDays' | 'remindDays', title: string, help: string) => <label className="setting-field"><b>{title}</b><input type="number" min={1} max={90} value={project[key]} onChange={e => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 90) edit({ [key]: n }) }} /><span>{help}</span></label>
  return <div className="settings">
    <div className="head"><h1>Project settings</h1><span>Administrator only</span></div>
    <p>Configuration for <b>{project.name}</b>. Changes are stored separately for each project in this browser demo.</p>
    <div className="bar settings-tabs" role="tablist" aria-label="Project settings sections">{sections.map(s => <button key={s} role="tab" aria-selected={section === s} className={section === s ? 'active' : ''} onClick={() => { setSection(s); setErr('') }}>{s}</button>)}</div>
    {section === 'General' && <section><h2>Project information</h2>
      {field('Project name', project.name, name => edit({ name }))}
      {field('Project number / code', project.code, code => edit({ code }))}
      {field('Document number prefix', project.prefix, prefix => edit({ prefix }))}
      {field('Service', project.service, service => edit({ service }))}
      {field('Location', project.place, place => edit({ place }))}
      {field('Client', project.client, client => edit({ client }))}
    </section>}
    {section === 'Disciplines' && <section><h2>Project disciplines</h2><p>Manage the disciplines used in this project. Each project keeps its own list.</p><div className="scroll"><table><thead><tr><th>Discipline</th><th>Code</th><th>PIC user ID</th><th>Reviewer</th><th>Active</th></tr></thead><tbody>{project.disciplines.map(d => <tr key={d.id}><td>{field('Name', d.name, name => updateDiscipline(d.id, { name }))}</td><td>{field('Code', d.code, v => updateDiscipline(d.id, { code: v.toUpperCase() }))}</td><td>{field('PIC', d.pic, pic => updateDiscipline(d.id, { pic }))}</td><td>{field('Reviewer', d.reviewer, reviewer => updateDiscipline(d.id, { reviewer }))}</td><td><input aria-label={`Active ${d.name}`} type="checkbox" checked={d.active} onChange={e => updateDiscipline(d.id, { active: e.target.checked })} /></td></tr>)}</tbody></table></div><div className="bar addcode"><input placeholder="Discipline name" value={label} onChange={e => setLabel(e.target.value)} /><input placeholder="Code" maxLength={5} value={code} onChange={e => setCode(e.target.value)} /><button onClick={addDiscipline}>Add discipline</button></div></section>}
    {section === 'Document types' && <section><h2>Document types</h2><div className="scroll"><table><thead><tr><th>Name</th><th>Code</th><th>Active</th></tr></thead><tbody>{project.documentTypes.map(d => <tr key={d.id}><td>{field('Name', d.name, name => updateType(d.id, { name }))}</td><td>{field('Code', d.code, v => updateType(d.id, { code: v.toUpperCase() }))}</td><td><input aria-label={`Active ${d.name}`} type="checkbox" checked={d.active} onChange={e => updateType(d.id, { active: e.target.checked })} /></td></tr>)}</tbody></table></div><div className="bar addcode"><input placeholder="Document type" value={label} onChange={e => setLabel(e.target.value)} /><input placeholder="Code" maxLength={5} value={code} onChange={e => setCode(e.target.value)} /><button onClick={addType}>Add document type</button></div></section>}
    {section === 'Numbering' && <section><h2>Document numbering</h2>{field('Separator', project.numbering.separator, separator => edit({ numbering: { ...project.numbering, separator } }))}<label className="setting-field"><b>Sequence length</b><input type="number" min={2} max={8} value={project.numbering.sequenceLength} onChange={e => edit({ numbering: { ...project.numbering, sequenceLength: Math.max(2, Math.min(8, Number(e.target.value) || 4)) } })} /></label>{field('Transmittal sequence prefix', project.numbering.transmittalPrefix, transmittalPrefix => edit({ numbering: { ...project.numbering, transmittalPrefix } }))}<p className="hint">Example format: {project.code}{project.numbering.separator}{project.disciplines[0]?.code || 'DIS'}{project.numbering.separator}CST{project.numbering.separator}CLT{project.numbering.separator}{project.numbering.transmittalPrefix}{project.numbering.separator}{'0'.repeat(project.numbering.sequenceLength)}</p></section>}
    {section === 'Workflow' && <section><h2>Review codes</h2><div className="scroll"><table><thead><tr><th>Code</th><th>Meaning</th><th>Effect</th><th>In use</th><th /></tr></thead><tbody>{project.codes.map(c => { const n = docs.filter(d => d.revs.some(r => r.code === c.code)).length; return <tr key={c.code}><td><b>{c.code}</b></td><td><input aria-label={`Meaning of ${c.code}`} value={c.label} onChange={e => one(c, { label: e.target.value })} /></td><td><select aria-label={`Effect of ${c.code}`} value={c.closes ? 'y' : 'n'} onChange={e => one(c, { closes: e.target.value === 'y' })}><option value="y">Closes the review</option><option value="n">Returns to consultant</option></select></td><td>{n} documents</td><td><button disabled={n > 0} onClick={() => edit({ codes: project.codes.filter(x => x.code !== c.code) })}>Remove</button></td></tr> })}</tbody></table></div><div className="bar addcode"><input placeholder="Code" maxLength={4} value={code} onChange={e => setCode(e.target.value)} /><input placeholder="Meaning" value={label} onChange={e => setLabel(e.target.value)} /><button onClick={addCode}>Add code</button></div></section>}
    {section === 'Notifications' && <section><h2>Dates and reminders</h2><div className="periods">{num('reviewDays', 'Client review', 'days after sending. New transmittals use this for their due date.')}{num('resubmitDays', 'Resubmission target', 'days after the last received date.')}{num('remindDays', 'Reminder', 'days before a target date.')}</div></section>}
    {err && <p className="err" role="alert">{err}</p>}
    <p className="hint">These settings are saved locally in the demo. Server-side administrator permissions and shared storage will be added with the backend.</p>
  </div>
}
