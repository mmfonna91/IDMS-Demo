'use client'
import { useState } from 'react'
import type { Project, ReviewCode } from '@/lib/model.ts'
import { useStore } from '@/lib/store.tsx'

export function Settings() {
  const { project, docs, set } = useStore(), [code, setCode] = useState(''), [label, setLabel] = useState(''), [err, setErr] = useState('')
  const edit = (p: Partial<Project>) => set(s => ({ ...s, project: { ...s.project, ...p } }))
  const one = (c: ReviewCode, p: Partial<ReviewCode>) => edit({ codes: project.codes.map(x => x === c ? { ...x, ...p } : x) })
  const add = () => {
    const v = code.trim().toUpperCase()
    if (!v || !label.trim()) return setErr('Enter a code and its meaning.')
    if (project.codes.some(c => c.code === v)) return setErr(`Code ${v} is already in the list.`)
    edit({ codes: [...project.codes, { code: v, label: label.trim(), closes: false }] }); setCode(''); setLabel(''); setErr('')
  }
  const num = (key: 'reviewDays' | 'resubmitDays' | 'remindDays', label: string, what: string) => <label><b>{label}</b><input id={key} type="number" min={1} max={90} value={project[key]} onChange={e => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 90) edit({ [key]: n }) }} /><span>{what}</span></label>
  return <div className="settings">
    <div className="head"><h1>Project settings</h1></div>
    <h2>Review codes</h2>
    <p>These settings apply only to {project.name}. Changes take effect at once in the dashboard and in document status.</p>
    <div className="scroll"><table><thead><tr><th>Code</th><th>Meaning</th><th>Effect on the document</th><th>In use</th><th><span className="sr">Remove</span></th></tr></thead><tbody>
      {project.codes.map((c, i) => {
        const n = docs.filter(d => d.revs.some(r => r.code === c.code)).length
        return <tr key={c.code}><td data-l="Code"><b>{c.code}</b></td>
          <td data-l="Meaning"><input id={`code-l-${i}`} aria-label={`Meaning of ${c.code}`} value={c.label} onChange={e => one(c, { label: e.target.value })} /></td>
          <td data-l="Effect"><select id={`code-e-${i}`} aria-label={`Effect of ${c.code}`} value={c.closes ? 'y' : 'n'} onChange={e => one(c, { closes: e.target.value === 'y' })}><option value="y">Closes the review</option><option value="n">Returns to consultant</option></select></td>
          <td data-l="In use">{n} {n === 1 ? 'document' : 'documents'}</td>
          <td><button disabled={n > 0} title={n ? 'A code in use cannot be removed' : undefined} aria-label={`Remove ${c.code}`} onClick={() => edit({ codes: project.codes.filter(x => x !== c) })}>Remove</button></td></tr>
      })}</tbody></table></div>
    <h2>Add a code</h2>
    <div className="bar addcode"><input id="new-code" aria-label="Code" placeholder="Code" maxLength={4} value={code} onChange={e => setCode(e.target.value)} /><input id="new-label" aria-label="Meaning" placeholder="Meaning" value={label} onChange={e => setLabel(e.target.value)} /><button onClick={add}>Add code</button></div>
    {err && <p className="err" role="alert">{err}</p>}
    <h2>Dates and reminders</h2>
    <div className="periods">
      {num('reviewDays', 'Client review', 'days after sending. New transmittals use this for their due date.')}
      {num('resubmitDays', 'Resubmission target', 'days after the last received date. All targets follow it, except those set by hand.')}
      {num('remindDays', 'Reminder', 'days before a target date.')}
    </div>
    <p className="hint">The first target of a document is its first submission plan.</p>
  </div>
}
