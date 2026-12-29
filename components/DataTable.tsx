'use client'
import { useMemo, useState, type ReactNode } from 'react'

export interface Col<T> {
  key: string
  label: string
  /** Value used for sorting and filtering. */
  get: (r: T) => string
  cell?: (r: T) => ReactNode
  /** Value used for sorting when the shown text does not sort, as with dates. */
  sort?: (r: T) => string | number
  options?: string[]
  width?: number
  /** Left out of the phone layout. */
  wide?: boolean
}
interface Props<T> {
  id: string; cols: Col<T>[]; rows: T[]; rowKey: (r: T) => string; pageSize?: number; empty?: string; filters?: boolean
  selected?: string; onSelect?: (r: T) => void; checks?: { allowed: (r: T) => boolean; value: string[]; set: (v: string[]) => void }
  start?: { key: string; desc?: boolean }
}

export function DataTable<T>({ id, cols, rows, rowKey, pageSize = 20, empty = 'No data to display', filters = true, selected, onSelect, checks, start }: Props<T>) {
  const [f, setF] = useState<Record<string, string>>({})
  const [sort, setSort] = useState(start)
  const [page, setPage] = useState(0)
  const list = useMemo(() => {
    const on = cols.filter(c => f[c.key])
    const out = rows.filter(r => on.every(c => c.options ? c.get(r) === f[c.key] : c.get(r).toLowerCase().includes(f[c.key].toLowerCase())))
    const c = sort && cols.find(x => x.key === sort.key)
    if (!c) return out
    const v = c.sort || c.get
    return out.sort((a, b) => { const x = v(a), y = v(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1) })
  }, [rows, cols, f, sort])
  const pages = Math.max(1, Math.ceil(list.length / pageSize)), at = Math.min(page, pages - 1)
  const shown = list.slice(at * pageSize, (at + 1) * pageSize)
  const active = Object.values(f).some(Boolean)
  return <div className="grid">
    <div className="scroll" tabIndex={0} role="region" aria-label={`${id} table`}>
      <table>
        <thead>
          <tr>{checks && <th className="chk"><span className="sr">Select</span></th>}{cols.map(c => <th key={c.key} style={{ minWidth: c.width }} aria-sort={sort?.key === c.key ? (sort.desc ? 'descending' : 'ascending') : undefined}>
            <button onClick={() => setSort(s => s?.key === c.key ? { key: c.key, desc: !s.desc } : { key: c.key })}>{c.label}<i aria-hidden>{sort?.key === c.key ? (sort.desc ? '↓' : '↑') : ''}</i></button></th>)}</tr>
          {filters && <tr className="filters">{checks && <td className="chk" />}{cols.map(c => <td key={c.key}>{c.options
            ? <select id={`${id}-f-${c.key}`} aria-label={`Filter ${c.label}`} value={f[c.key] || ''} onChange={e => { setPage(0); setF({ ...f, [c.key]: e.target.value }) }}><option value="">All</option>{c.options.map(o => <option key={o}>{o}</option>)}</select>
            : <input id={`${id}-f-${c.key}`} aria-label={`Filter ${c.label}`} placeholder="Filter" value={f[c.key] || ''} onChange={e => { setPage(0); setF({ ...f, [c.key]: e.target.value }) }} />}</td>)}</tr>}
        </thead>
        <tbody>
          {shown.map(r => { const k = rowKey(r); return <tr key={k} aria-selected={onSelect ? selected === k : undefined} className={onSelect ? 'pick' : undefined} onClick={onSelect && (() => onSelect(r))}>
            {checks && <td className="chk">{checks.allowed(r) && <input type="checkbox" aria-label={`Select ${k}`} checked={checks.value.includes(k)} onClick={e => e.stopPropagation()} onChange={e => checks.set(e.target.checked ? [...checks.value, k] : checks.value.filter(x => x !== k))} />}</td>}
            {cols.map(c => { const v = c.cell ? c.cell(r) : c.get(r); return <td key={c.key} data-l={c.label} className={(c.wide ? 'wide ' : '') + (c.get(r) ? '' : 'blank')}>{v}</td> })}</tr> })}
          {!shown.length && <tr><td className="none" colSpan={cols.length + (checks ? 1 : 0)}>{active ? 'Nothing matches these filters.' : empty}</td></tr>}
        </tbody>
      </table>
    </div>
    {(active || pages > 1) && <div className="pager">
      <span>{list.length ? `${at * pageSize + 1} to ${Math.min(list.length, (at + 1) * pageSize)} of ${list.length}` : '0 items'}</span>
      {active && <button onClick={() => setF({})}>Clear filters</button>}
      {pages > 1 && <span className="pages"><button disabled={!at} onClick={() => setPage(at - 1)}>Previous</button>{Array.from({ length: pages }, (_, i) => <button key={i} aria-current={i === at ? 'page' : undefined} aria-label={`Page ${i + 1}`} onClick={() => setPage(i)}>{i + 1}</button>)}<button disabled={at === pages - 1} onClick={() => setPage(at + 1)}>Next</button></span>}
    </div>}
  </div>
}
