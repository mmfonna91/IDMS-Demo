import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from '@/components/Shell.tsx'
import { NavCtx, StoreProvider } from '@/lib/store.tsx'
import type { State } from '@/lib/model.ts'
import { Documents } from '@/screens/Documents.tsx'
import { Home } from '@/screens/Home.tsx'
import { Login } from '@/screens/Login.tsx'
import { Pending } from '@/screens/Pending.tsx'
import { NewTransmittal, TransmittalScreen } from '@/screens/Transmittal.tsx'

/** Routes on a plain hash: /transmittals/t1 is #transmittals-t1. */
const hash = (to: string) => '#' + (to === '/' ? 'login' : to.slice(1).replace('/', '-'))
const path = () => { const h = location.hash.slice(1); return !h || h === 'login' ? '/' : '/' + h.replace('-', '/') }
let latest: State | undefined
const keep = (s: State) => { latest = s }

function App({ initial }: { initial?: State }) {
  const [p, setP] = useState(path)
  useEffect(() => { const f = () => { setP(path()); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const [, a, b] = p.split('/')
  const screen = !a ? <Login /> : a === 'home' ? <Home /> : a === 'documents' ? <Documents /> : a === 'transmittals' ? (b === 'new' ? <NewTransmittal /> : <TransmittalScreen id={b} />) : <Pending name={b} />
  return <NavCtx.Provider value={{ path: p, go: to => { setP(to); scrollTo(0, 0); try { location.hash = hash(to) } catch { /* the frame keeps its address; the screen still changes */ } }, href: hash, asset: f => f }}><StoreProvider initial={initial} onChange={keep}><Shell>{screen}</Shell></StoreProvider></NavCtx.Provider>
}
const hot = (window as any).claude?.hot
hot?.snapshot?.(() => ({ state: latest }))
const start = (d?: { state?: State }) => { createRoot(document.getElementById('root')!).render(<App initial={d?.state} />) }
if (hot?.ready) hot.ready(start); else start(hot?.data)
