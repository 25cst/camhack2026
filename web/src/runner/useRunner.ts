import { useCallback, useEffect, useReducer, useRef } from 'react'
import type { Diagram } from '../diagram/api'
import type { CaseResult, EngineName, RunCase, SourceDiagnostic } from './protocol'
import { startRun, type RunHandle, type RunnerEvent, type RunOptions } from './runner'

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

export interface NetworkEntry {
  id: number
  case: number
  method: string
  url: string
  /** undefined while pending, null if the request failed outright. */
  status?: number | null
  body?: string
  error?: string
  durationMs?: number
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
  /** The test cases as they were when Run was pressed. */
  cases: RunCase[]
  results: (CaseResult | null)[]
  runningCase: number | null
  verdict: Verdict | null
  /** Compile error, crash or other run-level message. */
  message: string | null
  diagnostics: SourceDiagnostic[]
  requests: NetworkEntry[]
  /** Per test case; missing until the case starts (or if there's no diagram). */
  diagrams: Record<number, CaseDiagram>
  elapsedMs: number
}

const initialState: RunState = {
  status: 'idle',
  runId: 0,
  cases: [],
  results: [],
  runningCase: null,
  verdict: null,
  message: null,
  diagnostics: [],
  requests: [],
  diagrams: {},
  elapsedMs: 0,
}

type Action =
  | { type: 'start'; runId: number; cases: RunCase[] }
  | { type: 'event'; runId: number; event: RunnerEvent; elapsedMs: number }

function verdictFromResults(results: (CaseResult | null)[]): { verdict: Verdict; message: string | null } {
  const errored = results.find((r) => r?.status === 'error')
  if (errored) return { verdict: 'Runtime Error', message: errored.error ?? null }
  if (results.some((r) => r?.status === 'failed')) return { verdict: 'Wrong Answer', message: null }
  if (results.length > 0 && results.every((r) => r?.status === 'passed')) return { verdict: 'Accepted', message: null }
  return { verdict: 'Finished', message: null }
}

function reducer(state: RunState, action: Action): RunState {
  if (action.type === 'start') {
    return {
      ...initialState,
      status: 'running',
      runId: action.runId,
      cases: action.cases,
      results: action.cases.map(() => null),
    }
  }
  if (action.runId !== state.runId || state.status !== 'running') return state

  const event = action.event
  const done = (verdict: Verdict, message: string | null, extra: Partial<RunState> = {}): RunState => ({
    ...state,
    ...extra,
    status: 'done',
    runningCase: null,
    verdict,
    message,
    elapsedMs: action.elapsedMs,
  })

  switch (event.type) {
    case 'diagnostics':
      return { ...state, diagnostics: event.diagnostics }
    case 'case-start':
      return { ...state, runningCase: event.case }
    case 'case-end': {
      const results = state.results.slice()
      results[event.case] = event.result
      return { ...state, results }
    }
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
        requests: [...state.requests, { id: event.id, case: event.case, method: event.method, url: event.url }],
      }
    case 'response':
      return {
        ...state,
        requests: state.requests.map((r) =>
          r.id === event.id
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
    case 'timeout': {
      const results = state.results.slice()
      if (event.case !== null) {
        results[event.case] = {
          status: 'error',
          output: null,
          error: `Time Limit Exceeded (${event.limitMs} ms)`,
          runtimeMs: event.limitMs,
        }
      }
      return done('Time Limit Exceeded', null, { results })
    }
  }
}

export function useRunner(engine: EngineName) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const handle = useRef<RunHandle | null>(null)
  const nextRunId = useRef(1)

  const run = useCallback(
    (options: Omit<RunOptions, 'engine' | 'onEvent'>) => {
      handle.current?.cancel()
      const runId = nextRunId.current++
      const started = performance.now()
      dispatch({ type: 'start', runId, cases: options.cases })
      handle.current = startRun({
        ...options,
        engine,
        onEvent: (event) => dispatch({ type: 'event', runId, event, elapsedMs: performance.now() - started }),
      })
    },
    [engine],
  )

  const cancel = useCallback(() => handle.current?.cancel(), [])

  useEffect(() => () => handle.current?.cancel(), [])

  return { state, run, cancel }
}
