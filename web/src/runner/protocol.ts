// Message protocol between the page and the runner worker.
//
// One worker is spawned per run and terminated afterwards, so every run gets
// a clean runtime and a hung program can always be killed (see runner.ts).

import type { NetworkSettings } from './network'

/** Which engine the worker should use. `wasm` is the real runtime. */
export type EngineName = 'wasm' | 'mock'

export interface RunCase {
  inputs: Record<string, string>
  /** null for custom test cases the user added: no verdict, just output. */
  expected: string | null
}

/** page → worker */
export interface RunRequest {
  type: 'run'
  engine: EngineName
  source: string
  cases: RunCase[]
  network: NetworkSettings
}

/** A problem in the source. Lines and columns are 1-based. */
export interface SourceDiagnostic {
  severity: 'error' | 'warning' | 'info'
  message: string
  line: number
  /** Omit to mark the whole line. */
  column?: number
  endLine?: number
  endColumn?: number
}

export type CaseStatus = 'passed' | 'failed' | 'error' | 'finished'

export interface CaseResult {
  /** `finished` = ran fine but there was no expected output to compare to. */
  status: CaseStatus
  output: string | null
  error?: string
  runtimeMs: number
}

/** worker → page */
export type WorkerEvent =
  | { type: 'diagnostics'; diagnostics: SourceDiagnostic[] }
  /** The program failed to parse; no test cases are run. */
  | { type: 'compile-error'; message: string }
  | { type: 'case-start'; case: number }
  | { type: 'case-end'; case: number; result: CaseResult }
  | { type: 'request'; case: number; id: number; method: string; url: string }
  | {
      type: 'response'
      id: number
      status: number | null
      body?: string
      error?: string
      durationMs: number
    }
  | { type: 'done' }
  /** The run couldn't happen at all, e.g. the wasm runtime isn't built yet. */
  | { type: 'fatal'; reason: 'unavailable' | 'internal'; message: string }
