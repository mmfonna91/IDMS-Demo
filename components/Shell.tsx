'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { ME, PROJECT } from '@/lib/model.ts'
import { Logo } from './bits.tsx'
import { A, useNav } from '@/lib/store.tsx'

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
  const { path } = useNav()
  if (path === '/') return <>{children}</>
  return <>
    <header className="top">
      <A to="/home" className="brand" aria-label="IDMS home"><Logo /></A>
      <nav aria-label="Main">
        <A to="/home">Home</A>
        <A to="/documents">Document status</A>
      </nav>
      <Menu label="Account"><p>{ME}</p><A to="/pending/password">Change password</A><A to="/">Log out</A></Menu>
    </header>
    <p className="project"><b>{PROJECT.name}</b><span>Project no. {PROJECT.code}</span><span>Employer: {PROJECT.employer}</span><span>All data shown is sample data</span></p>
    <main>{children}</main>
  </>
}
