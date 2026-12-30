'use client'
import { useMemo, useState } from 'react'
import { DataTable, type Col } from '@/components/DataTable.tsx'
import { disciplineNames, fmt, type Transmittal } from '@/lib/model.ts'
import { A, useNav, useStore } from '@/lib/store.tsx'

const cols = (box: Box, disciplines: string[]): Col<Transmittal>[] => [
  { key: 'no', label: 'Transmittal no.', width: 300, get: t => t.no || 'Not numbered yet', cell: t => <A to={`/transmittals/${t.id}`} onClick={e => e.stopPropagation()}><b className="docno">{t.no || 'Not numbered yet'}</b></A> },
  { key: 'subject', label: 'Subject', width: 260, get: t => t.subject },
  { key: 'disc', label: 'Discipline', width: 150, get: t => t.discipline, options: disciplines },
  { key: 'n', label: 'Documents', width: 104, get: t => String(t.items.length), sort: t => t.items.length },
  ...(box === 'drafts' ? [] : [{ key: 'sent', label: 'Send date', width: 118, get: (t: Transmittal) => fmt(t.sent), sort: (t: Transmittal) => t.sent }]),
  { key: 'due', label: 'Due date', width: 118, get: t => fmt(t.due), sort: t => t.due },
  box === 'in' ? { key: 'from', label: 'Originator', width: 230, get: t => t.from } : { key: 'to', label: 'To', width: 230, get: t => t.to.join(', ') },
]
const BOX = { in: ['Transmittal in', 'FYI', 'No returns from the client yet.'], out: ['Transmittal out', 'Sent', 'No transmittals sent yet.'], drafts: ['Drafts', 'Draft', 'No drafts. Start one with New transmittal.'] } as const
export type Box = keyof typeof BOX

export function Transmittals({ box }: { box: Box }) {
  const { trns, project, set } = useStore(), { go } = useNav(), [sel, setSel] = useState<string[]>([]), [title, status, empty] = BOX[box]
  const rows = useMemo(() => trns.filter(t => t.status === status), [trns, status]), c = useMemo(() => cols(box, disciplineNames(project, trns)), [box, project, trns])
  return <>
    <div className="head"><h1>{title}</h1>
      {box === 'drafts' && <button disabled={!sel.length} onClick={() => { set(s => ({ ...s, trns: s.trns.filter(t => !sel.includes(t.id)) })); setSel([]) }}>Delete selected{sel.length ? ` (${sel.length})` : ''}</button>}
      <A to="/transmittals/new" className="main">New transmittal</A></div>
    <DataTable fill id="transmittals" cols={c} rows={rows} rowKey={t => t.id} start={{ key: box === 'drafts' ? 'due' : 'sent', desc: true }} onSelect={t => go(`/transmittals/${t.id}`)}
      checks={box === 'drafts' ? { allowed: () => true, value: sel, set: setSel } : undefined} empty={empty} />
  </>
}
