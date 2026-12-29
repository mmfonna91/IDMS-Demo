'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reminders, VIEW, type State } from '@/lib/model.ts'
import { Logo, Menu, UserPick } from './bits.tsx'
import { A, useNav, useProjects, useUser } from '@/lib/store.tsx'
import { Projects } from '@/screens/Projects.tsx'

export const PENDING: Record<string, string> = { password: 'Change password' }

const ICONS: Record<string, string> = {
  dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', documents: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  transmittals: 'M3 6h18v13H3zM3 7l9 7 9-7', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
}
const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={ICONS[n]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>

const Where = ({ project: p }: State) => <div className="where"><b>{p.name}</b><span>Project no. {p.code}</span><span>Client: {p.client}</span><span>Sample documents and dates</span><A to="/projects">Change project</A></div>

function Side({ onPick, ...s }: State & { onPick: () => void }) {
  const [open, setOpen] = useState(true), { docon } = useUser(), n = (f: (t: State['trns'][number]) => boolean) => s.trns.filter(f).length
  const sub = (to: string, label: string, count: number) => <A to={to}>{label}{count > 0 && <span>{count}</span>}</A>
  const link = (to: string, icon: string, label: string) => <A to={to}><Icon n={icon} />{label}</A>
  return <nav aria-label="Main" onClick={e => { if ((e.target as Element).closest('a')) onPick() }}>
    <Where {...s} />
    {link('/home', 'dashboard', 'Dashboard')}
    {link('/documents', 'documents', 'Document status')}
    {docon && <button className="fold" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n="transmittals" />Transmittals</button>}
    {docon && open && <div className="sub">
      {sub('/transmittals/inbox', 'Inbox', n(t => t.status === 'FYI'))}
      {sub('/transmittals/sent', 'Sent', n(t => t.status === 'Sent'))}
      {sub('/transmittals/drafts', 'Drafts', n(t => t.status === 'Draft'))}
    </div>}
    {docon && link('/settings', 'settings', 'Project settings')}
    <p>Documents, dates and statuses are invented samples</p>
  </nav>
}

/** Opens the document table on what must be submitted now or soon. */
export function Bell() {
  const { data, set } = useProjects(), { go } = useNav(), s = data.projects[data.current], user = useUser(), n = reminders(s, user).length
  return <button className="bell" title={`${user.docon ? 'All documents' : 'Your documents'} due within ${s.project.remindDays} days or overdue`} onClick={() => { set(x => ({ ...x, view: { ...VIEW, when: 'due', sort: { key: 'next' } } })); go('/documents') }}><Icon n="bell" /><span className="name">Reminders</span> <b>{n}</b></button>
}

const DOCON_ONLY = { '/transmittals': 'Transmittals', '/settings': 'Project settings' }
const DoconOnly = ({ name }: { name: string }) => <><div className="head"><h1>{name}</h1></div><p>Only Document Control can open this page.</p><p><A to="/documents">Go to document status</A></p></>

export function Shell({ children }: { children: ReactNode }) {
  const { path } = useNav(), { data, choose } = useProjects(), user = useUser()
  // Until someone presses the menu button, the screen width decides: open on a desktop, closed on a phone.
  const [open, setOpen] = useState<boolean | null>(null)
  const narrow = () => { if (matchMedia('(max-width:900px)').matches) setOpen(null) }
  useEffect(narrow, [path])
  // Only the page content scrolls, so a new page starts at its own top and takes the arrow and page keys.
  const shut = !user.docon && Object.entries(DOCON_ONLY).find(([p]) => path.startsWith(p))?.[1]
  const main = useRef<HTMLElement>(null)
  useEffect(() => { main.current?.scrollTo(0, 0); main.current?.focus({ preventScroll: true }) }, [path, data.current])
  if (path === '/') return <>{children}</>
  const state = data.projects[data.current]
  // Any address opened before a project is chosen leads to the project list first.
  const choosing = !state || path === '/projects'
  return <div className={`app${open === null ? '' : open ? ' open' : ' shut'}${choosing ? ' alone' : ''}`}>
    <header className="top">
      <div className="corner">
        {!choosing && <button className="burger" aria-label="Show or hide the menu" onClick={() => setOpen(o => !(o ?? !matchMedia('(max-width:900px)').matches))}><i /><i /><i /></button>}
        <A to={state ? '/home' : '/projects'} className="brand" aria-label="IDMS home"><Logo /></A>
      </div>
      {choosing ? <span className="where" /> : <Where {...state} />}
      {!choosing && <Bell />}
      <Menu stay label={<><i className="face"><Icon n="user" /></i><span className="name">{user.name}</span></>}><p>{user.email}</p><label className="demo">User (demo only)<UserPick id="as" /></label>{!choosing && <A to="/pending/password">Change password</A>}<A to="/" onClick={() => choose('')}>Log out</A></Menu>
    </header>
    <div className="frame">
      {!choosing && <Side {...state} onPick={narrow} />}
      <main key={data.current} ref={main} tabIndex={-1}>{choosing ? <Projects /> : shut ? <DoconOnly name={shut} /> : children}</main>
    </div>
  </div>
}
