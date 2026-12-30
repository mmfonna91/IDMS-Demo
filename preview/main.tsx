import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from '@/components/Shell.tsx'
import { NavCtx, StoreProvider, type Data } from '@/lib/store.tsx'
import { USERS } from '@/lib/model.ts'
import { Documents } from '@/app/documents/_components/Documents.tsx'
import { Home } from '@/app/home/_components/Home.tsx'
import { Login } from '@/app/_components/Login.tsx'
import { Reminders } from '@/app/reminders/_components/Reminders.tsx'
import { Projects } from '@/app/projects/_components/Projects.tsx'
import { Pending } from '@/app/pending/_components/Pending.tsx'
import { Settings } from '@/app/settings/_components/Settings.tsx'
import { Transmittals, type Box } from '@/app/transmittals/_components/Transmittals.tsx'
import { NewTransmittal, TransmittalScreen } from '@/app/transmittals/_components/Transmittal.tsx'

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
const start = (d?: { state?: Data }) => { createRoot(document.getElementById('root')!).render(<App initial={d?.state?.projects && USERS.some(u => u.id === d.state!.user || !d.state!.user) && Object.values(d.state.projects).every(p => p.view && p.project.codes && p.project.users && p.project.service && p.docs.every(d => d.pic)) ? d.state : undefined} />) }
if (hot?.ready) hot.ready(start); else start(hot?.data)
