import { useSyncExternalStore } from 'react'

// Asks before deleting something, in a dialog in the app's style in place of
// window.confirm. One <ConfirmDialog /> at the root shows the question.

export interface ConfirmRequest {
  title: string
  message: string
  resolve(ok: boolean): void
}

let current: ConfirmRequest | null = null
const listeners = new Set<() => void>()

function show(request: ConfirmRequest | null) {
  current = request
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Asks before deleting something for good; resolves true if the player confirms. */
export function confirmDelete(title: string, message = "This can't be undone."): Promise<boolean> {
  current?.resolve(false)
  return new Promise((resolve) => show({ title, message, resolve }))
}

/** The question being asked, if any. */
export const useConfirmRequest = () => useSyncExternalStore(subscribe, () => current)

/** Answers `request`, unless it has already been answered or replaced. */
export function answer(request: ConfirmRequest, ok: boolean) {
  if (current !== request) return
  show(null)
  request.resolve(ok)
}
