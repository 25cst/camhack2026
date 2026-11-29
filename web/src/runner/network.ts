// Where a program's SEND requests go. Chosen on the Settings page and passed to
// the runner worker with every run.

import { load, save } from '../lib/storage'

export interface NetworkSettings {
  /**
   * `real`: http(s) URLs go to the network.
   * `fake`: every request is answered by `fakeResponse`.
   * Other schemes (`node://…`) are always fake.
   */
  mode: 'real' | 'fake'
  /** Fake replies take a random 0..max ms, so they can arrive out of order. */
  fakeMaxLatencyMs: number
}

export const defaultNetworkSettings: NetworkSettings = { mode: 'fake', fakeMaxLatencyMs: 50 }

const KEY = 'settings:network'

export function loadNetworkSettings(): NetworkSettings {
  return { ...defaultNetworkSettings, ...load<Partial<NetworkSettings>>(KEY, {}) }
}

export function saveNetworkSettings(settings: NetworkSettings) {
  save(KEY, settings)
}

export function isFake(url: URL, settings: NetworkSettings): boolean {
  return settings.mode === 'fake' || (url.protocol !== 'http:' && url.protocol !== 'https:')
}

/** The fake network: every URL replies with its `n` query parameter, or 0. */
export async function fakeResponse(url: URL, settings: NetworkSettings): Promise<Response> {
  await new Promise((r) => setTimeout(r, Math.random() * settings.fakeMaxLatencyMs))
  return new Response(url.searchParams.get('n') ?? '0', { headers: { 'content-type': 'text/plain' } })
}
