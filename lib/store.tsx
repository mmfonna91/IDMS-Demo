'use client'
import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'
import type { TableView } from '@/components/DataTable.tsx'
import { PROJECTS, USERS, type State, type User } from './model.ts'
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

/** Holds the sample data in memory. The dates are relative to today, so it is built in the browser only. */
export function StoreProvider({ children, initial, onChange }: { children: ReactNode; initial?: Data; onChange?: (d: Data) => void }) {
  const [data, setData] = useState<Data | null>(initial ?? null)
  useEffect(() => { if (!data) setData({ current: '', projects: Object.fromEntries(PROJECTS.map(p => [p.code, sampleState(p)])) }) }, [data])
  useEffect(() => { if (data) onChange?.(data) }, [data, onChange])
  if (!data) return null
  return <Ctx.Provider value={{
    data,
    choose: current => setData(d => ({ ...d!, current })),
    be: user => setData(d => ({ ...d!, user, list: undefined, open: undefined })),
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
