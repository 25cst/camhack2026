// Loads the Rust runtime compiled to wasm (`npm run build:wasm` → runtime/pkg).
// Used by the wasm engine inside the runner worker, and by the editor on the
// main thread to check syntax as you type.

import type { SourceDiagnostic, SourceFile } from './protocol'

/** The parts of runtime/pkg/runtime.js used here. */
export interface ParseError {
  /** Offsets in Unicode code points, `end` exclusive. */
  start: number
  end: number
  /** `{:?}` of parser::ErrorCat, e.g. `AstError(ExpectedToken(RBrace))`. */
  readonly message: string
}
/** An error from running a program. */
export interface RuntimeError {
  /** 1-based, or undefined if the error isn't tied to a line. */
  readonly line: number | undefined
  /** `{:?}` of executor::ExecutorError, e.g. `ProcedureNotFound(StringChunk("x"))`. */
  readonly message: string
  free(): void
}
/** One run of one program, which can pause at breakpoints. Lines are 1-based. */
export interface Session {
  /** Can be called while running. */
  set_breakpoints(lines: Uint32Array | number[]): void
  /** Continue from a breakpoint. */
  resume(): void
  /** Continue from a breakpoint and pause again before the next statement. */
  step(): void
  /**
   * Resolves when the program ends; rejects with a RuntimeError if it fails,
   * or a string if it can't run. Call once.
   */
  run(messages: BigInt64Array): Promise<void>
  /** Put a message on the program's queue, e.g. one from another node. */
  deliver(value: bigint): void
  /** Keep the program waiting for messages, even with none on the way, until `release`. */
  hold(): void
  release(): void
  /** Messages on the way or queued, counting each `hold`. Just the holds = idle. */
  pending(): number
  free(): void
}
export interface RuntimeModule {
  default(): Promise<unknown>
  /** Throws a ParseError. */
  check(source: string): void
  /** 1-based lines where a statement starts, ascending. Throws a ParseError. */
  statement_lines(source: string): Uint32Array
  /** Where every session's printed lines go, with the node that printed them; null drops them. */
  set_output(onOutput: ((stream: 'print' | 'debug', text: string, node: string | null) => void) | null): void
  /** Parses `source`, node `node`'s program (its requests carry an x-node header); throws a ParseError. */
  Session: new (
    source: string,
    node: string,
    /** Paused before running `line`, or (null) running again. */
    onPause: (line: number | null) => void,
  ) => Session
  ParseError: abstract new (...args: never[]) => ParseError
  RuntimeError: abstract new (...args: never[]) => RuntimeError
}

/** Thrown when runtime/pkg hasn't been built. */
export class RuntimeMissingError extends Error {
  name = 'RuntimeMissingError'
  constructor() {
    super('The runtime has not been compiled to WebAssembly yet. Run `npm run build:wasm` in web/.')
  }
}

// A glob rather than a plain import so the site still builds without runtime/pkg.
const pkg = import.meta.glob<RuntimeModule>('../../../runtime/pkg/runtime.js')

let loaded: Promise<RuntimeModule> | undefined

export function loadRuntime(): Promise<RuntimeModule> {
  loaded ??= (async () => {
    const load = Object.values(pkg)[0]
    if (!load) throw new RuntimeMissingError()
    const mod = await load()
    await mod.default()
    return mod
  })()
  return loaded
}

// ---------------------------------------------------------------- errors
// The runtime reports errors as `{:?}` of its Rust error types. These turn the
// common ones into readable text and fall back to the raw string.

const PARSE_ERRORS: Record<string, string> = {
  InvalidToken: 'Invalid character',
  NonTermString: 'Unterminated string',
  InvalidInt: 'Number out of range',
  ExpectedProc: 'Expected a procedure name',
  ExpectedIdent: 'Expected a procedure name after `invoke`',
  UnexpectedEof: 'Unexpected end of file',
  IllegalSmt: 'Expected a statement',
  IllegalExpr: 'Expected a number, constant, `reg`, `recv` or `(`',
  DuplicateFunction: 'Procedure or constant defined twice',
}
const TOKENS: Record<string, string> = { LPar: '(', RPar: ')', LBrace: '{', RBrace: '}', Assign: '=' }

/** `{:?}` of parser::ErrorCat, e.g. `AstError(ExpectedToken(RBrace))`. */
function describeParseError(debug: string): string {
  const inner = debug.replace(/^\w+Error\((.*)\)$/, '$1')
  const expected = /^ExpectedToken\((\w+)\)$/.exec(inner)
  if (expected) return `Expected \`${TOKENS[expected[1]] ?? expected[1]}\``
  return PARSE_ERRORS[inner] ?? inner
}

/** `{:?}` of executor::ExecutorError. */
export function describeRuntimeError(debug: string): string {
  if (debug.startsWith('Reqwest(')) {
    const status = /kind: Status\((\d+)/.exec(debug)?.[1]
    const cause = status ? `HTTP ${status}` : /JsValue\((\w*Error: [^\\\n)]*)/.exec(debug)?.[1]
    return `A request failed${cause ? `: ${cause}` : ''} (see the Network tab)`
  }
  if (debug.startsWith('ParseInt(')) return 'A reply was not a 64-bit integer'
  const missing = /^ProcedureNotFound\(StringChunk\("(.*)"\)\)$/.exec(debug)
  if (missing) return `No procedure named \`${missing[1]}\``
  if (debug === 'MpscChannelClosed') return 'The message queue was closed'
  const constant = /^(\w+)\(StringChunk\("(.*)"\)\)$/.exec(debug)
  if (constant?.[1] === 'ConstantNotFound') return `No constant named \`${constant[2]}\``
  if (constant?.[1] === 'ConstantNotNumber') return `Constant \`${constant[2]}\` is a string, not a number`
  if (constant?.[1] === 'CyclicConstant') return `Constant \`${constant[2]}\` is defined in terms of itself`
  if (debug === 'RegInConstant') return 'A constant can\'t use `reg`: constants are worked out before the program starts'
  if (debug === 'RecvInConstant') return 'A constant can\'t use `recv`: constants are worked out before the program starts'
  return debug
}

/** Code-point offset → 1-based line and UTF-16 column, which the editor uses. */
function position(source: string, offset: number) {
  let line = 1
  let column = 1
  let i = 0
  for (const ch of source) {
    if (i++ >= offset) break
    if (ch === '\n') {
      line++
      column = 1
    } else {
      column += ch.length
    }
  }
  return { line, column }
}

export function toDiagnostic({ name, content }: SourceFile, e: ParseError): SourceDiagnostic {
  const start = position(content, e.start)
  const end = position(content, Math.max(e.end, e.start + 1))
  return {
    file: name,
    severity: 'error',
    message: describeParseError(e.message),
    line: start.line,
    column: start.column,
    endLine: end.line,
    endColumn: end.column,
  }
}

/** Lines a breakpoint can go on (1-based), or null if `source` doesn't parse. */
export function breakableLines(rt: RuntimeModule, source: string): number[] | null {
  try {
    return [...rt.statement_lines(source)]
  } catch (e) {
    if (e instanceof rt.ParseError) return null
    throw e
  }
}

/** Parse errors in `file`, or [] if it parses. */
export function checkSource(rt: RuntimeModule, file: SourceFile): SourceDiagnostic[] {
  try {
    rt.check(file.content)
    return []
  } catch (e) {
    if (e instanceof rt.ParseError) return [toDiagnostic(file, e)]
    throw e
  }
}
