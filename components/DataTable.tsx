'use client'
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export interface Col<T> {
  key: string
  label: string
  /** Value used for sorting, filtering, grouping and export. */
  get: (r: T) => string
  cell?: (r: T) => ReactNode
  /** Value used for sorting when the shown text does not sort, as with dates. */
  sort?: (r: T) => string | number
  options?: string[]
  width?: number
  /** Left out of the phone layout. */
  wide?: boolean
}
export interface TableView { f: Record<string, string>; sort?: { key: string; desc?: boolean }; group?: string; hidden?: string[]; size?: number }
interface Props<T> {
  id: string; cols: Col<T>[]; rows: T[]; rowKey: (r: T) => string; pageSize?: number; empty?: string; filters?: boolean
  selected?: string; onSelect?: (r: T) => void; checks?: { allowed: (r: T) => boolean; why?: string; value: string[]; set: (v: string[]) => void }
  start?: { key: string; desc?: boolean }
  /** Takes the rest of the page height and scrolls its rows under fixed column headings. */
  fill?: boolean
  /** Pass both to keep the table's settings outside it. */
  view?: TableView; onView?: (p: Partial<TableView>) => void
}

/** The rows a view shows, in order. */
export function arrange<T>(cols: Col<T>[], rows: T[], { f, sort, group }: TableView): T[] {
  const on = cols.filter(c => f[c.key])
  const out = rows.filter(r => on.every(c => c.options ? c.get(r) === f[c.key] : c.get(r).toLowerCase().includes(f[c.key].toLowerCase())))
  const by = (key?: string) => { const c = cols.find(x => x.key === key); return c && (c.sort || c.get) }
  const v = by(sort?.key), g = cols.find(c => c.key === group)?.get
  const cmp = (x: string | number, y: string | number) => x < y ? -1 : x > y ? 1 : 0
  return out.sort((a, b) => (g ? cmp(g(a), g(b)) : 0) || (v ? cmp(v(a), v(b)) * (sort!.desc ? -1 : 1) : 0))
}

