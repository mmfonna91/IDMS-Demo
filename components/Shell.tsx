'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ME, type State } from '@/lib/model.ts'
import { Logo, Menu } from './bits.tsx'
import { A, useNav, useProjects } from '@/lib/store.tsx'
import { Projects } from '@/screens/Projects.tsx'

export const PENDING: Record<string, string> = { password: 'Change password' }

const ICONS: Record<string, string> = {
  dashboard: 'M4 20V11M10 20V4M16 20v-6M3 20h18', documents: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  inbox: 'M4 13l2-8h12l2 8v6H4zM4 13h5l1 2h4l1-2h5', sent: 'M4 12L20 4l-5 16-3-7zM12 13l8-9', drafts: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
}
const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={ICONS[n]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>

function Side({ trns, onPick }: State & { onPick: () => void }) {
  const n = (f: (t: State['trns'][number]) => boolean) => trns.filter(f).length
  const link = (to: string, icon: string, label: string, count?: number) => <A to={to}><Icon n={icon} />{label}{count ? <span>{count}</span> : null}</A>
  return <nav aria-label="Main" onClick={onPick}>
    {link('/home', 'dashboard', 'Dashboard')}
    <h3>Documents</h3>
    {link('/documents', 'documents', 'Document status')}
    <h3>Transmittals</h3>
    {link('/transmittals/inbox', 'inbox', 'Inbox', n(t => t.status === 'FYI'))}
    {link('/transmittals/sent', 'sent', 'Sent', n(t => t.status === 'Sent'))}
    {link('/transmittals/drafts', 'drafts', 'Drafts', n(t => t.status === 'Draft'))}
    <h3>Project</h3>
    {link('/settings', 'settings', 'Review codes')}
    <p>All data shown is sample data</p>
  </nav>
}

export function Shell({ children }: { children: ReactNode }) {
  const { path } = useNav(), { data, choose } = useProjects()
  // Until someone presses the menu button, the screen width decides: open on a desktop, closed on a phone.
  const [open, setOpen] = useState<boolean | null>(null)
  const narrow = () => { if (matchMedia('(max-width:900px)').matches) setOpen(null) }
  useEffect(narrow, [path])
  // Only the page content scrolls, so a new page starts at its own top and takes the arrow and page keys.
  const main = useRef<HTMLElement>(null)
  useEffect(() => { main.current?.scrollTo(0, 0); main.current?.focus({ preventScroll: true }) }, [path, data.current])
  if (path === '/') return <>{children}</>
  const state = data.projects[data.current]
  // Any address opened before a project is chosen leads to the project list first.
  const choosing = !state || path === '/projects'
  return <div className="app">
    <header className="top">
      {!choosing && <button className="burger" aria-label="Show or hide the menu" onClick={() => setOpen(o => !(o ?? !matchMedia('(max-width:900px)').matches))}><i /><i /><i /></button>}
      <A to={state ? '/home' : '/projects'} className="brand" aria-label="IDMS home"><Logo /></A>
      {choosing ? <span className="where" /> : <div className="where"><b>{state.project.name}</b><span>Project no. {state.project.code}, client: {state.project.client}. <A to="/projects">Change project</A></span></div>}
      <Menu label="Account"><p>{ME}</p>{!choosing && <A to="/pending/password">Change password</A>}<A to="/" onClick={() => choose('')}>Log out</A></Menu>
    </header>
    <div className={`frame${open === null ? '' : open ? ' open' : ' shut'}${choosing ? ' alone' : ''}`}>
      {!choosing && <Side {...state} onPick={narrow} />}
      <main key={data.current} ref={main} tabIndex={-1}>{choosing ? <Projects /> : children}</main>
    </div>
  </div>
}
