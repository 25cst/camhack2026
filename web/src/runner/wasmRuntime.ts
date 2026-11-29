// Loads the Rust runtime compiled to wasm (`npm run build:wasm` → runtime/pkg).
// Used by the wasm engine inside the runner worker, and by the editor on the
// main thread to check syntax as you type.

import type { SourceDiagnostic } from './protocol'

/** The parts of runtime/pkg/runtime.js used here. */
export interface ParseError {
  /** Offsets in Unicode code points, `end` exclusive. */
  start: number
  end: number
  /** `{:?}` of parser::ErrorCat, e.g. `AstError(ExpectedToken(RBrace))`. */
  readonly message: string
}
export interface RuntimeModule {
  default(): Promise<unknown>
  /** Throws a ParseError. */
  check(source: string): void
  /** Resolves to what the program printed. Throws a ParseError or a string. */
  run(source: string, messages: BigInt64Array): Promise<string>
  ParseError: abstract new (...args: never[]) => ParseError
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

// Readable text for the parser's error categories.
const MESSAGES: Record<string, string> = {
  InvalidToken: 'Invalid character',
  NonTermString: 'Unterminated string',
  InvalidInt: 'Number out of range',
  ExpectedProc: 'Expected a procedure name',
  ExpectedIdent: 'Expected a procedure name after `invoke`',
  UnexpectedEof: 'Unexpected end of file',
  IllegalSmt: 'Expected a statement',
  IllegalExpr: 'Expected a number, `reg`, `recv` or `(`',
  DuplicateFunction: 'Procedure defined twice',
}
const TOKENS: Record<string, string> = { LPar: '(', RPar: ')', LBrace: '{', RBrace: '}', Assign: '=' }

function describe(debug: string): string {
  const inner = debug.replace(/^\w+Error\((.*)\)$/, '$1')
  const expected = /^ExpectedToken\((\w+)\)$/.exec(inner)
  if (expected) return `Expected \`${TOKENS[expected[1]] ?? expected[1]}\``
  return MESSAGES[inner] ?? inner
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

export function toDiagnostic(source: string, e: ParseError): SourceDiagnostic {
  const start = position(source, e.start)
  const end = position(source, Math.max(e.end, e.start + 1))
  return {
    severity: 'error',
    message: describe(e.message),
    line: start.line,
    column: start.column,
    endLine: end.line,
    endColumn: end.column,
  }
}

/** Parse errors in `source`, or [] if it parses. */
export function checkSource(rt: RuntimeModule, source: string): SourceDiagnostic[] {
  try {
    rt.check(source)
    return []
  } catch (e) {
    if (e instanceof rt.ParseError) return [toDiagnostic(source, e)]
    throw e
  }
}
