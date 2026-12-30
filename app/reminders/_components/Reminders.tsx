'use client'
import { useMemo } from 'react'
import { DataTable, type Col } from '@/components/DataTable.tsx'
import { CodeTag, Late } from '@/components/bits.tsx'
import { disciplineNames, dueText, fmt, nameOf, reminders, target, today, type Doc, type Project } from '@/lib/model.ts'
import { A, REMINDER_LIST, useNav, useProjects, useUser, type ReminderList } from '@/lib/store.tsx'

interface Row { project: Project; doc: Doc; due: string }
const columns = (people: string[], disciplines: string[]): Col<Row>[] => [
  { key: 'project', label: 'Project', width: 270, get: r => r.project.name },
  { key: 'no', label: 'Document no.', width: 150, get: r => r.doc.no, cell: r => <b className="docno open">{r.doc.no}</b> },
  { key: 'title', label: 'Document title', width: 270, get: r => r.doc.title },
  { key: 'left', label: 'Reminder', width: 112, get: r => dueText(r.due, r.project), cell: r => <Late v={dueText(r.due, r.project)} />, sort: r => r.due },
  { key: 'due', label: 'Target submit', width: 118, get: r => fmt(r.due), sort: r => r.due },
  { key: 'todo', label: 'To do', width: 142, get: r => r.doc.revs.length ? 'Resubmit' : 'First submission', options: ['Resubmit', 'First submission'] },
  { key: 'pic', label: 'Responsible', width: 160, get: r => nameOf(r.doc.pic, r.project), options: people },
  { key: 'code', label: 'Code', width: 84, get: r => r.doc.revs[0]?.code || '', cell: r => <CodeTag v={r.doc.revs[0]?.code} codes={r.project.codes} /> },
  { key: 'got', label: 'Last received', width: 118, get: r => fmt(r.doc.revs[0]?.responded), sort: r => r.doc.revs[0]?.responded || '' },
  { key: 'disc', label: 'Discipline', width: 160, get: r => r.doc.discipline, options: disciplines },
]

/** What the person must submit now or soon in the selected project. */
export function Reminders() {
  const { data, put } = useProjects(), { go } = useNav(), user = useUser(), { project, late, table } = data.list || REMINDER_LIST
  const edit = (p: Partial<ReminderList>) => put({ list: { project, late, table, ...p } })
  const current = data.projects[data.current]
  const all = useMemo(() => current ? reminders(current, user).map((doc): Row => ({ project: current.project, doc, due: target(doc, current.project) })) : [], [current, user])
  const rows = useMemo(() => all.filter(r => !late || r.due < today()), [all, late])
  const seen = useMemo(() => columns(current?.project.users.map(u => u.name) || [], [...new Set([...(current?.project.disciplines.map(d => d.name) || []), ...(current?.docs.map(d => d.discipline).filter(Boolean) || [])])]).filter(c => user.docon || c.key !== 'pic'), [current, user])
  const over = all.filter(r => r.due < today()).length
  return <>
    <div className="head"><h1>{user.docon ? 'Reminders' : 'My reminders'}</h1>{!data.current && <A to="/projects">Choose a project</A>}</div>
    <p className="hint">{all.length} {all.length === 1 ? 'document' : 'documents'} to submit in {current?.project.name || 'the selected project'}, {over} overdue.</p>
    <div className="bar tools2">
      <label className="pickone">Show <select id="rem-late" value={late ? 'late' : ''} onChange={e => edit({ late: !!e.target.value })}><option value="">Due soon and overdue</option><option value="late">Overdue</option></select></label>
      <label className="pickone">Group by <select id="rem-group" value={table.group} onChange={e => edit({ table: { ...table, group: e.target.value, hidden: e.target.value === 'project' ? ['project'] : [], f: { ...table.f, project: '' } } })}><option value="project">Project</option>{user.docon && <option value="pic">Responsible</option>}<option value="">None</option></select></label>
    </div>
    <DataTable fill id="reminders" cols={seen} rows={rows} rowKey={r => `${r.project.code} ${r.doc.no}`} view={table} onView={p => edit({ table: { ...table, ...p } })}
      onSelect={r => { put({ current: r.project.code, open: r.doc.no }); go('/documents') }} empty={late ? 'No overdue reminders in this project.' : 'Nothing is due soon in this project.'} />
  </>
}
