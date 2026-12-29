'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { USERS, type ReviewCode } from '@/lib/model.ts'
import { useNav, useProjects, useStore, useUser } from '@/lib/store.tsx'

/** The company logo. */
export function Logo() {
  const { asset } = useNav()
  return <span className="logo"><img src={asset('mice-enjinering.png')} alt="MiCE Enjinering" /></span>
}

export const Late = ({ v }: { v: string }) => v ? <span className={v.startsWith('Delay') ? 'late' : v.startsWith('Due') ? 'soon' : 'ontime'}>{v}</span> : null
export const Tag = ({ v }: { v: string }) => <span className={`tag ${v.toLowerCase().replace(/ /g, '-')}`}>{v}</span>

/** Stands in for real accounts, so every kind of user can be tried. */
export function UserPick({ id }: { id: string }) {
  const { be } = useProjects(), user = useUser()
  return <select id={id} value={user.id} onChange={e => be(e.target.value)}>{USERS.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
}

/** A review code in the colour of its effect, with its meaning on hover. */
export function CodeTag({ v }: { v?: string }) {
  const c = useStore().project.codes.find((x: ReviewCode) => x.code === v)
  return v ? <span className={`tag ${c?.closes ? '' : 'back'}`} title={c && `${c.label}: ${c.closes ? 'closes the review' : 'returns to consultant'}`}>{v}</span> : null
}

export function Menu({ label, className = '', stay, children }: { label: ReactNode; className?: string; stay?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: Event) => { const d = ref.current; if (d?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !d.contains(e.target as Node))) d.open = false }
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [])
  return <details className={`menu ${className}`} ref={ref}><summary>{label}</summary><div onClick={() => { if (!stay) ref.current!.open = false }}>{children}</div></details>
}

/** Takes files by drop or by choosing. */
export function DropFiles({ add, children, accept = '.pdf,.zip', hint }: { add: (files: File[]) => void; children?: ReactNode; accept?: string; hint?: ReactNode }) {
  const file = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  return <div className={`drop${over ? ' over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]) }}>
    <p>{hint || <>Drop files here, named <b>DOCNO_REV_STATUS.pdf</b> or <b>DOCNO_REV_STATUS.zip</b></>}</p>
    <div className="bar"><button onClick={() => file.current!.click()}>Choose files</button>{children}</div>
    <input ref={file} type="file" multiple hidden accept={accept} onChange={e => { add([...e.target.files!]); e.target.value = '' }} />
  </div>
}
export const Rejected = ({ list }: { list: string[] }) => list.length ? <div className="bad" role="alert"><b>{list.length === 1 ? 'One file was not added' : `${list.length} files were not added`}</b><ul>{list.map(b => <li key={b}>{b}</li>)}</ul></div> : null

export function Dialog({ title, open, onClose, children, foot, wide }: { wide?: boolean; title: string; open: boolean; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} className={wide ? 'big' : undefined} aria-label={title} onClose={onClose}>
    {open && <><header><h2>{title}</h2><button onClick={onClose}>Close</button></header><div className="dlg">{children}</div>{foot && <footer>{foot}</footer>}</>}
  </dialog>
}

/** Pastes as plain text, so nothing from another page's markup enters the message. */
export function Editor({ id, value, onChange }: { id: string; value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value }, [value])
  const run = (c: string) => { ref.current!.focus(); document.execCommand(c); onChange(ref.current!.innerHTML) }
  return <div className="editor">
    <div className="tools" role="toolbar" aria-label="Formatting">{[['bold', 'Bold'], ['italic', 'Italic'], ['insertUnorderedList', 'Bullets'], ['insertOrderedList', 'Numbers'], ['undo', 'Undo'], ['redo', 'Redo']].map(([c, l]) =>
      <button key={c} type="button" onMouseDown={e => e.preventDefault()} onClick={() => run(c)}>{l}</button>)}</div>
    <div id={id} ref={ref} className="body" contentEditable suppressContentEditableWarning role="textbox" aria-multiline aria-label="Message"
      onInput={e => onChange(e.currentTarget.innerHTML)} onPaste={e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) }} />
  </div>
}
