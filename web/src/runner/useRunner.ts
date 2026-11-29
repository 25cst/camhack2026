import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { loadNetworkSettings } from './network'
import type { Breakpoints, DebugCommand } from './protocol'
import { engineFromUrl, startRun, type RunHandle, type RunOptions } from './runner'
import { initialState, reducer, toCaseIndex, type PausedAt } from './runState'

/** What a page passes to `run`; the hook fills in the engine, network settings and breakpoints. */
export type RunRequest = Omit<RunOptions, 'engine' | 'network' | 'breakpoints' | 'onEvent'> & {
  /** Indices into `cases`, in order; every case if omitted. */
  targets?: number[]
  /** Called each time the program stops at a breakpoint. */
  onPaused?(at: PausedAt): void
}

export function useRunner() {
  const [engine] = useState(engineFromUrl)
  const [state, dispatch] = useReducer(reducer, initialState)
  const handle = useRef<RunHandle | null>(null)
  const nextRunId = useRef(1)
  /** Every file's breakpoints, as the editor last reported them. */
  const breakpoints = useRef<Breakpoints>({})

  const run = useCallback(
    ({ targets, onPaused, ...options }: RunRequest) => {
      handle.current?.cancel()
      const runId = nextRunId.current++
      const started = performance.now()
      const run = targets ?? options.cases.map((_, i) => i)
      dispatch({ type: 'start', runId, cases: options.cases, targets: run })
      handle.current = startRun({
        ...options,
        cases: run.map((i) => options.cases[i]),
        engine,
        network: loadNetworkSettings(),
        breakpoints: breakpoints.current,
        onEvent: (raw) => {
          const event = toCaseIndex(raw, run)
          dispatch({ type: 'event', runId, event, elapsedMs: performance.now() - started })
          if (event.type === 'paused') onPaused?.({ case: event.case, file: event.file, line: event.line })
        },
      })
    },
    [engine],
  )

  const cancel = useCallback(() => handle.current?.cancel(), [])
  /** Continue or step, when paused at a breakpoint. */
  const debug = useCallback((command: DebugCommand) => handle.current?.debug(command), [])
  /** For the next run, and the current one if it's going. */
  const setBreakpoints = useCallback((b: Breakpoints) => {
    breakpoints.current = b
    handle.current?.setBreakpoints(b)
  }, [])

  useEffect(() => () => handle.current?.cancel(), [])

  return { state, run, cancel, debug, setBreakpoints }
}
