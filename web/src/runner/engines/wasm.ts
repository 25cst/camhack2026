import { EngineUnavailableError, type Engine } from './types'

// The real engine: the Rust runtime (../../../../runtime) compiled to wasm.
//
// Nothing to load yet. Once `wasm-pack build --target web` produces
// runtime/pkg, this file becomes roughly:
//
//   import init, { Runtime } from '../../../../runtime/pkg/runtime.js'
//
//   const ready = init()
//
//   export const wasmEngine: Engine = {
//     async compile(files) {
//       await ready
//       try {
//         // Parse each file and merge their procedures into one program;
//         // tag diagnostics with the file they came from.
//         return { program: files, diagnostics: [] }   // or a parsed handle
//       } catch (e) {
//         return { program: null, diagnostics: toDiagnostics(e), error: String(e) }
//       }
//     },
//     async runCase(program, inputs, { setNode }) {
//       // SEND "http://diagram/..." is answered by the problem's diagram
//       // script inside worker.ts, so it needs nothing here. Call
//       // setNode(file) if the runtime knows which file is running, so the
//       // script can tell who sent a request.
//       const rt = new Runtime(program)
//       for (const m of JSON.parse(inputs.messages)) await rt.send(m)
//       await rt.execute()
//       return printedLines.join('\n')   // everything PRINT wrote, in order
//     },
//   }
//
// SEND inside the runtime goes through reqwest → the worker's global `fetch`,
// which worker.ts wraps, so the network log works without Rust changes.

const message =
  'The runtime has not been compiled to WebAssembly yet, so code cannot be run in the browser.'

export const wasmEngine: Engine = {
  async compile() {
    throw new EngineUnavailableError(message)
  },
  async runCase() {
    throw new EngineUnavailableError(message)
  },
}
