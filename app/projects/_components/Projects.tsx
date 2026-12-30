'use client'
import { docState, isLate, type State } from '@/lib/model.ts'
import { useNav, useProjects } from '@/lib/store.tsx'

const count = ({ docs, project, project: { codes } }: State) => [
  ['Documents', docs.length],
  ['Open consultant', docs.filter(d => docState(d, codes) === 'Open consultant').length],
  ['Overdue', docs.filter(d => isLate(d, project)).length],
] as const

export function Projects() {
  const { data, choose } = useProjects(), { path, go } = useNav()
  // Someone who opened a screen's own address continues there; everyone else starts at the dashboard.
  const next = ['/documents', '/settings', '/transmittals/new', '/transmittals/in', '/transmittals/out', '/transmittals/drafts'].includes(path) ? path : '/home'
  return <>
    <div className="head"><h1>Choose a project</h1><span className="hint">Documents, dates and statuses are invented samples, except the GEPP Minahasa document titles</span></div>
    <ul className="projects">{Object.values(data.projects).map(s => <li key={s.project.code}>
      <button onClick={() => { choose(s.project.code); go(next) }}>
        <span className="who"><b>{s.project.name}</b><span>{s.project.service}, {s.project.place}</span>{s.project.code === '2625' && <span>Project no. {s.project.code}</span>}<span>Client: {s.project.client}</span>{data.current === s.project.code && <span className="tag">Current project</span>}</span>
        {count(s).map(([l, n]) => <span key={l} className={l === 'Overdue' && n ? 'num over' : 'num'}><strong>{n}</strong> {l}</span>)}
      </button></li>)}</ul>
  </>
}
