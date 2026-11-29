import type { NetworkSettings } from './network'
import type {
  Breakpoints,
  ControlMessage,
  DebugCommand,
  EngineName,
  RunCase,
  SourceDiagnostic,
  SourceFile,
  WorkerEvent,
} from './protocol'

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
  /** How many test cases run at once, each in its own worker. Default 1. */
  parallel?: number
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

/** One worker of a run, running one case at a time. */
interface Lane {
  index: number
  worker: Worker
  /** The run's case it's running, if any. */
  currentCase: number | null
  timer?: ReturnType<typeof setTimeout>
  /** When the timer fires; while paused, the time it had left instead. */
  deadline: number
  remaining: number | null
  /** What it last said about its diagnostics. */
  diagnostics: SourceDiagnostic[]
  done: boolean
}

type PausedEvent = Extract<WorkerEvent, { type: 'paused' }>

const diagnosticKey = (d: SourceDiagnostic) =>
  JSON.stringify([d.file, d.line, d.column, d.endLine, d.endColumn, d.severity, d.message])

/**
 * Run a submission in fresh workers, `parallel` of them, each taking the next
 * case not started yet as it finishes one. The workers are terminated when the
 * run finishes, times out or is cancelled, which also kills infinite loops.
 * Every worker stops when any case times out or a worker fails.
 */
export function startRun({
  engine,
  problem,
  files,
  cases,
  network,
  breakpoints,
  timeLimitMs,
  parallel = 1,
  onEvent,
}: RunOptions): RunHandle {
  const count = Math.max(1, Math.min(Math.floor(parallel) || 1, cases.length))
  let finished = false
  let started = 0
  /** Lanes paused at a breakpoint, oldest first. The page shows, and steps, the last. */
  const paused = new Map<Lane, PausedEvent>()

  const takeCase = () => (started < cases.length ? started++ : null)
  const send = (lane: Lane, message: ControlMessage) => {
    if (!finished && !lane.done) lane.worker.postMessage(message)
  }

  const stop = (lane: Lane) => {
    clearTimeout(lane.timer)
    lane.worker.terminate()
  }

  const finish = (event?: RunnerEvent) => {
    if (finished) return
    finished = true
    lanes.forEach(stop)
    if (event) onEvent(event)
  }

  const arm = (lane: Lane, ms: number) => {
    clearTimeout(lane.timer)
    lane.remaining = null
    lane.deadline = performance.now() + ms
    lane.timer = setTimeout(() => finish({ type: 'timeout', case: lane.currentCase, limitMs: timeLimitMs }), ms)
  }

  /** Every lane's diagnostics, without the ones they share (e.g. from compiling). */
  const diagnostics = () => {
    const seen = new Map<string, SourceDiagnostic>()
    for (const lane of lanes) for (const d of lane.diagnostics) seen.set(diagnosticKey(d), d)
    return [...seen.values()]
  }

  /** Ids are per worker; spread them out so they're unique within the run. */
  const runId = (lane: Lane, id: number) => id * count + lane.index

  const onMessage = (lane: Lane, data: WorkerEvent) => {
    switch (data.type) {
      case 'case-start':
        lane.currentCase = data.case
        arm(lane, timeLimitMs)
        return onEvent(data)
      case 'case-end':
        lane.currentCase = null
        // Until the next case starts.
        arm(lane, STARTUP_BUDGET_MS)
        onEvent(data)
        return send(lane, { type: 'next', case: takeCase() })
      // The time limit stands still while paused at a breakpoint.
      case 'paused':
        if (lane.remaining === null) {
          clearTimeout(lane.timer)
          lane.remaining = Math.max(0, lane.deadline - performance.now())
        }
        paused.delete(lane)
        paused.set(lane, data)
        return onEvent(data)
      case 'resumed': {
        if (lane.remaining !== null) arm(lane, lane.remaining)
        paused.delete(lane)
        // Another case may still be paused: show that one instead.
        const shown = [...paused.values()].at(-1)
        return onEvent(shown ?? data)
      }
      case 'diagnostics':
        lane.diagnostics = data.diagnostics
        return onEvent({ type: 'diagnostics', diagnostics: diagnostics() })
      case 'request':
      case 'incoming':
      case 'response':
        return onEvent({ ...data, id: runId(lane, data.id) })
      case 'done':
        lane.done = true
        stop(lane)
        if (lanes.every((l) => l.done)) finish(data)
        return
      case 'compile-error':
      case 'fatal':
        return finish(data)
      default:
        return onEvent(data)
    }
  }

  const lanes: Lane[] = Array.from({ length: count }, (_, index) => {
    const lane: Lane = {
      index,
      worker: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: `runner-${index}` }),
      currentCase: null,
      deadline: 0,
      remaining: null,
      diagnostics: [],
      done: false,
    }
    lane.worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
      if (!finished && !lane.done) onMessage(lane, data)
    }
    lane.worker.onerror = (e) => {
      e.preventDefault()
      finish({ type: 'crash', message: e.message || 'The runner worker crashed.' })
    }
    lane.worker.onmessageerror = () => finish({ type: 'crash', message: 'Malformed message from the runner worker.' })
    return lane
  })

  for (const lane of lanes) {
    arm(lane, STARTUP_BUDGET_MS)
    lane.worker.postMessage({ type: 'run', engine, problem, files, cases, network, breakpoints })
    send(lane, { type: 'next', case: takeCase() })
  }

  return {
    cancel: () => finish({ type: 'cancelled' }),
    debug(command) {
      const shown = [...paused.keys()].at(-1)
      if (shown) send(shown, { type: 'debug', command })
    },
    setBreakpoints: (breakpoints) => lanes.forEach((lane) => send(lane, { type: 'breakpoints', breakpoints })),
  }
}

/** `?engine=mock` switches to the fake engine for UI development. */
export function engineFromUrl(): EngineName {
  return new URLSearchParams(window.location.search).get('engine') === 'mock' ? 'mock' : 'wasm'
}
