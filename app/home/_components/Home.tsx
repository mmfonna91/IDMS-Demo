'use client'
import { docState, fmt, isLate, reminders, target, today, daysBetween, VIEW, type DocState } from '@/lib/model.ts'
import { useNav, useStore, useUser } from '@/lib/store.tsx'

const CATEGORIES = [
  { label: 'Not Submitted', color: '#aeb4ba', state: 'Not submitted' as DocState },
  { label: 'Submitted', color: '#1682df', state: 'Open consultant' as DocState },
  { label: 'Under Review', color: '#f2bd00', state: 'Open client' as DocState },
  { label: 'Approved', color: '#2eae4b', state: 'Ready for final' as DocState },
  { label: 'Rejected / Revise', color: '#ed2929', state: 'Open consultant' as DocState },
]
const shortDate = (s: string) => s ? fmt(s) : '—'
const percent = (n: number, total: number) => total ? (n / total * 100).toFixed(1) + '%' : '0.0%'
export function Home() {
  const { docs, trns, project, set } = useStore(), { go } = useNav(), user = useUser()
  const states = docs.map(d => ({ doc: d, state: docState(d, project.codes) }))
  const count = (s: DocState) => states.filter(x => x.state === s).length
  const notSubmitted = count('Not submitted'), underReview = count('Open client'), approved = count('Ready for final')
  const rejected = docs.filter(d => d.revs[0]?.code && /revise|resubmit|reject/i.test(project.codes.find(c => c.code === d.revs[0].code)?.label || '')).length
  const submitted = Math.max(0, count('Open consultant') - rejected)
  const total = docs.length
  const pie = [
    { label: 'Not Submitted', value: notSubmitted, color: '#aeb4ba', state: 'Not submitted' as DocState },
    { label: 'Submitted', value: submitted, color: '#1682df', state: 'Open consultant' as DocState },
    { label: 'Under Review', value: underReview, color: '#f2bd00', state: 'Open client' as DocState },
    { label: 'Approved', value: approved, color: '#2eae4b', state: 'Ready for final' as DocState },
    { label: 'Rejected / Revise', value: rejected, color: '#ed2929', state: 'Open consultant' as DocState },
  ]
  const sum = pie.reduce((a, b) => a + b.value, 0) || 1
  let offset = 0
  const arcs = pie.map(p => { const length = p.value / sum * 100; const item = { ...p, length, offset }; offset += length; return item })
  const current = today(), monthStart = current.slice(0, 8) + '01'
  const planned = docs.filter(d => target(d, project) >= monthStart && target(d, project) <= current.slice(0, 7) + '-31').length
  const actual = trns.filter(t => t.dir === 'Consultant to client' && t.status !== 'Draft' && t.sent >= monthStart && t.sent <= current).reduce((n, t) => n + t.items.length, 0)
  const upcoming = docs.filter(d => { const t = target(d, project); return t && daysBetween(current, t) >= 0 && daysBetween(current, t) <= 7 }).length
  const overdue = docs.filter(d => isLate(d, project)).length
  const todo = reminders({ docs, project }, user).slice(0, 5)
  const recent = [...trns].filter(t => t.status !== 'Draft').sort((a, b) => b.sent.localeCompare(a.sent)).slice(0, 5)
  const cards = [
    ['Total Deliverables', total, '', 'all'],
    ['Not Submitted', notSubmitted, percent(notSubmitted, total), 'Not submitted'],
    ['Submitted', submitted, percent(submitted, total), 'Open consultant'],
    ['Under Review', underReview, percent(underReview, total), 'Open client'],
    ['Approved', approved, percent(approved, total), 'Ready for final'],
    ['Rejected / Revise', rejected, percent(rejected, total), 'Open consultant'],
  ] as const
  const openState = (s: DocState) => { set(x => ({ ...x, view: { ...VIEW, state: s } })); go('/documents') }
  return <>
    <div className="dc-dashboard-sticky">
      <div className="head dc-dashboard-head"><div><h1>Dashboard</h1><p>Document Control Monitoring</p></div><div className="dc-updated">Last updated: {fmt(current)} <button aria-label="Refresh dashboard" onClick={() => window.location.reload()}>↻</button></div></div>
      <section className="dc-kpis">{cards.map(([label, value, rate, filter], i) => <button key={label} className={`dc-kpi dc-kpi-${i}`} onClick={() => filter === 'all' ? go('/documents') : openState(filter as DocState)}><span>{label}</span><strong>{value.toLocaleString()}</strong>{rate && <small>{rate}</small>}</button>)}</section>
    </div>
    <div className="dc-dashboard-grid">
      <section className="dc-panel dc-status-panel">
        <h2>Document Status Overview</h2>
        <div className="dc-status-content">
          <button className="dc-donut" onClick={() => go('/documents')} aria-label={`All ${total} deliverables`}>
            <svg viewBox="0 0 160 160" role="img" aria-label="Deliverables by status">
              <circle cx="80" cy="80" r="58" fill="none" stroke="#edf0f3" strokeWidth="24"/>
              {arcs.map(a => <circle key={a.label} cx="80" cy="80" r="58" fill="none" stroke={a.color} strokeWidth="24" strokeDasharray={`${a.length * 3.644} 364.4`} strokeDashoffset={-a.offset * 3.644} transform="rotate(-90 80 80)"/> )}
            </svg><span><b>{total.toLocaleString()}</b><small>Deliverables</small></span>
          </button>
          <table className="dc-status-table"><thead><tr><th>Status</th><th>Qty</th><th>%</th></tr></thead><tbody>{pie.map(p => <tr key={p.label} onClick={() => openState(p.state)}><td><i style={{background:p.color}}/>{p.label}</td><td>{p.value.toLocaleString()}</td><td>{percent(p.value,total)}</td></tr>)}</tbody></table>
        </div>
      </section>
      <section className="dc-panel dc-submission-panel">
        <h2>Submission Monitoring</h2>
        <div className="dc-monitor-list">
          <button onClick={() => go('/documents')}><span>Planned Submission (This Period)</span><b>{planned}</b></button>
          <button onClick={() => go('/transmittals/out')}><span>Actual Submission</span><b>{actual}</b></button>
          <button onClick={() => openState('Not submitted')}><span>Upcoming Submission (≤ 7 days)</span><b className="dc-badge yellow">{upcoming}</b></button>
          <button onClick={() => openState('Not submitted')}><span>Overdue Submission</span><b className="dc-badge red">{overdue}</b></button>
        </div>
      </section>
      <section className="dc-panel dc-pending-panel">
        <div className="dc-panel-head"><h2>Pending Actions ({reminders({ docs, project }, user).length})</h2><button className="link" onClick={() => go('/reminders')}>View All</button></div>
        <div className="dc-table-wrap"><table className="dc-data-table"><thead><tr><th>No.</th><th>Document No.</th><th>Document Title</th><th>Action</th><th>Due Date</th><th>Days</th></tr></thead><tbody>{todo.map((d,i) => { const due=target(d,project), late=isLate(d,project), action=docState(d,project.codes)==='Not submitted'?'Submit':docState(d,project.codes)==='Open consultant'?'Resubmission':'Review'; const n=due?daysBetween(current,due):0; return <tr key={d.no} onClick={() => { set(x => ({ ...x, view: { ...VIEW, q: d.no } })); go('/documents') }}><td>{i+1}</td><td>{d.no}</td><td>{d.title}</td><td><span className={`dc-pill ${action.toLowerCase()}`}>{action}</span></td><td>{shortDate(due)}</td><td><span className={`dc-pill ${late?'red':'blue'}`}>{late?Math.abs(n):Math.max(0,n)}</span></td></tr> })}{!todo.length&&<tr><td colSpan={6} className="dc-empty">No pending actions</td></tr>}</tbody></table></div>
      </section>
      <section className="dc-panel dc-transmittal-panel">
        <div className="dc-panel-head"><h2>Recent Transmittals</h2><button className="link" onClick={() => go('/transmittals/in')}>View All</button></div>
        <div className="dc-table-wrap"><table className="dc-data-table"><thead><tr><th>Transmittal No.</th><th>Date</th><th>Type</th><th>Subject</th><th>Status</th></tr></thead><tbody>{recent.map(t => <tr key={t.id} onClick={() => go(`/transmittals/${t.id}`)}><td>{t.no}</td><td>{shortDate(t.sent)}</td><td><span className={`dc-pill ${t.dir==='Consultant to client'?'blue':'green'}`}>{t.dir==='Consultant to client'?'Out':'In'}</span></td><td>{t.subject}</td><td><span className={`dc-pill ${t.status==='Sent'?'green':'blue'}`}>{t.status==='Sent'?'Sent':'Received'}</span></td></tr>)}{!recent.length&&<tr><td colSpan={5} className="dc-empty">No transmittals yet</td></tr>}</tbody></table></div>
      </section>
    </div>
  </>
}
