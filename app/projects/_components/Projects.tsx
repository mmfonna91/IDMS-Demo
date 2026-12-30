'use client'
import { useMemo, useRef, useState } from 'react'
import { docState, isLate, type Project, type State } from '@/lib/model.ts'
import { useNav, useProjects, useUser } from '@/lib/store.tsx'

const count = ({ docs, project, project: { codes } }: State) => [
  ['Documents', docs.length],
  ['Open consultant', docs.filter(d => docState(d, codes) === 'Open consultant').length],
  ['Overdue', docs.filter(d => isLate(d, project)).length],
] as const

export function Projects() {
  const { data, choose, put } = useProjects(), { path, go } = useNav(), user = useUser()
  const [query, setQuery] = useState(''), [layout, setLayout] = useState<'list'|'grid'>('list')
  const [editing, setEditing] = useState<string|null>(null), [draft, setDraft] = useState<Partial<Project>>({})
  const dialog = useRef<HTMLDialogElement>(null)
  const rows = useMemo(() => Object.values(data.projects).filter(s => [s.project.name,s.project.code,s.project.client,s.project.place,s.project.service].join(' ').toLowerCase().includes(query.toLowerCase())), [data.projects,query])
  const next = ['/documents', '/settings', '/transmittals/new', '/transmittals/in', '/transmittals/out', '/transmittals/drafts'].includes(path) ? path : '/home'
  const startEdit = (s: State) => { setEditing(s.project.code); setDraft({name:s.project.name,service:s.project.service,place:s.project.place,client:s.project.client,owner:s.project.owner}); dialog.current?.showModal() }
  const save = () => {
    if (!editing || !draft.name?.trim()) return
    const projects = { ...data.projects, [editing]: { ...data.projects[editing], project: { ...data.projects[editing].project, ...draft, name:draft.name.trim(), service:draft.service?.trim()||'', place:draft.place?.trim()||'', client:draft.client?.trim()||'', owner:draft.owner?.trim()||'' } } }
    put({projects}); dialog.current?.close(); setEditing(null)
  }
  return <>
    <div className="head projects-heading"><h1>Choose a project</h1><span className="hint">Documents, dates and statuses are invented samples, except the GEPP Minahasa document titles</span></div>
    <div className="project-tools"><label className="project-search"><span aria-hidden>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search project (name, number, client, location)" aria-label="Search projects"/></label><div className="project-view"><button aria-label="List view" aria-pressed={layout==='list'} onClick={()=>setLayout('list')}>☷</button><button aria-label="Grid view" aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}>▦</button></div></div>
    <ul className={`projects project-cards ${layout}`}>{rows.map(s => <li key={s.project.code}>
      <button className="project-select" onClick={() => { choose(s.project.code); go(next) }}>
        <span className="project-folder" aria-hidden>▱</span>
        <span className="who"><b>{s.project.name}</b><span>{s.project.service}{s.project.service && s.project.place ? ', ' : ''}{s.project.place}</span><span>Project no. {s.project.code} <i>|</i> Client: {s.project.client}</span></span>
        {count(s).map(([l,n]) => <span key={l} className={`project-metric ${l==='Overdue'&&n?'over':''}`}><strong>{n.toLocaleString()}</strong><small>{l}</small></span>)}
        <span className="project-arrow" aria-hidden>›</span>
      </button>
      {user.docon && <button className="project-edit" onClick={()=>startEdit(s)}>Edit project</button>}
    </li>)}</ul>
    {!rows.length && <p className="project-empty">No projects match your search.</p>}
    <dialog ref={dialog} className="project-dialog" onClose={()=>setEditing(null)}>
      <header><h2>Edit project information</h2><button className="link" onClick={()=>dialog.current?.close()}>Close</button></header>
      <div className="dlg project-form">
        {([['Project name','name'],['Service','service'],['Location','place'],['Client','client'],['Owner','owner']] as const).map(([label,key])=><label key={key}><span>{label}</span><input value={String(draft[key]??'')} onChange={e=>setDraft(v=>({...v,[key]:e.target.value}))}/></label>)}
        <label><span>Project number</span><input value={editing||''} disabled/></label>
      </div>
      <footer><button onClick={()=>dialog.current?.close()}>Cancel</button><button className="main" onClick={save} disabled={!draft.name?.trim()}>Save changes</button></footer>
    </dialog>
  </>
}
