import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  /** Wraps the content in a form submitted by this handler. */
  onSubmit?: (event: FormEvent) => void
  children: ReactNode
}

/**
 * Modal dialog with a title and a close button; closes on Escape or a click outside.
 * @param props - Title, close handler, optional form handler and content.
 * @returns The dialog.
 */
export function Modal({ title, onClose, onSubmit, children }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const header = (
    <header className="modal-head">
      <h2>{title}</h2>
      <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
        ✕
      </button>
    </header>
  )
  return (
    <dialog
      ref={dialogRef}
      className="modal"
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      {onSubmit ? (
        <form onSubmit={onSubmit}>
          {header}
          {children}
        </form>
      ) : (
        <div className="modal-body">
          {header}
          {children}
        </div>
      )}
    </dialog>
  )
}
