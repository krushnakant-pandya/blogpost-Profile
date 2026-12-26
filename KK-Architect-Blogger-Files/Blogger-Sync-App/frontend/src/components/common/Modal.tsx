import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './ui'

/** Accessible dialog built on <dialog>: focus trap, Esc to close, backdrop. */
export function Modal({ open, onClose, title, children, footer, size = 'md' }:
  { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg' | 'full' }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const width = size === 'full' ? 'h-[100dvh] max-h-none w-screen max-w-none m-0 rounded-none'
    : size === 'lg' ? 'w-[min(880px,calc(100vw-2rem))] rounded-xl' : 'w-[min(520px,calc(100vw-2rem))] rounded-xl'

  return (
    <dialog ref={ref} onClose={onClose} onCancel={e => { e.preventDefault(); onClose() }}
      className={`${width} border-0 p-0 shadow-2xl backdrop:bg-black/40 open:flex open:flex-col m-auto`}>
      {open && (
        <>
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 className="font-bold">{title}</h2>
            <button onClick={onClose} className="rounded p-1 text-muted hover:bg-black/5 hover:text-ink" aria-label="Close">
              <X className="size-5" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-auto">{children}</div>
          {footer && <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
        </>
      )}
    </dialog>
  )
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose, children }:
  { open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean
    onConfirm: () => void; onClose: () => void; children?: ReactNode }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </>}>
      <div className="space-y-3 px-5 py-4 text-sm">{message}{children}</div>
    </Modal>
  )
}
