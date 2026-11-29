import type { SourceFile } from '../protocol'
import { checkSource, describeRuntimeError, loadRuntime, RuntimeMissingError } from '../wasmRuntime'
import { EngineUnavailableError, ProgramError, type Engine } from './types'

// The real engine: the Rust runtime (../../../../runtime) compiled to wasm.
//
// Every file is its own program (a node). For each test case, each node in
// file-name order gets the case's `messages` on its queue and runs; the output
// is everything the nodes printed, one line per `print`. Each node runs in a
// Session, which stops at the breakpoints set in its file.
//
// Nodes run one after another, so they can't message each other yet; that
// needs them running concurrently, plus a LocalServer (see ../network.ts) to
// carry the messages.
//
// SEND inside the runtime goes through reqwest → the worker's global `fetch`,
// which worker.ts wraps for the network log, the diagram and the fake network.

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

  async compile(files) {
    const rt = await runtime()
    const diagnostics = files.flatMap((file) => checkSource(rt, file))
    if (diagnostics.length === 0) {
      return { program: [...files].sort((a, b) => a.name.localeCompare(b.name)), diagnostics }
    }
    const [first] = diagnostics
    return { program: null, diagnostics, error: `${first.file}, line ${first.line}: ${first.message}` }
  },

  async runCase(program, inputs, context) {
    const rt = await runtime()
    const messages = parseMessages(inputs.messages ?? Object.values(inputs)[0] ?? '[]')
    const output: string[] = []
    for (const file of program as SourceFile[]) {
      context.setNode(file.name)
      const session = new rt.Session(
        file.content,
        (line) => context.paused(file.name, line),
        (stream, text) => {
          if (stream === 'print') output.push(text)
          context.output(stream, text)
        },
      )
      session.set_breakpoints(context.breakpoints(file.name))
      context.attach(file.name, {
        setBreakpoints: (lines) => session.set_breakpoints(lines),
        resume: () => session.resume(),
        step: () => session.step(),
      })
      try {
        await session.run(messages)
      } catch (e) {
        // Anything but these (e.g. a wasm trap) is unexpected.
        if (e instanceof rt.RuntimeError) {
          const { line, message } = e
          e.free()
          const description = describeRuntimeError(message)
          if (line === undefined) throw new ProgramError(`${file.name}: ${description}`)
          throw new ProgramError(`${file.name}, line ${line}: ${description}`, {
            file: file.name,
            severity: 'error',
            message: description,
            line,
          })
        }
        if (typeof e === 'string') throw new Error(`${file.name}: ${describeRuntimeError(e)}`)
        throw e
      } finally {
        context.attach(file.name, null)
        session.free()
      }
    }
    context.setNode(null)
    return output.join('\n')
  },
}
