import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from '@/components/Shell.tsx'
import { NavCtx, StoreProvider, type Data } from '@/lib/store.tsx'
import { USERS } from '@/lib/model.ts'
import { Documents } from '@/screens/Documents.tsx'
import { Home } from '@/screens/Home.tsx'
import { Login } from '@/screens/Login.tsx'
import { Reminders } from '@/screens/Reminders.tsx'
import { Projects } from '@/screens/Projects.tsx'
import { Pending } from '@/screens/Pending.tsx'
import { Settings } from '@/screens/Settings.tsx'
import { Transmittals, type Box } from '@/screens/Transmittals.tsx'
import { NewTransmittal, TransmittalScreen } from '@/screens/Transmittal.tsx'

/** Routes on a plain hash: /transmittals/t1 is #transmittals-t1. */
const hash = (to: string) => '#' + (to === '/' ? 'login' : to.slice(1).replace('/', '-'))
const path = () => { const h = location.hash.slice(1); return !h || h === 'login' ? '/' : '/' + h.replace('-', '/') }
let latest: Data | undefined
const keep = (s: Data) => { latest = s }

function App({ initial }: { initial?: Data }) {
  const [p, setP] = useState(path)
  useEffect(() => { const f = () => { setP(path()); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const [, a, b] = p.split('/')
  const screen = !a ? <Login /> : a === 'projects' ? <Projects /> : a === 'home' ? <Home /> : a === 'documents' ? <Documents /> : a === 'reminders' ? <Reminders /> : a === 'transmittals' ? (b === 'new' ? <NewTransmittal /> : ['in', 'out', 'drafts'].includes(b) ? <Transmittals key={b} box={b as Box} /> : <TransmittalScreen id={b} />) : a === 'settings' ? <Settings /> : <Pending name={b} />
  return <NavCtx.Provider value={{ path: p, go: to => { setP(to); scrollTo(0, 0); try { location.hash = hash(to) } catch { /* the frame keeps its address; the screen still changes */ } }, href: hash, asset: f => f, canDownload: !(window as any).claude }}><StoreProvider initial={initial} onChange={keep}><Shell>{screen}</Shell></StoreProvider></NavCtx.Provider>
}
const hot = (window as any).claude?.hot
hot?.snapshot?.(() => ({ state: latest }))
const start = (d?: { state?: Data }) => { createRoot(document.getElementById('root')!).render(<App initial={d?.state?.projects && USERS.some(u => u.id === d.state!.user || !d.state!.user) && Object.values(d.state.projects).every(p => p.view && p.project.codes && p.project.service && p.docs.every(d => d.pic)) ? d.state : undefined} />) }
if (hot?.ready) hot.ready(start); else start(hot?.data)
