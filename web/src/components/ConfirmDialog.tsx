import { useEffect, useRef } from 'react'
import { answer, useConfirmRequest } from '../lib/confirm'

/**
 * The question asked by confirmDelete(), in a modal <dialog>: it keeps focus
 * inside and sits above everything else. Escape, Cancel or a click outside it
 * say no; Delete has focus, so Enter deletes.
 */
export function ConfirmDialog() {
  const request = useConfirmRequest()
  const dialog = useRef<HTMLDialogElement>(null)
  const confirm = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!request || dialog.current?.open) return
    dialog.current?.showModal()
    confirm.current?.focus()
  }, [request])

  if (!request) return null
  const reply = (ok: boolean) => answer(request, ok)

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault()
        reply(false)
      }}
      onClose={() => reply(false)}
      // Keep Escape from also reaching the page's own handlers (e.g. closing the project list).
      onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
      // The dialog itself is only hit outside the box, on the backdrop.
      onClick={(e) => e.target === e.currentTarget && reply(false)}
      className="m-auto w-[360px] max-w-[calc(100%-32px)] rounded-lg bg-layer-pop p-0 text-label-1 shadow-[0_4px_16px_rgb(0_0_0/0.5)] backdrop:bg-black/50"
    >
      <div className="p-5">
        <h2 id="confirm-title" className="font-medium break-words">
          {request.title}
        </h2>
        <p className="mt-1.5 text-sm text-label-2">{request.message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => reply(false)}
            className="h-8 rounded-md bg-fill-3 px-3 text-sm font-medium text-label-1 hover:bg-fill-4"
          >
            Cancel
          </button>
          <button
            type="button"
            ref={confirm}
            onClick={() => reply(true)}
            className="h-8 rounded-md bg-red-s px-3 text-sm font-medium text-white hover:brightness-110"
          >
            Delete
          </button>
        </div>
      </div>
    </dialog>
  )
}
