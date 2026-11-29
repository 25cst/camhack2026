// What the page knows about the current run, built up from the runner's
// events by `reducer`. Held by useRunner.

import type { Diagram } from '../diagram/api'
import type { CaseResult, RunCase, SourceDiagnostic } from './protocol'
import type { RunnerEvent } from './runner'

export type Verdict =
  | 'Accepted'
  | 'Wrong Answer'
  | 'Runtime Error'
  | 'Compile Error'
  | 'Time Limit Exceeded'
  | 'Finished'
  | 'Runtime Unavailable'
  | 'Internal Error'
  | 'Cancelled'

interface NetworkEntryBase {
  /** Ids are only unique within a run. */
  runId: number
  id: number
  case: number
}

/** A request the program sent with SEND. */
export interface OutgoingEntry extends NetworkEntryBase {
  direction: 'out'
  method: string
  url: string
  /** undefined while pending, null if the request failed outright. */
  status?: number | null
  body?: string
  error?: string
  durationMs?: number
}

/** A message put on a node's queue. */
export interface IncomingEntry extends NetworkEntryBase {
  direction: 'in'
  /** The file (node) it was delivered to. */
  to: string
  /** The node that sent it with node://; undefined if it's from the test case. */
  from?: string
  value: string
}

export type NetworkEntry = OutgoingEntry | IncomingEntry

/** A line a test case printed, with `print` or `debug`. */
export interface LogLine {
  stream: 'print' | 'debug'
  text: string
}

/** Where the program is stopped at a breakpoint. */
export interface PausedAt {
  case: number
  file: string
  /** 1-based; the line about to run. */
  line: number
}

/** A test case's diagram, as the problem's script left it. */
export interface CaseDiagram {
  diagram: Diagram | null
  /** Requests nodes sent to http://diagram/ so far. */
  requests: number
  error: string | null
}

export interface RunState {
  status: 'idle' | 'running' | 'done'
  runId: number
  /** Every case was run, not just some (see `targets`). */
  full: boolean
  /** The cases this run is running. The others keep what their last run left. */
  targets: number[]
  /** Each test case as it was when it last ran; null if it hasn't. */
  cases: (RunCase | null)[]
  results: (CaseResult | null)[]
  /** The cases running right now; several when they run in parallel. */
  runningCases: number[]
  verdict: Verdict | null
  /** Compile error, crash or other run-level message. */
  message: string | null
  diagnostics: SourceDiagnostic[]
  /** The network log: messages delivered and requests sent, in order. */
  requests: NetworkEntry[]
  /** Per test case, its oldest entries dropped from the log to keep it short. */
  requestsDropped: Record<number, number>
  /** Per test case; missing until the case starts (or if there's no diagram). */
  diagrams: Record<number, CaseDiagram>
  /** What each case printed, as it ran; missing until it prints. */
  logs: Record<number, LogLine[]>
  /** Set while stopped at a breakpoint. */
  paused: PausedAt | null
  elapsedMs: number
}

export const initialState: RunState = {
  status: 'idle',
  runId: 0,
  full: true,
  targets: [],
  cases: [],
  results: [],
  runningCases: [],
  verdict: null,
  message: null,
  diagnostics: [],
  requests: [],
  requestsDropped: {},
  diagrams: {},
  logs: {},
  paused: null,
  elapsedMs: 0,
}

export type RunAction =
  | { type: 'start'; runId: number; cases: RunCase[]; targets: number[] }
  /** Several at once, so a chatty program doesn't re-render the page for each. */
  | { type: 'events'; runId: number; events: RunnerEvent[]; elapsedMs: number }

/**
 * Network log entries kept per test case, the latest. A playground run can go
 * on for ever, and the log is redrawn as it grows.
 */
const MAX_NETWORK_ENTRIES = 1000

/** Drop each case's oldest entries past MAX_NETWORK_ENTRIES. */
function trimNetwork(state: RunState): RunState {
  const counts: Record<number, number> = {}
  for (const r of state.requests) counts[r.case] = (counts[r.case] ?? 0) + 1
  const excess = Object.entries(counts).filter(([, n]) => n > MAX_NETWORK_ENTRIES)
  if (excess.length === 0) return state
  const toDrop: Record<number, number> = Object.fromEntries(excess.map(([c, n]) => [c, n - MAX_NETWORK_ENTRIES]))
  const requestsDropped = { ...state.requestsDropped }
  for (const [c, n] of Object.entries(toDrop)) requestsDropped[Number(c)] = (requestsDropped[Number(c)] ?? 0) + n
  const requests = state.requests.filter((r) => !(toDrop[r.case] > 0 && toDrop[r.case]--))
  return { ...state, requests, requestsDropped }
}

/** A case that ran past the time limit ends with this error (see runner.ts). */
export const timedOut = (r: CaseResult | null) => r?.status === 'error' && !!r.error?.startsWith('Time Limit Exceeded')

