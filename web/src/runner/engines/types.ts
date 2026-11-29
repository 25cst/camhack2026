import type { SourceDiagnostic } from '../protocol'

export interface CompileResult {
  /** Engine-specific handle passed back to runCase; null if compilation failed. */
  program: unknown
  diagnostics: SourceDiagnostic[]
  /** Set when the source can't be run; shown as "Compile Error". */
  error?: string
}

/**
 * Runs inside the worker. Everything an engine does is allowed to block or
 * hang: the page enforces time limits by terminating the worker.
 */
export interface Engine {
  /**
   * Load anything the engine needs (e.g. the wasm binary). Called before the
   * worker wraps `fetch`, so these downloads skip the fake network and the log.
   */
  init?(): Promise<void>
  compile(source: string): Promise<CompileResult>
  /** Run one test case and return its output. Throw to report a runtime error. */
  runCase(program: unknown, inputs: Record<string, string>): Promise<string>
  /**
   * Answer the program's HTTP requests locally, overriding the network
   * settings. Requests still show up in the network log.
   */
  fakeFetch?: (request: Request) => Promise<Response>
}

/** Thrown when the engine can't run anything at all (e.g. wasm not built). */
export class EngineUnavailableError extends Error {
  name = 'EngineUnavailableError'
}
