'use client'
import { useRef, useState, type ReactNode } from 'react'
import { inDiscipline, internal, renameDiscipline, type DisciplineSetting, type Member, type Project, type Purpose, type ReviewCode, type Role } from '@/lib/model.ts'
import { Dialog } from '@/components/bits.tsx'
import { useStore, useUser } from '@/lib/store.tsx'

type Section = 'General' | 'Disciplines' | 'Users' | 'Revision' | 'Workflow' | 'Notifications'
const ROLES: Role[] = ['Admin', 'Internal', 'External']
const sections: Section[] = ['General', 'Disciplines', 'Users', 'Revision', 'Workflow', 'Notifications']

/** One label and its value. The value looks like text until someone points at it or selects it. */
const Row = ({ label, help, children }: { label: string; help?: string; children: ReactNode }) => <label className="srow"><span>{label}</span><div>{children}{help && <small>{help}</small>}</div></label>
const Text = ({ label, value, change, help }: { label: string; value: string; change: (v: string) => void; help?: string }) => <Row label={label} help={help}><input value={value} placeholder="Not set" onChange={e => change(e.target.value)} /></Row>

/** Keeps the typed text until the person leaves the field. `save` returns what is wrong, and then nothing is stored. */
function Checked({ label, value, save, placeholder }: { label: string; value: string; save: (v: string) => string | void; placeholder?: string }) {
  const [text, setText] = useState<string | null>(null), [err, setErr] = useState('')
  const done = () => { if (text === null) return; const bad = text.trim() === value ? '' : save(text.trim()) || ''; setErr(bad); if (!bad) setText(null) }
  return <Row label={label}><input value={text ?? value} placeholder={placeholder} aria-invalid={!!err} onChange={e => { setText(e.target.value); setErr('') }} onBlur={done} onKeyDown={e => { if (e.key === 'Enter') done() }} />{err && <small className="err" role="alert">{err}</small>}</Row>
}
const Person = ({ label, value, project, change }: { label: string; value: string; project: Project; change: (email: string) => void }) => <Row label={label}><select value={project.users.find(u => u.id === value)?.email || value} onChange={e => change(e.target.value)}><option value="">Not set</option>{project.users.filter(u => u.role === 'Internal' || u.email === value || u.id === value).map(u => <option key={u.email} value={u.email} title={u.email}>{u.name}</option>)}</select></Row>

