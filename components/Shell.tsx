'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reminders, type State } from '@/lib/model.ts'
import { Logo, Menu } from './bits.tsx'
import { A, useNav, useProjects, useUser } from '@/lib/store.tsx'
import { Login } from '@/app/_components/Login.tsx'
import { Projects } from '@/app/projects/_components/Projects.tsx'

export const PENDING: Record<string, string> = { password: 'Change password' }

/** Solid, square-cornered shapes in one colour. */
const ICONS: Record<string, string> = {
  dashboard: 'M3 20h18v2H3zM4 11h4v7H4zM10 3h4v15h-4zM16 7h4v11h-4z',
  documents: 'M4 2h10v6h6v14H4zM15.5 2L20 6.5h-4.5zM7 11.5v1.800h10v-1.800zM7 15.5v1.800h10v-1.800z',
  transmittals: 'M14 2l7 5.5-7 5.5V9.200H3V5.800h11zM10 11.5V15h11v3.400H10V22l-7-5.250z',
  settings: 'M10.3 5.0L10.3 2.1L13.7 2.1L13.7 5.0L15.7 5.8L17.8 3.8L20.2 6.2L18.2 8.3L19.0 10.3L21.9 10.3L21.9 13.7L19.0 13.7L18.2 15.7L20.2 17.8L17.8 20.2L15.7 18.2L13.7 19.0L13.7 21.9L10.3 21.9L10.3 19.0L8.3 18.2L6.2 20.2L3.8 17.8L5.8 15.7L5.0 13.7L2.1 13.7L2.1 10.3L5.0 10.3L5.8 8.3L3.8 6.2L6.2 3.8L8.3 5.8zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z',
  calendar: 'M6 2h3v2h6V2h3v2h3v18H3V4h3zM5 9.5V20h14V9.5zM7.5 12h3.5v3.5H7.5z',
  bell: 'M10.5 2h3v2.200A6 6 0 0 1 18 10v6l2.5 3h-17L6 16v-6a6 6 0 0 1 4.5-5.800zM9.5 20.300h5a2.5 2 0 0 1-5 0z',
  user: 'M12 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM3 21c0-4.5 3.5-7 9-7s9 2.5 9 7z',
}
const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={ICONS[n]} fill="currentColor" fillRule="evenodd" /></svg>

const Where = ({ project: p }: State) => <section className="where"><div className="where-label"><span aria-hidden>▰</span> PROJECT</div><b>{p.name}</b><span>Project no. {p.code}</span><span>Client: {p.client}</span><span>{p.code === '2625' ? 'Sample numbers and dates' : 'Sample documents and dates'}</span><A to="/projects">Change project</A></section>

function Side({ onPick, ...s }: State & { onPick: () => void }) {
  const [open, setOpen] = useState(false), { docon } = useUser(), due = useCount(), n = (f: (t: State['trns'][number]) => boolean) => s.trns.filter(f).length
  const sub = (to: string, label: string, count: number) => <A to={to}>{label}{count > 0 && <span>{count}</span>}</A>
  const link = (to: string, icon: string, label: string) => <A to={to}><Icon n={icon} />{label}</A>
  return <nav aria-label="Main" onClick={e => { if ((e.target as Element).closest('a')) onPick() }}>
    <Where {...s} />
    {link('/home', 'dashboard', 'Dashboard')}
    {link('/documents', 'documents', 'Deliverables')}
    {<button className="fold" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n="transmittals" />Transmittals</button>}
    {open && <div className="sub">
      {sub('/transmittals/in', 'Transmittal in', n(t => t.status === 'FYI'))}
      {sub('/transmittals/out', 'Transmittal out', n(t => t.status === 'Sent'))}
      {docon && sub('/transmittals/drafts', 'Drafts', n(t => t.status === 'Draft'))}
    </div>}
    {docon && link('/settings', 'settings', 'Settings')}
    <p>{s.project.code === '2625' ? 'Real document titles. Numbers, dates and responsible people are invented samples.' : 'Documents, dates and statuses are invented samples'}</p>
  </nav>
}

/** Reminders of the logged-in user in every project. */
const useCount = () => { const { data } = useProjects(), user = useUser(); return Object.values(data.projects).reduce((n, s) => n + reminders(s, user).length, 0) }
const Bell = () => { const { docon } = useUser(), n = useCount(); return <A to="/reminders" className="bell" title={`${docon ? 'All documents' : 'Your documents'} due soon or overdue, in all projects`}><Icon n="bell" /><span className="name">Reminders</span> <b>{n}</b></A> }

const DOCON_ONLY = { '/transmittals/drafts': 'Drafts', '/transmittals/new': 'New transmittal', '/settings': 'Project settings' }
const DoconOnly = ({ name }: { name: string }) => <><div className="head"><h1>{name}</h1></div><p>Only Document Control can open this page.</p><p><A to="/documents">Go to document status</A></p></>

export function Shell({ children }: { children: ReactNode }) {
  const { path } = useNav(), { data, choose, be } = useProjects(), user = useUser()
  // Until someone presses the menu button, the screen width decides: open on a desktop, closed on a phone.
  const [open, setOpen] = useState<boolean | null>(null)
  const narrow = () => { if (matchMedia('(max-width:900px)').matches) setOpen(null) }
  useEffect(narrow, [path])
  // Only the page content scrolls, so a new page starts at its own top and takes the arrow and page keys.
  const shut = !user.docon && Object.entries(DOCON_ONLY).find(([p]) => path.startsWith(p))?.[1]
  const main = useRef<HTMLElement>(null)
  useEffect(() => { main.current?.scrollTo(0, 0); main.current?.focus({ preventScroll: true }) }, [path, data.current])
  if (path === '/') return <>{children}</>
  if (!data.user) return <Login />
  const state = data.projects[data.current]
  // Any address opened before a project is chosen leads to the project list first, except reminders, which cover every project.
  const choosing = (!state && path !== '/reminders') || path === '/projects', page = path === '/reminders' && !state
  return <div className={`app${open === null ? '' : open ? ' open' : ' shut'}${choosing || page ? ' alone' : ''}`}>
    <header className="top">
      <div className="corner">
        {state && !choosing && <button className="burger" aria-label="Show or hide the menu" onClick={() => setOpen(o => !(o ?? !matchMedia('(max-width:900px)').matches))}><i /><i /><i /></button>}
        <A to={state ? '/home' : '/projects'} className="brand" aria-label="EDMS home"><Logo />{choosing && <span className="brand-product"><b>EDMS</b><small>Document Control</small></span>}</A>
      </div>
      {choosing || !state ? <span className="where" /> : <Where {...state} />}
      <Bell />
      <Menu stay label={<><i className="face"><Icon n="user" /></i><span className="name">{user.name}</span></>}><p>{user.email}</p>{!choosing && <A to="/pending/password">Change password</A>}<A to="/" onClick={() => { choose(''); be('') }}>Log out</A></Menu>
    </header>
    <div className="frame">
      {state && !choosing && <Side {...state} onPick={narrow} />}
      <main key={data.current} ref={main} tabIndex={-1}>{choosing ? <Projects /> : shut ? <DoconOnly name={shut} /> : children}</main>
    </div>
  </div>
}
