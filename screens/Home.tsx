'use client'
import { useState } from 'react'
import { CodeTag, Late } from '@/components/bits.tsx'
import { delay, DISCIPLINES, docState, fmt, isLate, VIEW, type DocState, type View } from '@/lib/model.ts'
import { A, useNav, useStore } from '@/lib/store.tsx'

const STATES: DocState[] = ['Ready for final', 'Open consultant', 'Open client', 'Not submitted']
export const slug = (s: string) => s.toLowerCase().replace(/ /g, '-')

export function Home() {
  const { docs, trns, project, set } = useStore(), { go } = useNav(), { codes } = project
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const show = (v: Partial<View>) => { set(s => ({ ...s, view: { ...VIEW, ...v } })); go('/documents') }
  const rows = Object.keys(DISCIPLINES).map(d => { const list = docs.filter(x => x.discipline === d); return { d, total: list.length, n: STATES.map(s => list.filter(x => docState(x, codes) === s).length) } }).filter(r => r.total)
  const most = Math.max(...rows.map(r => r.total)), done = docs.filter(d => docState(d, codes) === 'Ready for final').length
  const todo = docs.filter(d => docState(d, codes) === 'Open consultant').sort((a, b) => (a.revs[0].nextDue || '9') < (b.revs[0].nextDue || '9') ? -1 : 1)
  const inbox = trns.filter(t => t.status === 'FYI').sort((a, b) => a.sent < b.sent ? 1 : -1)
  return <>
    <div className="head"><h1>Dashboard</h1><A to="/transmittals/new" className="main">New transmittal</A></div>
    <div className="states" role="group" aria-label="Documents by position">{STATES.map(s => {
      const list = docs.filter(d => docState(d, codes) === s), late = list.filter(d => isLate(d, codes)).length
      return <button key={s} onClick={() => show({ state: s })}><strong>{list.length}</strong><span><i className={`key ${slug(s)}`} />{s}</span>{late > 0 && <small>{late} overdue</small>}</button>
    })}</div>
    <section className="chart" onMouseLeave={() => setTip(null)}>
      <h2>Document progress by discipline</h2>
      <p>{done} of {docs.length} documents are ready for final. Choose a bar to see its documents.</p>
      <div className="bars">{rows.map(r => <div key={r.d}><span>{r.d}</span><div>{r.n.map((n, i) => n > 0 && <button key={i} className={slug(STATES[i])} style={{ width: `${n / most * 100}%` }}
        aria-label={`${r.d}, ${STATES[i]}: ${n} of ${r.total}`} onClick={() => show({ state: STATES[i], f: { disc: r.d } })}
        onMouseMove={e => setTip({ x: e.clientX, y: e.clientY, text: `${STATES[i]}: ${n} of ${r.total}` })} onMouseLeave={() => setTip(null)} />)}<b>{r.total}</b></div></div>)}</div>
      {tip && <div className="tip" style={{ left: Math.min(tip.x + 14, innerWidth - 230), top: tip.y + 16 }}>{tip.text}</div>}
    </section>
    <div className="two">
      <section><div className="head"><h2>To resubmit</h2><button className="link" onClick={() => show({ state: 'Open consultant', sort: { key: 'next' } })}>Show all {todo.length}</button></div>
        <ul className="list">{todo.slice(0, 6).map(d => <li key={d.no}><button onClick={() => show({ q: d.no })}><b>{d.no}</b><span>{d.title}</span></button><CodeTag v={d.revs[0].code} /><span className="when">{fmt(d.revs[0].nextDue)}<Late v={delay(d.revs[0].nextDue)} /></span></li>)}{!todo.length && <li>Nothing is waiting for you.</li>}</ul></section>
      <section><div className="head"><h2>Latest returns</h2><A to="/transmittals/inbox">Show all {inbox.length}</A></div>
        <ul className="list">{inbox.slice(0, 6).map(t => <li key={t.id}><button onClick={() => go(`/transmittals/${t.id}`)}><b>{t.no}</b><span>{t.discipline}, {t.items.length} {t.items.length === 1 ? 'document' : 'documents'}</span></button><span className="when">{fmt(t.sent)}</span></li>)}{!inbox.length && <li>No returns yet.</li>}</ul></section>
    </div>
  </>
}
