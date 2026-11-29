// Message protocol between the page and the runner worker.
//
// A run spawns one worker per test case it runs at once, and terminates them
// afterwards, so every run gets a clean runtime and a hung program can always
// be killed (see runner.ts). Each worker is given every case, then told which
// one to run next as it finishes the last.

import type { Diagram } from '../diagram/api'
import type { NetworkSettings } from './network'

/** Which engine the worker should use. `wasm` is the real runtime. */
export type EngineName = 'wasm' | 'mock'

/** One editor tab. The program is made of all of them. */
export interface SourceFile {
  /** Path relative to the problem's starter/ folder, e.g. `node-0.echo`. */
  name: string
  content: string
}

export interface RunCase {
  inputs: Record<string, string>
  /** Lines it should print; null for custom test cases the user added: no verdict, just output. */
  expected: string[] | null
}

/** 1-based lines to pause at, by file name. */
export type Breakpoints = Record<string, number[]>

/** page → worker */
export interface RunRequest {
  type: 'run'
  engine: EngineName
  /** Problem slug, or `playground/<slug>`, for loading its diagram script. */
  problem: string
  files: SourceFile[]
  cases: RunCase[]
  network: NetworkSettings
  breakpoints: Breakpoints
}

/** page → worker, while paused at a breakpoint. */
export type DebugCommand = 'continue' | 'step'

/** page → worker, during a run. */
export type ControlMessage =
  /** Run `cases[case]` next, after any before it; null: no more, finish with `done`. */
  | { type: 'next'; case: number | null }
  | { type: 'debug'; command: DebugCommand }
  /** The breakpoints changed; they apply from the next statement. */
  | { type: 'breakpoints'; breakpoints: Breakpoints }

export type PageMessage = RunRequest | ControlMessage

/** A problem in the source. Lines and columns are 1-based. */
export interface SourceDiagnostic {
  /** Name of the SourceFile it belongs to. */
  file: string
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
  /** A line the program printed: `print` is judged, `debug` is not. */
  | { type: 'output'; case: number; stream: 'print' | 'debug'; text: string }
  /** Stopped at a breakpoint, before running `line` of `file`. */
  | { type: 'paused'; case: number; file: string; line: number }
  | { type: 'resumed'; case: number }
  | { type: 'case-end'; case: number; result: CaseResult }
  /**
   * The diagram as the problem's script left it: after laying out the case,
   * and after each request a node sent to http://diagram/.
   */
  | { type: 'diagram'; case: number; diagram: Diagram; requests: number }
  /** The diagram script threw; requests to it fail from here on in this case. */
  | { type: 'diagram-error'; case: number; message: string }
  /**
   * A message put on node `to`'s queue: from the test case, or from node
   * `from` with node://. Shares ids with requests.
   */
  | { type: 'incoming'; case: number; id: number; to: string; from?: string; value: string }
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
