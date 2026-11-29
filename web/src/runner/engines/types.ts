import type { SourceDiagnostic, SourceFile } from '../protocol'

export interface CompileResult {
  /** Engine-specific handle passed back to runCase; null if compilation failed. */
  program: unknown
  diagnostics: SourceDiagnostic[]
  /** Set when the source can't be run; shown as "Compile Error". */
  error?: string
}

/** How the worker drives a program paused at a breakpoint. */
export interface DebugControls {
  setBreakpoints(lines: number[]): void
  resume(): void
  step(): void
}

export interface RunContext {
  /**
   * Which file is running, if the engine knows. Requests to the diagram
   * (any fetch to http://diagram/...) are attributed to it.
   */
  setNode(file: string | null): void
  /** Lines (1-based) to pause at in `file`, when the engine supports breakpoints. */
  breakpoints(file: string): number[]
  /** The program now running in `file` can be paused with these, or null once it ends. */
  attach(file: string, controls: DebugControls | null): void
  /** Paused before running `line` (1-based) of `file`, or running again (null). */
  paused(file: string, line: number | null): void
  /** A message from the test case was put on `file`'s queue, for the network log. */
  incoming(file: string, value: string): void
  /**
   * While the case runs, `node://<name>/<value>` requests go to `deliver`,
   * which puts `value` on that node's queue and returns its file, or null if
   * there's no such node. Null when the case ends.
   */
  serveNodes(deliver: ((name: string, value: bigint) => string | null) | null): void
  /** A line the program printed. Only `print` lines count as output. */
  output(stream: 'print' | 'debug', text: string): void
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
  /** The program is every file together; diagnostics name the file they're in. */
  compile(files: SourceFile[]): Promise<CompileResult>
  /**
   * Run one test case and return its output: what it printed with `print`.
   * Throw to report a runtime error.
   */
  runCase(program: unknown, inputs: Record<string, string>, context: RunContext): Promise<string>
}

/** Thrown by runCase when the program fails; `diagnostic` marks where, if known. */
export class ProgramError extends Error {
  name = 'ProgramError'
  readonly diagnostic?: SourceDiagnostic
  constructor(message: string, diagnostic?: SourceDiagnostic) {
    super(message)
    this.diagnostic = diagnostic
  }
}

/** Thrown when the engine can't run anything at all (e.g. wasm not built). */
export class EngineUnavailableError extends Error {
  name = 'EngineUnavailableError'
}
