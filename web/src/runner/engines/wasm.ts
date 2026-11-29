import { checkSource, describeRuntimeError, loadRuntime, RuntimeMissingError } from '../wasmRuntime'
import { EngineUnavailableError, type Engine } from './types'

// The real engine: the Rust runtime (../../../../runtime) compiled to wasm.
//
// Each test case's `messages` are put on the program's queue before it starts,
// and its output is what it printed, one line per `print`.
//
// SEND inside the runtime goes through reqwest → the worker's global `fetch`,
// which worker.ts wraps for the network log and the fake network.

async function runtime() {
  try {
    return await loadRuntime()
  } catch (e) {
    if (e instanceof RuntimeMissingError) throw new EngineUnavailableError(e.message)
    throw e
  }
}

/** Parse the `messages` input, e.g. `[1, -2, 3]`, without losing i64 precision. */
function parseMessages(raw: string): BigInt64Array {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(`Could not parse input ${JSON.stringify(raw)} as JSON`)
  }
  if (!Array.isArray(parsed) || !parsed.every((m) => Number.isInteger(m))) {
    throw new Error('Input must be an array of integers')
  }
  return BigInt64Array.from(raw.match(/-?\d+/g) ?? [], (m) => BigInt.asIntN(64, BigInt(m)))
}

export const wasmEngine: Engine = {
  async init() {
    await runtime()
  },

  async compile(source) {
    const diagnostics = checkSource(await runtime(), source)
    if (diagnostics.length === 0) return { program: source, diagnostics }
    const [first] = diagnostics
    return { program: null, diagnostics, error: `Line ${first.line}: ${first.message}` }
  },

  async runCase(program, inputs) {
    const rt = await runtime()
    const messages = parseMessages(inputs.messages ?? Object.values(inputs)[0] ?? '[]')
    try {
      return await rt.run(program as string, messages)
    } catch (e) {
      // Runtime errors arrive as strings; anything else (e.g. a wasm trap) is unexpected.
      if (typeof e === 'string') throw new Error(describeRuntimeError(e))
      throw e
    }
  },
}
