'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { docState, isLate, type Project, type State } from '@/lib/model.ts'
import { useNav, useProjects, useUser } from '@/lib/store.tsx'

const count = (s: State) => [
  ['Documents', s.docs.length],
  ['Open consultant', s.docs.filter(d => docState(d, s.project.codes) === 'Open consultant').length],
  ['Overdue', s.docs.filter(d => isLate(d, s.project)).length],
] as const

export function Projects() {
  const { data, choose, put } = useProjects(), { path, go } = useNav(), user = useUser()
  const [query, setQuery] = useState(''), [page, setPage] = useState(1)
  const [editing, setEditing] = useState<string|null>(null), [draft, setDraft] = useState<Partial<Project>>({})
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const closeMenus = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Element && !target.closest('.project-actions')) {
        document.querySelectorAll<HTMLDetailsElement>('.project-actions[open]').forEach(menu => { menu.open = false })
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') document.querySelectorAll<HTMLDetailsElement>('.project-actions[open]').forEach(menu => { menu.open = false })
    }
    document.addEventListener('pointerdown', closeMenus)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenus)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])
  const rows = useMemo(() => Object.values(data.projects).filter(s => [s.project.name,s.project.code,s.project.client,s.project.place,s.project.service].join(' ').toLowerCase().includes(query.toLowerCase())), [data.projects,query])
  const pageSize = 5
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const visibleRows = rows.slice((Math.min(page, pageCount) - 1) * pageSize, Math.min(page, pageCount) * pageSize)
  const next = ['/documents', '/settings', '/transmittals/new', '/transmittals/in', '/transmittals/out', '/transmittals/drafts'].includes(path) ? path : '/home'
  const startEdit = (s: State) => { setEditing(s.project.code); setDraft({code:s.project.code,name:s.project.name,service:s.project.service,place:s.project.place,client:s.project.client,owner:s.project.owner}); dialog.current?.showModal() }
  const save = () => {
    if (!editing || !draft.name?.trim() || !draft.code?.trim()) return
    const newCode = draft.code.trim()
    if (newCode !== editing && data.projects[newCode]) { window.alert('Project number is already in use.'); return }
    const updated = { ...data.projects[editing], project: { ...data.projects[editing].project, ...draft, code:newCode, name:draft.name.trim(), service:draft.service?.trim()||'', place:draft.place?.trim()||'', client:draft.client?.trim()||'', owner:draft.owner?.trim()||'' } }
    const projects = { ...data.projects }
    delete projects[editing]
    projects[newCode] = updated
    put({projects})
    dialog.current?.close()
    setEditing(null)
  }
  return <>
    <div className="project-sticky">
    <div className="head projects-heading"><h1>Choose a project</h1></div>
    <div className="project-tools"><label className="project-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.7"/><path d="m16 16 5 5"/></svg><input value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="Search project (name, number, client, location)" aria-label="Search projects"/></label></div></div>
    <section className="project-list-frame"><h2 className="project-list-title">Project List</h2><ul className="projects project-cards">{visibleRows.map(s => <li key={s.project.code}>
      <button className="project-select" onClick={() => { choose(s.project.code); go(next) }}>
        <span className="project-folder" aria-hidden><svg viewBox="0 0 24 24"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H10l2 2h6.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><path d="M3 9h18"/></svg></span>
        <span className="who"><b>{s.project.name}</b><span>{s.project.service}{s.project.service && s.project.place ? ', ' : ''}{s.project.place}</span><span>{s.project.code ? <>Project no. {s.project.code} <i>|</i> </> : null}Client: {s.project.client}</span></span>
        {count(s).map(([l,n]) => <span key={l} className={`project-metric ${l==='Overdue'&&n?'over':''}`}><svg viewBox="0 0 24 24" aria-hidden="true">{l==='Documents' ? <><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></> : l==='Open consultant' ? <><path d="M16 20v-1.5a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4V20"/><circle cx="10" cy="7" r="3.5"/><path d="M17 4.5a3.5 3.5 0 0 1 0 6.8M20 20v-1.5a4 4 0 0 0-2.8-3.8"/></> : <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></>}</svg><span><strong>{n.toLocaleString()}</strong><small>{l}</small></span></span>)}
        <span className="project-arrow" aria-hidden>›</span>
      </button>
      {user.docon && <details className="project-actions" onMouseLeave={e=>{e.currentTarget.open=false}}>
        <summary aria-label="Project actions" title="Project actions"><span>⋮</span></summary>
        <div className="project-actions-menu">
          <button onClick={()=>startEdit(s)}><span aria-hidden>✎</span>Edit Project</button>
          <button onClick={()=>{choose(s.project.code);go('/settings')}}><span aria-hidden>♧</span>Manage Users</button>
          <button onClick={()=>{choose(s.project.code);go('/settings')}}><span aria-hidden>⚙</span>Settings</button>
        </div>
      </details>}
    </li>)}</ul>
    {!rows.length && <p className="project-empty">No projects match your search.</p>}
    {<nav className="project-pager" aria-label="Project pages"><span>Showing {rows.length ? (Math.min(page,pageCount)-1)*pageSize+1 : 0}–{Math.min(page,pageCount)*pageSize} of {rows.length} projects</span><div><button disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Previous</button><b>Page {Math.min(page,pageCount)} of {pageCount}</b><button disabled={page>=pageCount} onClick={()=>setPage(p=>Math.min(pageCount,p+1))}>Next</button></div></nav>}
    </section><dialog ref={dialog} className="project-dialog" onClose={()=>setEditing(null)}>
      <header><h2>Edit project information</h2><button className="link" onClick={()=>dialog.current?.close()}>Close</button></header>
      <div className="dlg project-form">
        {([['Project name','name'],['Service','service'],['Location','place'],['Client','client'],['Owner','owner']] as const).map(([label,key])=><label key={key}><span>{label}</span><input value={String(draft[key]??'')} onChange={e=>setDraft(v=>({...v,[key]:e.target.value}))}/></label>)}
      </div>
      <footer><button onClick={()=>dialog.current?.close()}>Cancel</button><button className="main" onClick={save} disabled={!draft.name?.trim()}>Save changes</button></footer>
    </dialog>
  </>
}
