import type { EngineName } from '../protocol'
import type { Engine } from './types'

// Loaded lazily so a run only pays for the engine it uses.
export async function loadEngine(name: EngineName): Promise<Engine> {
  switch (name) {
    case 'wasm':
      return (await import('./wasm')).wasmEngine
    case 'mock':
      return (await import('./mock')).mockEngine
  }
}
