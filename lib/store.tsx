'use client'
import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'
import type { State } from './model.ts'
import { sampleState } from './sample.ts'

type Store = State & { set: (f: (s: State) => State) => void }
const Ctx = createContext<Store | null>(null)
export const useStore = () => useContext(Ctx)!

/** Holds the sample data in memory. The dates are relative to today, so it is built in the browser only. */
export function StoreProvider({ children, initial, onChange }: { children: ReactNode; initial?: State; onChange?: (s: State) => void }) {
  const [s, set] = useState<State | null>(initial ?? null)
  useEffect(() => { if (!s) set(sampleState()) }, [s])
  useEffect(() => { if (s) onChange?.(s) }, [s, onChange])
  if (!s) return null
  return <Ctx.Provider value={{ ...s, set: f => set(x => f(x!)) }}>{children}</Ctx.Provider>
}

/** Screens navigate through this, so they run both under Next.js and in the single-page preview. */
export interface Nav { path: string; go: (to: string) => void; href: (to: string) => string; asset: (file: string) => string }
export const NavCtx = createContext<Nav | null>(null)
export const useNav = () => useContext(NavCtx)!
export function A({ to, ...p }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const nav = useNav()
  return <a {...p} href={nav.href(to)} aria-current={nav.path === to ? 'page' : undefined}
    onClick={e => { p.onClick?.(e); if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); nav.go(to) }} />
}
