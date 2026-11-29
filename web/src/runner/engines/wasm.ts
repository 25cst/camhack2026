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
//     async compile(source) {
//       await ready
//       try {
//         return { program: source, diagnostics: [] }   // or a parsed handle
//       } catch (e) {
//         return { program: null, diagnostics: toDiagnostics(e), error: String(e) }
//       }
//     },
//     async runCase(source, inputs) {
//       const rt = new Runtime(source as string)
//       for (const m of JSON.parse(inputs.messages)) await rt.send(m)
//       await rt.execute()
//       return collectOutput()   // however the judge ends up reading output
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
