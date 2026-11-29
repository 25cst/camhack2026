import type { CaseResult } from '../runner/protocol'
import type { LogLine, PausedAt, RunState } from '../runner/useRunner'

export type CaseInputs = Record<string, string>

/** What the last run says about one of the current test cases. */
export interface CaseRun {
  /** null until the case finishes (or if the run stopped before it). */
  result: CaseResult | null
  running: boolean
  /** In the current run, but not started yet. */
  queued: boolean
  /** Set while it's stopped at a breakpoint. */
  paused: PausedAt | null
  /** What it printed so far. */
  log: LogLine[]
}

function sameInputs(a: CaseInputs, b: CaseInputs): boolean {
  const params = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...params].every((p) => (a[p] ?? '') === (b[p] ?? ''))
}

/**
 * The last run's view of case `index`, or null if it wasn't in that run or
 * its inputs have been edited since (so stale results never show).
 */
export function caseRun(run: RunState, index: number, inputs: CaseInputs | undefined): CaseRun | null {
  const ran = run.cases[index]
  if (run.status === 'idle' || !ran || !inputs || !sameInputs(ran.inputs, inputs)) return null
  const result = run.results[index] ?? null
  const running = run.runningCases.includes(index)
  const queued = run.status === 'running' && run.targets.includes(index) && !running && !result
  const paused = run.paused?.case === index ? run.paused : null
  return { result, running, queued, paused, log: run.logs[index] ?? [] }
}
