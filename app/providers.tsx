'use client'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { Shell } from '@/components/Shell.tsx'
import { NavCtx, StoreProvider } from '@/lib/store.tsx'
export function Providers({ children }: { children: ReactNode }) {
  const r = useRouter(), path = usePathname()
  return <NavCtx.Provider value={{ path, go: to => r.push(to), href: to => to, asset: f => `/${f}`, canDownload: true }}><StoreProvider><Shell>{children}</Shell></StoreProvider></NavCtx.Provider>
}
