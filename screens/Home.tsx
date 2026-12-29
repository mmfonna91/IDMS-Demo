'use client'
import { useMemo, useState } from 'react'
import { DataTable, type Col } from '@/components/DataTable.tsx'
import { Tag } from '@/components/bits.tsx'
import { DISCIPLINES, fmt, type Transmittal } from '@/lib/model.ts'
import { A, useNav, useStore } from '@/lib/store.tsx'

const COLS: Col<Transmittal>[] = [
  { key: 'thread', label: 'Threads', width: 330, get: t => `${t.no} ${t.subject}`, cell: t => <span className="thread"><A to={`/transmittals/${t.id}`} onClick={e => e.stopPropagation()}>{t.no || 'Draft, not numbered yet'}</A><span>{t.subject}</span><small>{t.items.length} {t.items.length === 1 ? 'document' : 'documents'}</small></span> },
  { key: 'disc', label: 'Discipline', width: 130, get: t => t.discipline, options: Object.keys(DISCIPLINES) },
  { key: 'sent', label: 'Send date', width: 118, get: t => fmt(t.sent), sort: t => t.sent || '9999' },
  { key: 'due', label: 'Due date', width: 118, get: t => fmt(t.due), sort: t => t.due },
  { key: 'from', label: 'Originator', width: 220, get: t => t.from },
  { key: 'dir', label: 'Correspondence type', width: 180, get: t => t.dir, options: ['Vendor to contractor', 'Contractor to vendor'], wide: true },
  { key: 'status', label: 'Status', width: 96, get: t => t.status, cell: t => <Tag v={t.status} />, options: ['Draft', 'Sent', 'FYI'] },
]

export function Home() {
  const { trns, set } = useStore(), { go } = useNav()
  const [view, setView] = useState<'task' | 'all'>('task'), [sel, setSel] = useState<string[]>([])
  const rows = useMemo(() => view === 'all' ? trns : trns.filter(t => t.status !== 'Sent'), [trns, view])
  return <>
    <div className="head"><h1>{view === 'task' ? 'My task' : 'All transmittals'}</h1><A to="/transmittals/new" className="main">New transmittal</A></div>
    <div className="bar">
      <div className="seg" role="group" aria-label="View"><button aria-pressed={view === 'task'} onClick={() => { setView('task'); setSel([]) }}>My task</button><button aria-pressed={view === 'all'} onClick={() => { setView('all'); setSel([]) }}>All transmittals</button></div>
      <A to="/pending/dashboard">Dashboard</A>
      <button disabled={!sel.length} onClick={() => { set(s => ({ ...s, trns: s.trns.filter(t => !sel.includes(t.id)) })); setSel([]) }}>Delete draft{sel.length > 1 ? `s (${sel.length})` : ''}</button>
    </div>
    <DataTable key={view} id="transmittals" cols={COLS} rows={rows} rowKey={t => t.id} pageSize={12} start={{ key: 'sent', desc: true }} onSelect={t => go(`/transmittals/${t.id}`)}
      checks={{ allowed: t => t.status === 'Draft', value: sel, set: setSel }} empty="No transmittals yet." />
  </>
}
