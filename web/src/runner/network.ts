// Where a program's SEND requests go. Chosen on the Settings page and passed to
// the runner worker with every run.

import { keys, load, save } from '../lib/storage'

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

/** Saved settings, with defaults for anything missing (e.g. added since). */
export function loadNetworkSettings(): NetworkSettings {
  return { ...defaultNetworkSettings, ...load<Partial<NetworkSettings>>(keys.networkSettings, {}) }
}

export function saveNetworkSettings(settings: NetworkSettings) {
  save(keys.networkSettings, settings)
}

export function usesFakeNetwork(url: URL, settings: NetworkSettings): boolean {
  return settings.mode === 'fake' || (url.protocol !== 'http:' && url.protocol !== 'https:')
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * The fake network: every URL replies with its `n` query parameter, or 0.
 * TODO: dispatch on `url.protocol` / `url.host` here to add smarter fake
 * servers (e.g. a simulated `node://` network).
 */
export async function fakeResponse(url: URL, settings: NetworkSettings): Promise<Response> {
  await sleep(Math.random() * settings.fakeMaxLatencyMs)
  return new Response(url.searchParams.get('n') ?? '0', { headers: { 'content-type': 'text/plain' } })
}
