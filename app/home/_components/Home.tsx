'use client'
import { CodeTag, Late } from '@/components/bits.tsx'
import { disciplineNames, docState, dueText, fmt, isLate, nameOf, reminders, target, VIEW, type DocState, type View } from '@/lib/model.ts'
import { A, REMINDER_LIST, useNav, useProjects, useStore, useUser } from '@/lib/store.tsx'

const STATES: DocState[] = ['Not submitted', 'Open consultant', 'Open client', 'Ready for final']
const slug = (s: string) => s.toLowerCase().replace(/ /g, '-')

export function Home() {
  const { docs, trns, project, set } = useStore(), { go } = useNav(), user = useUser(), { docon } = user, { codes } = project
  const { put } = useProjects()
  const show = (v: Partial<View>) => { set(s => ({ ...s, view: { ...VIEW, ...v } })); go('/documents') }
  const counts = Object.fromEntries(STATES.map(s => [s, docs.filter(d => docState(d, codes) === s).length])) as Record<DocState, number>
  const overdue = docs.filter(d => isLate(d, project)).length
  const todo = reminders({ docs, project }, user)
  const incoming = trns.filter(t => t.status === 'FYI').sort((a, b) => a.sent < b.sent ? 1 : -1)
  const recent = [...trns].filter(t => t.status !== 'Draft').sort((a, b) => a.sent < b.sent ? 1 : -1).slice(0, 6)
  const rows = disciplineNames(project, docs).map(d => {
    const list = docs.filter(x => x.discipline === d)
    return { discipline: d, total: list.length, values: STATES.map(s => list.filter(x => docState(x, codes) === s).length) }
  }).filter(r => r.total)
  const max = Math.max(1, ...rows.map(r => r.total))
  const submitted = docs.length - counts['Not submitted']
  const cards = [
    { label: 'Total deliverables', value: docs.length, color: 'navy', action: () => show({}) },
    { label: 'Not submitted', value: counts['Not submitted'], color: 'grey', action: () => show({ state: 'Not submitted' }) },
    { label: 'Under review', value: counts['Open consultant'] + counts['Open client'], color: 'blue', action: () => show({ state: 'Open consultant' }) },
    { label: 'Ready for final', value: counts['Ready for final'], color: 'green', action: () => show({ state: 'Ready for final' }) },
    { label: 'Overdue', value: overdue, color: 'red', action: () => { set(s => ({ ...s, view: { ...VIEW, when: 'late' } })); go('/documents') } },
  ]
  return <>
    <div className="head dc-dashboard-head"><div><h1>Dashboard</h1><p>Document control monitoring</p></div>{docon && <A to="/transmittals/new" className="main">New transmittal</A>}</div>
    <section className="dc-kpis" aria-label="Document summary">
      {cards.map(card => <button className={`dc-kpi ${card.color}`} key={card.label} onClick={card.action}>
        <span>{card.label}</span><strong>{card.value.toLocaleString()}</strong><small>View deliverables</small>
      </button>)}
    </section>
    <div className="dc-dashboard-grid">
      <section className="dc-panel dc-status-panel">
        <div className="dc-panel-head"><div><h2>Deliverables by status</h2><p>{submitted} of {docs.length} deliverables submitted</p></div></div>
        <div className="dc-status-legend">{STATES.map(s => <button key={s} onClick={() => show({ state: s })}><i className={slug(s)} />{s}<b>{counts[s]}</b></button>)}</div>
        <div className="dc-discipline-chart">{rows.map(row => <div className="dc-discipline-row" key={row.discipline}>
          <span>{row.discipline}</span><div className="dc-stack" aria-label={`${row.discipline}: ${row.total} deliverables`}>
            {row.values.map((n, i) => n > 0 && <button key={STATES[i]} className={slug(STATES[i])} style={{ width: `${n / max * 100}%` }} title={`${STATES[i]}: ${n}`} onClick={() => show({ state: STATES[i], f: { disc: row.discipline } })} />)}
          </div><b>{row.total}</b>
        </div>)}</div>
      </section>
      <section className="dc-panel dc-pending-panel">
        <div className="dc-panel-head"><div><h2>{docon ? 'Pending actions' : 'My pending actions'}</h2><p>Deliverables requiring attention</p></div><button className="link" onClick={() => { put({ list: { ...REMINDER_LIST, project: project.code } }); go('/reminders') }}>View all ({todo.length})</button></div>
        <ul className="dc-activity-list">{todo.slice(0, 6).map(d => <li key={d.no}>
          <button onClick={() => show({ q: d.no })}><b>{d.no}</b><span>{d.title}</span></button>
          <span className="dc-date">{fmt(target(d, project))}<Late v={dueText(target(d, project), project)} /></span>
        </li>)}{!todo.length && <li className="dc-empty">No pending actions.</li>}</ul>
      </section>
      <section className="dc-panel dc-transmittal-panel">
        <div className="dc-panel-head"><div><h2>Recent transmittals</h2><p>Latest transmittal activity</p></div><A to="/transmittals/in">View all</A></div>
        <ul className="dc-activity-list">{recent.map(t => <li key={t.id}>
          <button onClick={() => go(`/transmittals/${t.id}`)}><b>{t.no || 'Draft'}</b><span>{t.discipline} · {t.items.length} {t.items.length === 1 ? 'document' : 'documents'}</span></button>
          <span className="dc-date">{fmt(t.sent)}<small>{t.status}</small></span>
        </li>)}{!recent.length && <li className="dc-empty">No transmittal activity yet.</li>}</ul>
      </section>
      <section className="dc-panel dc-return-panel">
        <div className="dc-panel-head"><div><h2>Latest returns</h2><p>Documents received from review</p></div><A to="/transmittals/in">View all ({incoming.length})</A></div>
        <ul className="dc-activity-list">{incoming.slice(0, 5).map(t => <li key={t.id}>
          <button onClick={() => go(`/transmittals/${t.id}`)}><b>{t.no}</b><span>{t.discipline} · {t.items.length} {t.items.length === 1 ? 'document' : 'documents'}</span></button>
          <span className="dc-date">{fmt(t.sent)}</span>
        </li>)}{!incoming.length && <li className="dc-empty">No returns yet.</li>}</ul>
      </section>
    </div>
  </>
}
