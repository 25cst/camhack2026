import { useEffect } from 'react'
import type { DebugCommand } from '../runner/protocol'

/** While paused at a breakpoint, F8 continues and F10 steps, as in browser devtools. */
export function useDebugKeys(paused: boolean, debug: (command: DebugCommand) => void) {
  useEffect(() => {
    if (!paused) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F8' && e.key !== 'F10') return
      e.preventDefault()
      debug(e.key === 'F8' ? 'continue' : 'step')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, debug])
}