export function Settings() {
  const { project, docs, trns, set } = useStore(), user = useUser(), top = useRef<HTMLDivElement>(null)
  const [section, setSection] = useState<Section>('General'), [userPage, setUserPage] = useState(0), [userPageSize, setUserPageSize] = useState(10), [disciplinePage, setDisciplinePage] = useState(0), [disciplinePageSize, setDisciplinePageSize] = useState(10), [workflowPage, setWorkflowPage] = useState(0), [workflowPageSize, setWorkflowPageSize] = useState(10), [userSearch, setUserSearch] = useState(''), [userRoleFilter, setUserRoleFilter] = useState('All')
  const [code, setCode] = useState(''), [label, setLabel] = useState(''), [company, setCompany] = useState(''), [email, setEmail] = useState(''), [role, setRole] = useState<Role>('Internal'), [adding, setAdding] = useState(false), [err, setErr] = useState('')
  const edit = (p: Partial<Project>) => set(s => ({ ...s, project: { ...s.project, ...p } }))
  if (!user.docon) return <div className="settings"><h1>Project settings</h1><p>Only an administrator can change project settings.</p></div>
  const one = (c: ReviewCode, p: Partial<ReviewCode>) => edit({ codes: project.codes.map(x => x.code === c.code ? { ...x, ...p } : x) })
  const addCode = () => {
    const v = code.trim().toUpperCase()
    if (!v || !label.trim()) return setErr('Enter a code and its meaning.')
    if (project.codes.some(c => c.code === v)) return setErr(`Code ${v} is already in the list.`)
    edit({ codes: [...project.codes, { code: v, label: label.trim(), closes: false }] }); setCode(''); setLabel(''); setErr('')
  }
  const updateDiscipline = (id: string, patch: Partial<DisciplineSetting>) => edit({ disciplines: project.disciplines.map(d => d.id === id ? { ...d, ...patch } : d) })
  const addDiscipline = () => {
    const name = label.trim(), v = code.trim().toUpperCase()
    if (!name || !/^[A-Z0-9]{2,5}$/.test(v)) return setErr('Enter a discipline name and a 2–5 character code.')
    if (project.disciplines.some(d => d.code === v || d.name.toLowerCase() === name.toLowerCase())) return setErr('Discipline name or code already exists.')
    edit({ disciplines: [...project.disciplines, { id: `d${Date.now()}`, name, code: v, active: true, pic: '', reviewer: '' }] }); setCode(''); setLabel(''); setErr('')
  }
  const checkDiscipline = (id: string, key: 'name' | 'code', v: string) => {
    if (key === 'name' ? !v : !/^[A-Z0-9]{2,5}$/.test(v)) return key === 'name' ? 'Enter a name.' : 'Use 2–5 letters or numbers.'
    if (project.disciplines.some(d => d.id !== id && d[key].toLowerCase() === v.toLowerCase())) return `Another discipline has this ${key}.`
    if (key === 'name') set(s => renameDiscipline(s, id, v)); else updateDiscipline(id, { code: v })
  }
  const updateUser = (id: string, p: Partial<Member>) => edit({ users: project.users.map(u => u.id === id ? { ...u, ...p } : u) })
  const closeUser = () => { setAdding(false); setLabel(''); setCompany(''); setEmail(''); setRole('Internal'); setErr('') }
  const addUser = () => {
    const name = label.trim(), org = company.trim(), mail = email.trim().toLowerCase()
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setErr('Enter a name and a complete email address.')
    if (project.users.some(u => u.email.toLowerCase() === mail)) return setErr(`${mail} is already in the list.`)
    edit({ users: [...project.users, { id: `u${Date.now()}`, name, company: org, email: mail, role }] }); closeUser()
  }
  const num = (key: 'reviewDays' | 'resubmitDays' | 'remindDays', title: string, help: string) => <Row label={title} help={help}><input type="number" min={1} max={90} value={project[key]} onChange={e => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 90) edit({ [key]: n }) }} /></Row>
  const open = (s: Section) => { setSection(s); setErr(''); setCode(''); setLabel(''); setEmail(''); setCompany(''); top.current?.closest('main')?.scrollTo(0, 0) }
  return <div className="settings" ref={top}>
    <div className="settings-top"><div className="head"><h1>Project settings</h1><span>Administrator only</span></div>
    <div className="settings-tabs" role="tablist" aria-label="Project settings sections">{sections.map(s => <button key={s} role="tab" aria-selected={section === s} onClick={() => open(s)}>{s}</button>)}</div></div>
    <section className="card" role="tabpanel" aria-label={section}>
      {section === 'General' && <><h2>Project information</h2><p>Select a value to change it.</p>
        <div className="entry">
          <Text label="Project name" value={project.name} change={name => edit({ name })} />
          <Text label="Client name" value={project.client} change={client => edit({ client })} />
          <Text label="Owner" value={project.owner} change={owner => edit({ owner })} />
        </div>
        <div className="entry">
          <Text label="Service" value={project.service} change={service => edit({ service })} />
          <Text label="Location" value={project.place} change={place => edit({ place })} />
        </div></>}
      {section === 'Disciplines' && <><div className="cardhead"><div><h2>Project disciplines</h2><p>A tick means the discipline is active. Only a discipline without documents or transmittals can be deleted.</p></div></div>
        <div className="discipline-table-panel"><div className="discipline-table-scroll">
          {project.disciplines.slice(disciplinePage * disciplinePageSize, (disciplinePage + 1) * disciplinePageSize).map(d => { const n = docs.filter(x => x.discipline === d.name).length; return <div key={d.id} className="entry disc">
            <input type="checkbox" aria-label={`${d.name} is active`} title={d.active ? 'Active' : 'Not active'} checked={d.active} onChange={e => updateDiscipline(d.id, { active: e.target.checked })} />
            <div className="pair">
              <Checked label="Discipline" value={d.name} save={v => checkDiscipline(d.id, 'name', v)} />
              <Person label="PIC" value={d.pic} project={project} change={pic => updateDiscipline(d.id, { pic })} />
              <Checked label="Code" value={d.code} save={v => checkDiscipline(d.id, 'code', v.toUpperCase())} />
              <Person label="Reviewer" value={d.reviewer} project={project} change={reviewer => updateDiscipline(d.id, { reviewer })} />
            </div>
            {n ? <small>{n} docs</small> : <button className="link" aria-label={`Delete ${d.name}`} onClick={() => edit({ disciplines: project.disciplines.filter(x => x.id !== d.id) })}>Delete</button>}
          </div> })}
          {!project.disciplines.length && <p className="none">No disciplines have been added.</p>}
        </div></div>
        <div className="pager"><span>{project.disciplines.length} disciplines{Math.ceil(project.disciplines.length / disciplinePageSize) > 1 ? `, page ${Math.min(disciplinePage + 1, Math.ceil(project.disciplines.length / disciplinePageSize))} of ${Math.ceil(project.disciplines.length / disciplinePageSize)}` : ''}</span>
          <label>Rows per page <select value={disciplinePageSize} onChange={e => { setDisciplinePage(0); setDisciplinePageSize(Number(e.target.value)) }}>{[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          {Math.ceil(project.disciplines.length / disciplinePageSize) > 1 && <span className="pages"><button disabled={disciplinePage === 0} onClick={() => setDisciplinePage(p => Math.max(0, p - 1))}>Previous</button><span>Page {disciplinePage + 1} of {Math.ceil(project.disciplines.length / disciplinePageSize)}</span><button disabled={disciplinePage >= Math.ceil(project.disciplines.length / disciplinePageSize) - 1} onClick={() => setDisciplinePage(p => Math.min(Math.ceil(project.disciplines.length / disciplinePageSize) - 1, p + 1))}>Next</button></span>}
        </div>
        <div className="entry bar addcode"><input aria-label="Code of the new discipline" placeholder="Code" maxLength={5} value={code} onChange={e => setCode(e.target.value)} /><input aria-label="Name of the new discipline" placeholder="Discipline name" value={label} onChange={e => setLabel(e.target.value)} /><button onClick={() => { addDiscipline(); setDisciplinePage(Math.floor(project.disciplines.length / disciplinePageSize)) }}>Add discipline</button></div></>}
      {section === 'Users' && <><div className="cardhead"><div><h2>User list</h2><p>Manage project users, roles and their assigned responsibilities.</p></div><button className="main" onClick={() => { setAdding(true); setUserPage(0); setErr('') }}>Add user</button></div>
        <div className="user-tools"><input aria-label="Search users" placeholder="Search name, company or email..." value={userSearch} onChange={e => { setUserSearch(e.target.value); setUserPage(0) }} /><select aria-label="Filter by role" value={userRoleFilter} onChange={e => { setUserRoleFilter(e.target.value); setUserPage(0) }}><option>All</option>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
        <div className="user-table-panel"><div className="scroll user-table-scroll"><table className="project-users"><thead><tr><th>Name</th><th>Company</th><th>Email</th><th>Role</th><th>Usage</th><th>Action</th></tr></thead><tbody>
          {project.users.filter(u => (userRoleFilter === 'All' || u.role === userRoleFilter) && [u.name,u.company || '',u.email].some(v => v.toLowerCase().includes(userSearch.trim().toLowerCase()))).slice(userPage * userPageSize, (userPage + 1) * userPageSize).map(u => {
            const n = docs.filter(d => d.pic === u.id || d.pic === u.email).length;
            const k = project.disciplines.filter(d => [u.id, u.email].includes(d.pic) || [u.id, u.email].includes(d.reviewer)).length;
            return <tr key={u.id}>
              <td data-l="Name"><input aria-label={`Name for ${u.email}`} value={u.name} onChange={e => updateUser(u.id, { name: e.target.value })} /></td>
              <td data-l="Company"><input aria-label={`Company for ${u.name}`} value={u.company || ''} placeholder="Company" onChange={e => updateUser(u.id, { company: e.target.value })} /></td>
              <td data-l="Email" className="user-email">{u.email}</td>
              <td data-l="Role"><select aria-label={`Role for ${u.name}`} value={u.role} disabled={u.id === user.id} onChange={e => updateUser(u.id, { role: e.target.value as Role })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></td>
              <td data-l="Usage">{n ? `${n} document${n === 1 ? '' : 's'}` : ''}{n && k ? ', ' : ''}{k ? 'Discipline PIC/Reviewer' : ''}{!n && !k ? '—' : ''}</td>
              <td data-l="Action">{u.id === user.id ? <span className="hint">Current user</span> : n + k ? <span className="hint">In use</span> : <button className="link" onClick={() => edit({ users: project.users.filter(x => x.id !== u.id) })}>Delete</button>}</td>
            </tr>
          })}
          {!project.users.filter(u => (userRoleFilter === 'All' || u.role === userRoleFilter) && [u.name,u.company || '',u.email].some(v => v.toLowerCase().includes(userSearch.trim().toLowerCase()))).length && <tr><td className="none" colSpan={6}>No users match your search.</td></tr>}
        </tbody></table></div></div>
        {(() => { const count = project.users.filter(u => (userRoleFilter === 'All' || u.role === userRoleFilter) && [u.name,u.company || '',u.email].some(v => v.toLowerCase().includes(userSearch.trim().toLowerCase()))).length, pages = Math.max(1, Math.ceil(count / userPageSize)); return <div className="pager"><span>{count} users{pages > 1 ? `, page ${Math.min(userPage + 1, pages)} of ${pages}` : ''}</span>
          <label>Rows per page <select value={userPageSize} onChange={e => { setUserPage(0); setUserPageSize(Number(e.target.value)) }}>{[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          {pages > 1 && <span className="pages"><button disabled={userPage === 0} onClick={() => setUserPage(p => Math.max(0, p - 1))}>Previous</button><span>Page {Math.min(userPage + 1, pages)} of {pages}</span><button disabled={userPage >= pages - 1} onClick={() => setUserPage(p => Math.min(pages - 1, p + 1))}>Next</button></span>}
        </div> })()}</>}
      {section === 'Revision' && <><h2>Revision sequence</h2><p>The revisions each document purpose goes through, separated by commas. Every new deliverable starts at Rev 0. Duplicate values are allowed.</p>
        <div className="entry">{(['IFA', 'IFI', 'IFC'] as Purpose[]).map(purpose => <Checked key={purpose} label={purpose} placeholder="0, 1, 2, 3" value={(project.revisionSequences?.[purpose] || ['0', '1', '2', '3']).join(', ')} save={t => { const v = t.split(',').map(x => x.trim()).filter(Boolean); edit({ revisionSequences: { ...project.revisionSequences, [purpose]: v[0] === '0' ? v : ['0', ...v] } }) }} />)}</div></>}
      {section === 'Workflow' && <><div className="cardhead"><div><h2>Review codes</h2><p>The codes the client can give. A code that documents already use cannot be removed.</p></div></div>
        <div className="workflow-table-panel"><div className="workflow-table-scroll">
          {project.codes.slice(workflowPage * workflowPageSize, (workflowPage + 1) * workflowPageSize).map(c => { const n = docs.filter(d => d.revs.some(r => r.code === c.code)).length; return <div key={c.code} className="entry workflow-entry">
            <div className="srow"><span>Code</span><div className="codeline"><b>{c.code}</b><button className="link" aria-label={`Remove ${c.code}`} disabled={n > 0} onClick={() => edit({ codes: project.codes.filter(x => x.code !== c.code) })}>Remove</button></div></div>
            <Text label="Meaning" value={c.label} change={label => one(c, { label })} />
            <Row label="Effect"><select value={c.closes ? 'y' : 'n'} onChange={e => one(c, { closes: e.target.value === 'y' })}><option value="y">Closes the review</option><option value="n">Returns to consultant</option></select></Row>
            <div className="srow"><span>In use</span><div className="plain">{n} {n === 1 ? 'document' : 'documents'}</div></div>
          </div> })}
          {!project.codes.length && <p className="none">No review codes have been added.</p>}
        </div></div>
        <div className="pager"><span>{project.codes.length} review codes{Math.ceil(project.codes.length / workflowPageSize) > 1 ? `, page ${Math.min(workflowPage + 1, Math.ceil(project.codes.length / workflowPageSize))} of ${Math.ceil(project.codes.length / workflowPageSize)}` : ''}</span>
          <label>Rows per page <select value={workflowPageSize} onChange={e => { setWorkflowPage(0); setWorkflowPageSize(Number(e.target.value)) }}>{[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          {Math.ceil(project.codes.length / workflowPageSize) > 1 && <span className="pages"><button disabled={workflowPage === 0} onClick={() => setWorkflowPage(p => Math.max(0, p - 1))}>Previous</button><span>Page {workflowPage + 1} of {Math.ceil(project.codes.length / workflowPageSize)}</span><button disabled={workflowPage >= Math.ceil(project.codes.length / workflowPageSize) - 1} onClick={() => setWorkflowPage(p => Math.min(Math.ceil(project.codes.length / workflowPageSize) - 1, p + 1))}>Next</button></span>}
        </div>
        <div className="entry bar addcode"><input aria-label="New code" placeholder="Code" maxLength={4} value={code} onChange={e => setCode(e.target.value)} /><input aria-label="Meaning of the new code" placeholder="Meaning" value={label} onChange={e => setLabel(e.target.value)} /><button onClick={() => { addCode(); setWorkflowPage(Math.floor(project.codes.length / workflowPageSize)) }}>Add code</button></div></>}
      {section === 'Notifications' && <><h2>Dates and reminders</h2><p>Select a number to change it, from 1 to 90 days.</p>
        <div className="entry">{num('reviewDays', 'Client review', 'days after sending. New transmittals use this for their due date.')}{num('resubmitDays', 'Resubmission', 'days after the last received date.')}{num('remindDays', 'Reminder', 'days before a target date.')}</div></>}
      {err && !adding && <p className="err" role="alert">{err}</p>}
    </section>
    <Dialog title="Add user" open={adding} onClose={closeUser} foot={<><button onClick={closeUser}>Cancel</button><button className="main" onClick={addUser}>Add user</button></>}>
      <div className="row"><label htmlFor="new-user-name">Name</label><div><input id="new-user-name" value={label} onChange={e => setLabel(e.target.value)} placeholder="Full name" /></div></div>
      <div className="row"><label htmlFor="new-user-company">Company</label><div><input id="new-user-company" value={company} onChange={e => setCompany(e.target.value)} placeholder="Company name" /></div></div>
      <div className="row"><label htmlFor="new-user-email">Email</label><div><input id="new-user-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com" /><small className="hint">Each email can be used once and cannot be changed later.</small></div></div>
      <div className="row"><label htmlFor="new-user-role">Category</label><div><select id="new-user-role" value={role} onChange={e => setRole(e.target.value as Role)}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div></div>
      {err && <p className="err" role="alert">{err}</p>}
    </Dialog>
    <p className="hint">Changes are stored for this project in this browser only. Shared storage and server-side permissions come with the backend.</p>
  </div>
}
