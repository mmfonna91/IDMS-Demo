'use client'
import { useState } from 'react'
import { DataTable, type Col } from '@/components/DataTable.tsx'
import { Dialog, DropFiles } from '@/components/bits.tsx'
import { applyList, checkList, readDate, readList, REQUIRED, sampleList, template, type Check } from '@/lib/import.ts'
import { fmt, VIEW } from '@/lib/model.ts'
import { useNav, useStore } from '@/lib/store.tsx'
import { download } from '@/lib/xlsx.ts'

const cols: Col<Check>[] = [
  { key: 'row', label: 'Row', width: 56, get: r => String(r.row), sort: r => r.row },
  { key: 'result', label: 'Result', width: 100, get: r => r.result, cell: r => <span className={`tag ${r.result === 'Error' ? 'bad-row' : r.result === 'No change' ? '' : 'good-row'}`}>{r.result}</span>, sort: r => ['Error', 'Update', 'New', 'No change'].indexOf(r.result) },
  { key: 'no', label: 'Document no.', width: 150, get: r => r.no },
  { key: 'title', label: 'Document title', width: 230, get: r => r.title },
  { key: 'disc', label: 'Discipline', width: 130, get: r => r.discipline },
  { key: 'plan', label: 'First plan', width: 110, get: r => fmt(readDate(r.plan)) || r.plan },
  { key: 'pic', label: 'Responsible', width: 140, get: r => r.pic },
  { key: 'problem', label: 'What to fix', width: 260, get: r => r.problem },
]

export function ImportList({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (note: string) => void }) {
  const { docs, project, set } = useStore(), { canDownload } = useNav()
  const [rows, setRows] = useState<Check[]>([]), [err, setErr] = useState(''), [name, setName] = useState('')
  const close = () => { setRows([]); setErr(''); setName(''); onClose() }
  const read = async (file: string, load: () => Promise<Uint8Array>) => {
    setRows([]); setErr(''); setName(file)
    if (!/\.(xlsx|csv)$/i.test(file)) return setErr('Choose an .xlsx or .csv file. Save an older .xls file as .xlsx first.')
    try {
      const r = checkList(await readList(file, await load()), docs, project)
      if ('error' in r) setErr(r.error); else setRows(r.rows)
    } catch { setErr('This file could not be read. Save it again as .xlsx in Excel and retry.') }
  }
  const n = (r: Check['result']) => rows.filter(x => x.result === r).length, fresh = n('New'), changed = n('Update'), bad = n('Error'), ready = fresh + changed
  const count = (k: number, what: string) => `${k} ${what}`
  const add = () => {
    set(s => ({ ...applyList(s, rows), view: VIEW }))
    close(); onDone([fresh && `${fresh} ${fresh === 1 ? 'document' : 'documents'} added`, changed && `${changed} updated`, bad && `${bad} ${bad === 1 ? 'row' : 'rows'} with errors left out`].filter(Boolean).join(', ') + '.')
  }
  return <Dialog wide title="Import document list" open={open} onClose={close} foot={<button className="main" disabled={!ready} onClick={add}>{ready ? `Import ${ready} ${ready === 1 ? 'document' : 'documents'}` : 'Import'}</button>}>
    <p>Use one row per document with these columns: {REQUIRED.map((c, i) => <span key={c}>{i > 0 && ', '}<b>{c}</b></span>)}. <b>Consultant doc no.</b> is optional. <b>Responsible</b> is the user who gets the reminder, by name or email. Write dates day first, such as 15-Jan-2027 or 15/01/2027. A number that is already in the list updates that document.</p>
    <DropFiles accept=".xlsx,.csv" hint="Drop an Excel or CSV file here" add={f => { if (f[0]) read(f[0].name, async () => new Uint8Array(await f[0].arrayBuffer())) }}>
      {canDownload && <button onClick={() => download('IDMS document list template.xlsx', template())}>Download template</button>}
      <button onClick={() => read('Sample list.xlsx', async () => sampleList(project, docs))}>Try a sample list</button>
    </DropFiles>
    {err && <p className="err" role="alert">{err}</p>}
    {rows.length > 0 && <><p role="status"><b>{name}</b>: {[count(fresh, 'new'), count(changed, 'to update'), count(n('No change'), 'unchanged'), count(bad, 'with errors')].join(', ')}.{bad > 0 && ' Rows with errors are left out.'}</p>
      <DataTable id="import" cols={cols} rows={rows} rowKey={r => String(r.row)} filters={false} pageSize={10} start={{ key: 'result' }} /></>}
  </Dialog>
}
