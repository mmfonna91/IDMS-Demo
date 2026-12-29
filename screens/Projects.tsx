'use client'
import { docState, isLate, type State } from '@/lib/model.ts'
import { useNav, useProjects } from '@/lib/store.tsx'

const count = ({ docs }: State) => [
  ['Documents', docs.length],
  ['Open vendor', docs.filter(d => docState(d) === 'Open vendor').length],
  ['Overdue', docs.filter(isLate).length],
] as const

export function Projects() {
  const { data, choose } = useProjects(), { path, go } = useNav()
  // Someone who opened a screen's own address continues there; everyone else starts at My task.
  const next = ['/documents', '/transmittals/new'].includes(path) ? path : '/home'
  return <>
    <div className="head"><h1>Choose a project</h1></div>
    <ul className="projects">{Object.values(data.projects).map(s => <li key={s.project.code}>
      <button onClick={() => { choose(s.project.code); go(next) }}>
        <span className="who"><b>{s.project.name}</b><span>Project no. {s.project.code}</span><span>{s.project.employer}</span>{data.current === s.project.code && <span className="tag">Current project</span>}</span>
        {count(s).map(([l, n]) => <span key={l} className={l === 'Overdue' && n ? 'num over' : 'num'}><strong>{n}</strong> {l}</span>)}
      </button></li>)}</ul>
  </>
}
