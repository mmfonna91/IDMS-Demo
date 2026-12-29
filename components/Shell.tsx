'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { ME } from '@/lib/model.ts'
import { Logo } from './bits.tsx'
import { A, useNav, useProjects } from '@/lib/store.tsx'
import { Projects } from '@/screens/Projects.tsx'

export const PENDING: Record<string, string> = { dashboard: 'Dashboard', password: 'Change password' }

function Menu({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: Event) => { const d = ref.current; if (d?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !d.contains(e.target as Node))) d.open = false }
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [])
  return <details className="menu" ref={ref}><summary>{label}</summary><div onClick={() => { ref.current!.open = false }}>{children}</div></details>
}

export function Shell({ children }: { children: ReactNode }) {
  const { path } = useNav(), { data, choose } = useProjects()
  if (path === '/') return <>{children}</>
  const project = data.projects[data.current]?.project
  // Any address opened before a project is chosen leads to the project list first.
  const choosing = !project || path === '/projects'
  return <>
    <header className="top">
      <A to={project ? '/home' : '/projects'} className="brand" aria-label="IDMS home"><Logo /></A>
      <nav aria-label="Main">{!choosing && <><A to="/home">Home</A><A to="/documents">Document status</A></>}</nav>
      <Menu label="Account"><p>{ME}</p>{!choosing && <A to="/pending/password">Change password</A>}<A to="/" onClick={() => choose('')}>Log out</A></Menu>
    </header>
    <p className="project">{choosing ? <span>All data shown is sample data</span> : <><b>{project.name}</b><span>Project no. {project.code}</span><span>Employer: {project.employer}</span><A to="/projects">Change project</A><span>All data shown is sample data</span></>}</p>
    <main key={data.current}>{choosing ? <Projects /> : children}</main>
  </>
}
