'use client'
import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'
import type { TableView } from '@/components/DataTable.tsx'
import { PROJECTS, USERS, VIEW, type Doc, type State, type User } from './model.ts'
import { sampleState } from './sample.ts'

/** `user` is empty until someone logs in, and `current` until they have chosen a project. */
export interface Data {
  current: string; user?: string; projects: Record<string, State>
  /** How the reminder list is shown, kept while the person opens documents from it. */
  list?: ReminderList
  /** The document that the document screen opens first. */
  open?: string
}
export interface ReminderList { project: string; late: boolean; table: TableView }
export const REMINDER_LIST: ReminderList = { project: '', late: false, table: { f: {}, sort: { key: 'due' }, group: 'project', hidden: ['project'], size: 20 } }
interface All { data: Data; choose: (code: string) => void; be: (user: string) => void; put: (p: Partial<Data>) => void; set: (f: (s: State) => State) => void }
const Ctx = createContext<All | null>(null)
export const useProjects = () => useContext(Ctx)!
/** The chosen project's data. The shell shows the project list first, so screens always have one. */
export const useStore = () => { const { data, set } = useProjects(); return { ...data.projects[data.current], set } }

/** Screens show only after a login, so the fallback is never seen. */
export const useUser = (): User => { const { data } = useProjects(); return USERS.find(u => u.id === data.user) || USERS[0] }

/** Demo session persistence. Production authentication must use a server-side session. */
const STORAGE_KEY = 'idms-demo-state-v1'
const SESSION_KEY = 'idms-demo-last-activity-v1'
const SESSION_TIMEOUT = 3 * 60 * 1000

export function StoreProvider({ children, initial, onChange }: { children: ReactNode; initial?: Data; onChange?: (d: Data) => void }) {
  const [data, setData] = useState<Data | null>(initial ?? null)
  const [ready, setReady] = useState(Boolean(initial))

  useEffect(() => {
    if (initial) {
      const lastActivity = Number(localStorage.getItem(SESSION_KEY) || 0)
      if (initial.user && (!lastActivity || Date.now() - lastActivity >= SESSION_TIMEOUT)) {
        localStorage.removeItem(SESSION_KEY)
        setData({ ...initial, user: undefined, current: '', list: undefined, open: undefined })
      } else {
        setData(initial)
      }
      setReady(true)
      return
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      const lastActivity = Number(localStorage.getItem(SESSION_KEY) || 0)
      if (saved) {
        const parsed = JSON.parse(saved) as Data
        const validUser = USERS.some(u => u.id === parsed.user)
        const sessionValid = validUser && lastActivity > 0 && Date.now() - lastActivity < SESSION_TIMEOUT
        const projects = Object.fromEntries(PROJECTS.map(p => {
          const defaults = sampleState(p), savedProject = parsed.projects?.[p.code]
          // Documents added to the built-in list since the last visit join the saved ones.
          const known = new Set(savedProject?.docs?.map(d => d.no)), fresh = new Map(defaults.docs.map(d => [d.no, d]))
          // Untouched documents saved before the samples had dates and people take them now.
          const fill = (d: Doc) => { const x = fresh.get(d.no); if (!x) return d; return { ...d, ...(x.purpose ? { purpose: x.purpose } : {}), ...(!d.pic && !d.plan && !d.revs.length ? { pic: x.pic, plan: x.plan } : {}) } }
          const docs = savedProject && [...(savedProject.docs || []).map(fill), ...defaults.docs.filter(d => !known.has(d.no))]
          // PIC and reviewer were free text before the project had a user list.
          const who = (v: string) => (savedProject?.project?.users ?? defaults.project.users).find(u => [u.id, u.email, u.name].some(x => x.toLowerCase() === v.trim().toLowerCase()))?.id || ''
          return [p.code, savedProject ? { ...defaults, ...savedProject, view: { ...defaults.view, ...savedProject.view, hidden: VIEW.hidden }, docs, project: { ...defaults.project, ...savedProject.project, users: (savedProject.project?.users ?? defaults.project.users).map(u => u.id === 'docon' ? { ...u, role: 'Internal' as const } : u.id === 'administrator' ? { ...u, role: 'Admin' as const } : u), disciplines: (savedProject.project?.disciplines ?? defaults.project.disciplines).map(d => ({ ...d, pic: who(d.pic), reviewer: who(d.reviewer) })), documentTypes: savedProject.project?.documentTypes ?? defaults.project.documentTypes, numbering: { ...defaults.project.numbering, ...savedProject.project?.numbering }, revisionSequences: { ...defaults.project.revisionSequences, ...savedProject.project?.revisionSequences } } } : defaults]
        }))
        setData({
          current: sessionValid && PROJECTS.some(p => p.code === parsed.current) ? parsed.current : '',
          user: sessionValid ? parsed.user : undefined,
          projects,
          list: sessionValid ? parsed.list : undefined,
          open: sessionValid ? parsed.open : undefined,
        })
        if (!sessionValid) localStorage.removeItem(SESSION_KEY)
      } else {
        setData({ current: '', projects: Object.fromEntries(PROJECTS.map(p => [p.code, sampleState(p)])) })
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem(SESSION_KEY)
      setData({ current: '', projects: Object.fromEntries(PROJECTS.map(p => [p.code, sampleState(p)])) })
    }
    setReady(true)
  }, [initial])

  useEffect(() => {
    if (ready && data) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      onChange?.(data)
    }
  }, [data, onChange, ready])

  useEffect(() => {
    if (!ready || !data?.user) return
    const markActivity = () => localStorage.setItem(SESSION_KEY, String(Date.now()))
    markActivity()
    const events = ['pointerdown', 'keydown', 'touchstart', 'mousemove']
    events.forEach(event => window.addEventListener(event, markActivity, { passive: true }))
    return () => events.forEach(event => window.removeEventListener(event, markActivity))
  }, [data?.user, ready])

  if (!ready || !data) return null
  return <Ctx.Provider value={{
    data,
    choose: current => setData(d => ({ ...d!, current })),
    be: user => {
      if (user) localStorage.setItem(SESSION_KEY, String(Date.now()))
      else localStorage.removeItem(SESSION_KEY)
      setData(d => ({ ...d!, user: user || undefined, list: undefined, open: undefined, ...(user ? {} : { current: '' }) }))
    },
    put: p => setData(d => ({ ...d!, ...p })),
    set: f => setData(d => ({ ...d!, projects: { ...d!.projects, [d!.current]: f(d!.projects[d!.current]) } })),
  }}>{children}</Ctx.Provider>
}

/** Screens navigate through this, so they run both under Next.js and in the single-page preview. */
export interface Nav { path: string; go: (to: string) => void; href: (to: string) => string; asset: (file: string) => string; canDownload: boolean }
export const NavCtx = createContext<Nav | null>(null)
export const useNav = () => useContext(NavCtx)!
export function A({ to, ...p }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const nav = useNav()
  return <a {...p} href={nav.href(to)} aria-current={nav.path === to ? 'page' : undefined}
    onClick={e => { p.onClick?.(e); if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); nav.go(to) }} />
}
