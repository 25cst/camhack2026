import type { CaseResult } from '../runner/protocol'
import type { RunState } from '../runner/useRunner'

export type CaseInputs = Record<string, string>

/** What the last run says about one of the current test cases. */
export interface CaseRun {
  /** null until the case finishes (or if the run stopped before it). */
  result: CaseResult | null
  running: boolean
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
  return { result: run.results[index] ?? null, running: run.runningCase === index }
}
