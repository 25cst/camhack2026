import type { SourceFile } from '../protocol'
import { checkSource, describeRuntimeError, loadRuntime, RuntimeMissingError } from '../wasmRuntime'
import { splitExtension } from '../../lib/fileNames'
import { EngineUnavailableError, ProgramError, type Engine } from './types'

// The real engine: the Rust runtime (../../../../runtime) compiled to wasm.
//
// Every file is its own program (a node), each running in a Session, which
// stops at the breakpoints set in its file. For each test case, a node gets the
// input named after it (`a` for a.echo) on its queue, the first file also gets
// `messages`, and they all run side by side. The output is everything they
// printed, one line per `print`, in the order printed. With more than one file
// each line starts with the node's name, `[a] 7` (see judge.ts).
//
// Nodes message each other with `send "node://<name>/<value>"` (see nodeServer
// in ../worker.ts), so a node with nothing to do may still get a message later.
// Each node is held open while any node is busy, and the case ends once every
// node is idle at once: all released together.
//
// SEND inside the runtime goes through reqwest → the worker's global `fetch`,
// which worker.ts wraps for the network log, the diagram, nodes and the fake
// network.

/** How often to look for every node being idle at once. */
const IDLE_POLL_MS = 5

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
    const files = program as SourceFile[]
    const tagged = files.length > 1
    const output: string[] = []
    rt.set_output((stream, text, node) => {
      const line = tagged && node !== null ? `[${splitExtension(node)[0]}] ${text}` : text
      if (stream === 'print') output.push(line)
      context.output(stream, line)
    })

    const nodes = files.map((file, i) => {
      const own = inputs[splitExtension(file.name)[0]]
      const node = {
        file: file.name,
        messages: parseMessages(own ?? (i === 0 ? inputs.messages : undefined) ?? '[]'),
        session: new rt.Session(file.content, file.name, (line) => {
          node.paused = line !== null
          context.paused(file.name, line)
        }),
        paused: false,
        done: false,
      }
      return node
    })
    const byName = new Map<string, (typeof nodes)[number]>()
    for (const node of nodes) byName.set(splitExtension(node.file)[0], node)
    for (const node of nodes) byName.set(node.file, node)
    context.serveNodes((name, value) => {
      const node = byName.get(name)
      node?.session.deliver(value)
      return node?.file ?? null
    })

    // A lone node can only hear from itself, and its own sends keep it waiting,
    // so it needs no hold.
    const hold = nodes.length > 1
    let watcher: ReturnType<typeof setInterval> | undefined
    if (hold) {
      for (const node of nodes) node.session.hold()
      // Between event-loop tasks, so no node is midway through anything.
      watcher = setInterval(() => {
        const idle = nodes.every((n) => n.done || (!n.paused && n.session.pending() === 1))
        if (!idle) return
        clearInterval(watcher)
        for (const node of nodes) if (!node.done) node.session.release()
      }, IDLE_POLL_MS)
    }

    try {
      await Promise.all(
        nodes.map(async (node) => {
          for (const m of node.messages) context.incoming(node.file, String(m))
          node.session.set_breakpoints(context.breakpoints(node.file))
          context.attach(node.file, {
            setBreakpoints: (lines) => node.session.set_breakpoints(lines),
            resume: () => node.session.resume(),
            step: () => node.session.step(),
          })
          try {
            await node.session.run(node.messages)
          } catch (e) {
            // Anything but these (e.g. a wasm trap) is unexpected.
            if (e instanceof rt.RuntimeError) {
              const { line, message } = e
              e.free()
              const description = describeRuntimeError(message)
              if (line === undefined) throw new ProgramError(`${node.file}: ${description}`)
              throw new ProgramError(`${node.file}, line ${line}: ${description}`, {
                file: node.file,
                severity: 'error',
                message: description,
                line,
              })
            }
            if (typeof e === 'string') throw new Error(`${node.file}: ${describeRuntimeError(e)}`)
            throw e
          } finally {
            node.done = true
            context.attach(node.file, null)
          }
        }),
      )
    } finally {
      // After an error the other nodes may still be running; they print nowhere now.
      clearInterval(watcher)
      context.serveNodes(null)
      rt.set_output(null)
      for (const node of nodes) node.session.free()
    }
    return output.join('\n')
  },
}