function verdictFromResults(results: (CaseResult | null)[]): { verdict: Verdict; message: string | null } {
  if (results.some(timedOut)) return { verdict: 'Time Limit Exceeded', message: null }
  const errored = results.find((r) => r?.status === 'error')
  if (errored) return { verdict: 'Runtime Error', message: errored.error ?? null }
  if (results.some((r) => r?.status === 'failed')) return { verdict: 'Wrong Answer', message: null }
  if (results.length > 0 && results.every((r) => r?.status === 'passed')) return { verdict: 'Accepted', message: null }
  return { verdict: 'Finished', message: null }
}

export function reducer(state: RunState, action: RunAction): RunState {
  if (action.type === 'start') {
    const { runId, cases, targets } = action
    const full = targets.length === cases.length
    const rerun = new Set(targets)
    // Rerunning some cases keeps the others' results, requests and diagrams.
    const prev = full ? initialState : state
    return {
      ...initialState,
      status: 'running',
      runId,
      full,
      targets,
      cases: cases.map((c, i) => (rerun.has(i) ? c : (prev.cases[i] ?? null))),
      results: cases.map((_, i) => (rerun.has(i) ? null : (prev.results[i] ?? null))),
      requests: prev.requests.filter((r) => !rerun.has(r.case)),
      requestsDropped: Object.fromEntries(Object.entries(prev.requestsDropped).filter(([c]) => !rerun.has(Number(c)))),
      diagrams: Object.fromEntries(Object.entries(prev.diagrams).filter(([c]) => !rerun.has(Number(c)))),
      logs: Object.fromEntries(Object.entries(prev.logs).filter(([c]) => !rerun.has(Number(c)))),
    }
  }
  if (action.runId !== state.runId) return state
  let next = state
  for (const event of action.events) next = applyEvent(next, event, action.elapsedMs)
  return trimNetwork(next)
}

function applyEvent(state: RunState, event: RunnerEvent, elapsedMs: number): RunState {
  if (state.status !== 'running') return state
  const done = (verdict: Verdict, message: string | null): RunState => ({
    ...state,
    status: 'done',
    runningCases: [],
    paused: null,
    verdict,
    message,
    elapsedMs,
  })

  switch (event.type) {
    case 'diagnostics':
      return { ...state, diagnostics: event.diagnostics }
    case 'case-start':
      return { ...state, runningCases: [...state.runningCases, event.case] }
    case 'case-end': {
      const results = state.results.slice()
      results[event.case] = event.result
      return {
        ...state,
        results,
        runningCases: state.runningCases.filter((c) => c !== event.case),
        // Another case running alongside may be the one paused.
        paused: state.paused?.case === event.case ? null : state.paused,
      }
    }
    case 'output': {
      const line = { stream: event.stream, text: event.text }
      return { ...state, logs: { ...state.logs, [event.case]: [...(state.logs[event.case] ?? []), line] } }
    }
    case 'paused':
      return { ...state, paused: { case: event.case, file: event.file, line: event.line } }
    case 'resumed':
      return { ...state, paused: null }
    case 'diagram':
      return {
        ...state,
        diagrams: { ...state.diagrams, [event.case]: { diagram: event.diagram, requests: event.requests, error: null } },
      }
    case 'diagram-error': {
      const previous = state.diagrams[event.case]
      return {
        ...state,
        diagrams: {
          ...state.diagrams,
          [event.case]: { diagram: previous?.diagram ?? null, requests: previous?.requests ?? 0, error: event.message },
        },
      }
    }
    case 'request':
      return {
        ...state,
        requests: [
          ...state.requests,
          { runId: state.runId, id: event.id, case: event.case, direction: 'out', method: event.method, url: event.url },
        ],
      }
    case 'incoming':
      return {
        ...state,
        requests: [
          ...state.requests,
          {
            runId: state.runId,
            id: event.id,
            case: event.case,
            direction: 'in',
            to: event.to,
            from: event.from,
            value: event.value,
          },
        ],
      }
    case 'response':
      return {
        ...state,
        requests: state.requests.map((r) =>
          r.direction === 'out' && r.runId === state.runId && r.id === event.id
            ? { ...r, status: event.status, body: event.body, error: event.error, durationMs: event.durationMs }
            : r,
        ),
      }
    case 'done': {
      const { verdict, message } = verdictFromResults(state.results)
      return done(verdict, message)
    }
    case 'compile-error':
      return done('Compile Error', event.message)
    case 'fatal':
      return done(event.reason === 'unavailable' ? 'Runtime Unavailable' : 'Internal Error', event.message)
    case 'crash':
      return done('Internal Error', event.message)
    case 'cancelled':
      return done('Cancelled', null)
    case 'timeout':
      return done('Time Limit Exceeded', null)
  }
}

/** The worker numbers the cases it was given; map them back to the test case list. */
export function toCaseIndex(event: RunnerEvent, targets: number[]): RunnerEvent {
  if (!('case' in event) || event.case === null || event.case < 0) return event
  return { ...event, case: targets[event.case] } as RunnerEvent
}
