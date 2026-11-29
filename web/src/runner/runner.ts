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
  /**
   * The page killed the worker because it hung outside a case (loading,
   * compiling). A case that runs past the time limit just ends with an error.
   */
  | { type: 'timeout'; case: null; limitMs: number }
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
  /** null once it has nothing left to run. */
  worker: Worker | null
  /** The run's case it's running, if any. */
  currentCase: number | null
  timer?: ReturnType<typeof setTimeout>
  /** When the timer fires; while paused, the time it had left instead. */
  deadline: number
  remaining: number | null
  /** What it last said about its diagnostics. */
  diagnostics: SourceDiagnostic[]
  /** Added to its network ids, so a replacement worker's don't clash with the last one's. */
  idBase: number
  maxId: number
  done: boolean
}

type PausedEvent = Extract<WorkerEvent, { type: 'paused' }>

const diagnosticKey = (d: SourceDiagnostic) =>
  JSON.stringify([d.file, d.line, d.column, d.endLine, d.endColumn, d.severity, d.message])

/**
 * Run a submission in fresh workers, `parallel` of them, each taking the next
 * case not started yet as it finishes one. A case that runs past the time limit
 * ends with an error and its worker is replaced, which also kills infinite
 * loops; the other cases carry on. Every worker stops when the run finishes, is
 * cancelled or a worker fails.
 *
 * Several cases can be paused at breakpoints at once. The page is shown one,
 * the focused case, and steps it until it ends; then the one that paused
 * earliest of the rest.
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
  /** Lanes paused at a breakpoint, oldest first. */
  const paused = new Map<Lane, PausedEvent>()
  /** The lane whose case the page shows paused, until that case ends. */
  let focused: Lane | null = null
  /** Diagnostics from workers that were replaced, e.g. runtime errors they found. */
  const retired: SourceDiagnostic[] = []

  const takeCase = () => (started < cases.length ? started++ : null)
  const send = (lane: Lane, message: ControlMessage) => {
    if (!finished && !lane.done) lane.worker?.postMessage(message)
  }

  const stop = (lane: Lane) => {
    clearTimeout(lane.timer)
    lane.worker?.terminate()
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
    lane.timer = setTimeout(() => timedOut(lane), ms)
  }

  /** Once the focused case ends, show the case that has been paused longest. */
  const refocus = () => {
    focused = paused.keys().next().value ?? null
    if (focused) onEvent(paused.get(focused)!)
  }

  /** The lane's case is over; give it the next one, or finish if there's none left. */
  const advance = (lane: Lane) => {
    const next = takeCase()
    if (next !== null || lane.worker) {
      arm(lane, STARTUP_BUDGET_MS)
      return send(lane, { type: 'next', case: next })
    }
    lane.done = true
    if (lanes.every((l) => l.done)) finish({ type: 'done' })
  }

  /** A case ran past the time limit: it fails, and the lane goes on in a new worker. */
  const timedOut = (lane: Lane) => {
    const i = lane.currentCase
    if (i === null) return finish({ type: 'timeout', case: null, limitMs: timeLimitMs })
    stop(lane)
    retired.push(...lane.diagnostics)
    lane.diagnostics = []
    lane.idBase += lane.maxId
    lane.maxId = 0
    lane.currentCase = null
    paused.delete(lane)
    onEvent({
      type: 'case-end',
      case: i,
      result: { status: 'error', output: null, error: `Time Limit Exceeded (${timeLimitMs} ms)`, runtimeMs: timeLimitMs },
    })
    if (focused === lane) refocus()
    lane.worker = started < cases.length ? spawn(lane) : null
    advance(lane)
  }

  /** Every lane's diagnostics, without the ones they share (e.g. from compiling). */
  const diagnostics = () => {
    const seen = new Map<string, SourceDiagnostic>()
    for (const d of [...retired, ...lanes.flatMap((lane) => lane.diagnostics)]) seen.set(diagnosticKey(d), d)
    return [...seen.values()]
  }

  /** Ids are per worker; spread them out so they're unique within the run. */
  const runId = (lane: Lane, id: number) => {
    lane.maxId = Math.max(lane.maxId, id)
    return (lane.idBase + id) * count + lane.index
  }

  const onMessage = (lane: Lane, data: WorkerEvent) => {
    switch (data.type) {
      case 'case-start':
        lane.currentCase = data.case
        arm(lane, timeLimitMs)
        return onEvent(data)
      case 'case-end':
        lane.currentCase = null
        paused.delete(lane)
        onEvent(data)
        if (focused === lane) refocus()
        return advance(lane)
      // The time limit stands still while paused at a breakpoint.
      case 'paused':
        if (lane.remaining === null) {
          clearTimeout(lane.timer)
          lane.remaining = Math.max(0, lane.deadline - performance.now())
        }
        // Paused again keeps its place in the queue.
        paused.set(lane, data)
        focused ??= lane
        // The others wait, unseen, until the focused case ends.
        if (focused === lane) onEvent(data)
        return
      case 'resumed':
        if (lane.remaining !== null) arm(lane, lane.remaining)
        paused.delete(lane)
        if (focused === lane) onEvent(data)
        return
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

  /** A worker for `lane`, told to compile the program; then it waits for a case. */
  const spawn = (lane: Lane) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: `runner-${lane.index}` })
    // A replaced worker may have messages still on their way.
    const current = () => !finished && !lane.done && lane.worker === worker
    worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
      if (current()) onMessage(lane, data)
    }
    worker.onerror = (e) => {
      e.preventDefault()
      if (current()) finish({ type: 'crash', message: e.message || 'The runner worker crashed.' })
    }
    worker.onmessageerror = () => {
      if (current()) finish({ type: 'crash', message: 'Malformed message from the runner worker.' })
    }
    worker.postMessage({ type: 'run', engine, problem, files, cases, network, breakpoints })
    return worker
  }

  const lanes: Lane[] = Array.from({ length: count }, (_, index) => ({
    index,
    worker: null,
    currentCase: null,
    deadline: 0,
    remaining: null,
    diagnostics: [],
    idBase: 0,
    maxId: 0,
    done: false,
  }))

  for (const lane of lanes) {
    lane.worker = spawn(lane)
    advance(lane)
  }

  return {
    cancel: () => finish({ type: 'cancelled' }),
    debug(command) {
      if (focused && paused.has(focused)) send(focused, { type: 'debug', command })
    },
    setBreakpoints(b) {
      breakpoints = b
      lanes.forEach((lane) => send(lane, { type: 'breakpoints', breakpoints: b }))
    },
  }
}

/** `?engine=mock` switches to the fake engine for UI development. */
export function engineFromUrl(): EngineName {
  return new URLSearchParams(window.location.search).get('engine') === 'mock' ? 'mock' : 'wasm'
}
