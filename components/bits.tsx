'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { useNav } from '@/lib/store.tsx'

/** The company logo. */
export function Logo() {
  const { asset } = useNav()
  return <span className="logo"><img src={asset('mice-enjinering.png')} alt="MiCE Enjinering" /></span>
}

export const Late = ({ v }: { v: string }) => v ? <span className={v.startsWith('Delay') ? 'late' : 'ontime'}>{v}</span> : null
export const Tag = ({ v }: { v: string }) => <span className={`tag ${v.toLowerCase().replace(/ /g, '-')}`}>{v}</span>

export function Dialog({ title, open, onClose, children, foot }: { title: string; open: boolean; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} aria-label={title} onClose={onClose}>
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