export function DataTable<T>({ id, cols, rows, rowKey, pageSize = 20, empty = 'No data to display', filters = true, selected, onSelect, checks, start, fill, view, onView }: Props<T>) {
  const [local, setLocal] = useState<TableView>({ f: {}, sort: start })
  const v = view || local, set = onView || ((p: Partial<TableView>) => setLocal(x => ({ ...x, ...p })))
  const [page, setPage] = useState(0), [shut, setShut] = useState<string[]>([])
  const { f, sort } = v, size = v.size || pageSize
  const list = useMemo(() => arrange(cols, rows, v), [rows, cols, v])
  const seen = cols.filter(c => !v.hidden?.includes(c.key)), g = cols.find(c => c.key === v.group)
  const name = (r: T) => g!.get(r) || 'None'
  const totals = useMemo(() => { const m = new Map<string, number>(); if (g) for (const r of list) m.set(name(r), (m.get(name(r)) || 0) + 1); return m }, [list, g])
  // A closed group keeps its first row, which carries the group heading.
  const flat = g ? list.filter((r, i) => !shut.includes(name(r)) || !i || name(list[i - 1]) !== name(r)) : list
  const pages = Math.max(1, Math.ceil(flat.length / size)), at = Math.min(page, pages - 1)
  // Long lists show the first, the last and the nearby pages.
  const near = Array.from({ length: pages }, (_, i) => i).filter(i => pages < 9 || !i || i === pages - 1 || Math.abs(i - at) < 3)
  const shown = flat.slice(at * size, (at + 1) * size)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollTo({ top: 0 }) }, [at, f, sort, size, v.group])
  const active = Object.values(f).some(Boolean), span = seen.length + (checks ? 1 : 0)
  const filter = (key: string, value: string) => { setPage(0); set({ f: { ...f, [key]: value } }) }
  const can = checks ? shown.filter(checks.allowed).map(rowKey) : [], all = can.length > 0 && can.every(k => checks!.value.includes(k))
  return <div className={fill ? 'grid fill' : 'grid'}>
    <div className="scroll" ref={box} tabIndex={0} role="region" aria-label={`${id} table`}>
      <table className={checks ? 'checks' : undefined}>
        <thead>
          <tr>{checks && <th className="chk"><input type="checkbox" aria-label="Select all on this page" disabled={!can.length} checked={all} onChange={() => checks.set(all ? checks.value.filter(k => !can.includes(k)) : [...new Set([...checks.value, ...can])])} /></th>}
            {seen.map(c => <th key={c.key} className={id === 'documents' && c.key !== 'title' && c.key !== 'code' ? 'center' : undefined} style={{ minWidth: c.width && `${c.width / 15}rem` }} aria-sort={sort?.key === c.key ? (sort.desc ? 'descending' : 'ascending') : undefined}>
              <button onClick={() => set({ sort: sort?.key === c.key ? { key: c.key, desc: !sort.desc } : { key: c.key } })}>{c.label}<i aria-hidden>{sort?.key === c.key ? (sort.desc ? '↓' : '↑') : ''}</i></button></th>)}</tr>
          {filters && <tr className="filters">{checks && <td className="chk" />}{seen.map(c => <td key={c.key}>{c.options
            ? <select id={`${id}-f-${c.key}`} aria-label={`Filter ${c.label}`} value={f[c.key] || ''} onChange={e => filter(c.key, e.target.value)}><option value="">All</option>{c.options.map(o => <option key={o}>{o}</option>)}</select>
            : <input id={`${id}-f-${c.key}`} aria-label={`Filter ${c.label}`} placeholder="Filter" value={f[c.key] || ''} onChange={e => filter(c.key, e.target.value)} />}</td>)}</tr>}
        </thead>
        <tbody>
          {shown.map((r, i) => {
            const k = rowKey(r), head = g && (!i || name(shown[i - 1]) !== name(r)) ? name(r) : '', closed = !!g && shut.includes(name(r))
            return <Fragment key={k}>
              {head && <tr className="group"><td colSpan={span}><button aria-expanded={!closed} onClick={() => setShut(closed ? shut.filter(x => x !== head) : [...shut, head])}>{head} <span>{totals.get(head)}</span></button></td></tr>}
              {!closed && <tr aria-selected={onSelect ? selected === k : undefined} className={onSelect ? 'pick' : undefined} onClick={onSelect && (() => onSelect(r))}>
                {checks && <td className="chk" onClick={e => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${k}`} disabled={!checks.allowed(r)} title={checks.allowed(r) ? undefined : checks.why} checked={checks.value.includes(k)} onChange={e => checks.set(e.target.checked ? [...checks.value, k] : checks.value.filter(x => x !== k))} /></td>}
                {seen.map(c => { const t = c.get(r); return <td key={c.key} data-l={c.label} title={onSelect && t.length > 30 ? t : undefined} className={(c.wide ? 'wide ' : '') + (id === 'documents' && c.key !== 'title' && c.key !== 'code' ? 'center ' : '') + (t ? t.length < 45 ? 'short' : '' : 'blank')}>{c.cell ? c.cell(r) : t}</td> })}</tr>}
            </Fragment>
          })}
          {!shown.length && <tr><td className="none" colSpan={span}>{active ? 'Nothing matches these filters.' : empty}</td></tr>}
        </tbody>
      </table>
    </div>
    {(active || view || pages > 1) && <div className="pager">
      <span>{list.length} {list.length === 1 ? 'item' : 'items'}{pages > 1 ? `, page ${at + 1} of ${pages}` : ''}</span>
      {active && <button onClick={() => set({ f: {} })}>Clear filters</button>}
      {view && <label>Lines per page <select id={`${id}-size`} value={size} onChange={e => { setPage(0); set({ size: Number(e.target.value) }) }}>{[20, 50, 100].map(n => <option key={n}>{n}</option>)}</select></label>}
      {pages > 1 && <span className="pages"><button disabled={!at} onClick={() => setPage(at - 1)}>Previous</button>{near.map((i, k) => <Fragment key={i}>{k > 0 && i - near[k - 1] > 1 && <span aria-hidden>…</span>}<button aria-current={i === at ? 'page' : undefined} aria-label={`Page ${i + 1}`} onClick={() => setPage(i)}>{i + 1}</button></Fragment>)}<button disabled={at === pages - 1} onClick={() => setPage(at + 1)}>Next</button></span>}
    </div>}
  </div>
}
