import type { NetworkSettings } from './network'
import type { EngineName, RunCase, SourceFile, WorkerEvent } from './protocol'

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
  /** Per test case. */
  timeLimitMs: number
  onEvent: (event: RunnerEvent) => void
}

export interface RunHandle {
  cancel(): void
}

/** Budget for spawning the worker, loading the engine and compiling. */
const STARTUP_BUDGET_MS = 10_000

const TERMINAL = new Set<RunnerEvent['type']>(['done', 'fatal', 'compile-error'])

/**
 * Run a submission in a fresh worker. The worker is terminated when the run
 * finishes, times out or is cancelled, which also kills infinite loops.
 */
export function startRun({ engine, problem, files, cases, network, timeLimitMs, onEvent }: RunOptions): RunHandle {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'runner' })
  let finished = false
  let currentCase: number | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const finish = (event?: RunnerEvent) => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    worker.terminate()
    if (event) onEvent(event)
  }

  const arm = (ms: number, limitMs: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => finish({ type: 'timeout', case: currentCase, limitMs }), ms)
  }

  worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
    if (finished) return
    if (data.type === 'case-start') {
      currentCase = data.case
      arm(timeLimitMs, timeLimitMs)
    }
    onEvent(data)
    if (TERMINAL.has(data.type)) finish()
  }
  worker.onerror = (e) => {
    e.preventDefault()
    finish({ type: 'crash', message: e.message || 'The runner worker crashed.' })
  }
  worker.onmessageerror = () => finish({ type: 'crash', message: 'Malformed message from the runner worker.' })

  arm(STARTUP_BUDGET_MS, timeLimitMs)
  worker.postMessage({ type: 'run', engine, problem, files, cases, network })

  return { cancel: () => finish({ type: 'cancelled' }) }
}

/** `?engine=mock` switches to the fake engine for UI development. */
export function engineFromUrl(): EngineName {
  return new URLSearchParams(window.location.search).get('engine') === 'mock' ? 'mock' : 'wasm'
}
