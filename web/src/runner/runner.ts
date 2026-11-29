import type { NetworkSettings } from './network'
import type { Breakpoints, ControlMessage, DebugCommand, EngineName, RunCase, SourceFile, WorkerEvent } from './protocol'

export type RunnerEvent =
  | WorkerEvent
  /** The page killed the worker because a case ran past the time limit. */
  | { type: 'timeout'; case: number | null; limitMs: number }
  | { type: 'cancelled' }
  /** The worker itself failed (script error, wasm failed to load, ...). */
  | { type: 'crash'; message: string }

export interface RunOptions {
  engine: EngineName
  problem: string
  files: SourceFile[]
  cases: RunCase[]
  network: NetworkSettings
  breakpoints: Breakpoints
  /** Per test case, not counting time paused at breakpoints. */
  timeLimitMs: number
  onEvent: (event: RunnerEvent) => void
}

export interface RunHandle {
  cancel(): void
  /** Continue or step from a breakpoint. */
  debug(command: DebugCommand): void
  setBreakpoints(breakpoints: Breakpoints): void
}

/** Budget for spawning the worker, loading the engine and compiling. */
const STARTUP_BUDGET_MS = 10_000

const TERMINAL = new Set<RunnerEvent['type']>(['done', 'fatal', 'compile-error'])

/**
 * Run a submission in a fresh worker. The worker is terminated when the run
 * finishes, times out or is cancelled, which also kills infinite loops.
 */
export function startRun({
  engine,
  problem,
  files,
  cases,
  network,
  breakpoints,
  timeLimitMs,
  onEvent,
}: RunOptions): RunHandle {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'runner' })
  let finished = false
  let currentCase: number | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  /** When the timer fires; while paused, the time it had left instead. */
  let deadline = 0
  let remaining: number | null = null

  const finish = (event?: RunnerEvent) => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    worker.terminate()
    if (event) onEvent(event)
  }

  const arm = (ms: number, limitMs: number) => {
    clearTimeout(timer)
    remaining = null
    deadline = performance.now() + ms
    timer = setTimeout(() => finish({ type: 'timeout', case: currentCase, limitMs }), ms)
  }

  worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
    if (finished) return
    if (data.type === 'case-start') {
      currentCase = data.case
      arm(timeLimitMs, timeLimitMs)
    }
    // The time limit stands still while paused at a breakpoint.
    if (data.type === 'paused' && remaining === null) {
      clearTimeout(timer)
      remaining = Math.max(0, deadline - performance.now())
    }
    if (data.type === 'resumed' && remaining !== null) arm(remaining, timeLimitMs)
    onEvent(data)
    if (TERMINAL.has(data.type)) finish()
  }
  worker.onerror = (e) => {
    e.preventDefault()
    finish({ type: 'crash', message: e.message || 'The runner worker crashed.' })
  }
  worker.onmessageerror = () => finish({ type: 'crash', message: 'Malformed message from the runner worker.' })

  arm(STARTUP_BUDGET_MS, timeLimitMs)
  worker.postMessage({ type: 'run', engine, problem, files, cases, network, breakpoints })

  const control = (message: ControlMessage) => {
    if (!finished) worker.postMessage(message)
  }
  return {
    cancel: () => finish({ type: 'cancelled' }),
    debug: (command) => control({ type: 'debug', command }),
    setBreakpoints: (breakpoints) => control({ type: 'breakpoints', breakpoints }),
  }
}

/** `?engine=mock` switches to the fake engine for UI development. */
export function engineFromUrl(): EngineName {
  return new URLSearchParams(window.location.search).get('engine') === 'mock' ? 'mock' : 'wasm'
}
