// Where a program's `send` requests go. The settings are chosen on the Settings
// page and passed to the runner worker with every run.

import { sleep } from '../lib/sleep'
import { keys, load, save } from '../lib/storage'

export interface NetworkSettings {
  /**
   * `real`: http(s) URLs go to the network.
   * `fake`: every request is answered by `fakeResponse`, in the browser.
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

export type Fetcher = (request: Request) => Promise<Response>

/** Set by the runtime on each request: the node (file) that sent it. */
export const NODE_HEADER = 'x-node'

/** Fake deliveries also wait a random 0..JITTER_MS ms, so equal delays can still race. */
const JITTER_MS = 5
export const jitter = () => sleep(Math.random() * JITTER_MS)

export const textResponse = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain' } })

/**
 * Something in the runner that answers requests itself, whatever the
 * settings, e.g. the problem's diagram at http://diagram/, or other nodes at
 * node://. Returns null for requests that aren't its own.
 */
export type LocalServer = (request: Request, url: URL) => Response | null | Promise<Response | null>

const usesFakeNetwork = (url: URL, settings: NetworkSettings) =>
  settings.mode === 'fake' || (url.protocol !== 'http:' && url.protocol !== 'https:')

/** `<delay>.echo-server.siri.ws`, the echo server in ../../../echo-server. */
const ECHO_HOST = /^([^.]+)\.echo-server\.siri\.ws$/

/**
 * The echo server, simulated: https://<delay>.echo-server.siri.ws/<value>
 * replies `<value>` after `<delay>` ms. Null for other hosts.
 */
async function echoResponse(url: URL): Promise<Response | null> {
  const host = ECHO_HOST.exec(url.hostname)
  if (!host) return null
  const value = decodeURIComponent(url.pathname.slice(1))
  // Like the real server: the delay must be a whole number, and there must be a value.
  if (!/^\d+$/.test(host[1])) return textResponse(`Invalid delay: ${host[1]}`, 400)
  if (!value) return textResponse('Not Found', 404)
  await sleep(Number(host[1]))
  await jitter()
  return textResponse(value)
}

/**
 * The fake network: the echo server's URLs are simulated, and every other URL
 * replies with its `n` query parameter, or 0.
 */
async function fakeResponse(url: URL, settings: NetworkSettings): Promise<Response> {
  const echoed = await echoResponse(url)
  if (echoed) return echoed
  await sleep(Math.random() * settings.fakeMaxLatencyMs)
  return textResponse(url.searchParams.get('n') ?? '0')
}

/** Real servers needn't know about the header, and a custom one would need CORS approval. */
function withoutNodeHeader(request: Request): Request {
  if (!request.headers.has(NODE_HEADER)) return request
  const headers = new Headers(request.headers)
  headers.delete(NODE_HEADER)
  return new Request(request, { headers })
}

/**
 * Where each request goes: the first local server that claims it, else the
 * fake or real network as the settings (and the URL's scheme) say.
 */
export function createRouter(settings: NetworkSettings, servers: LocalServer[], realFetch: Fetcher): Fetcher {
  return async (request) => {
    const url = new URL(request.url)
    let response: Response | null = null
    for (const server of servers) {
      response = await server(request, url)
      if (response) break
    }
    response ??= await (usesFakeNetwork(url, settings) ? fakeResponse(url, settings) : realFetch(withoutNodeHeader(request)))
    // Responses made in JS have an empty url, which reqwest refuses to parse.
    if (!response.url) Object.defineProperty(response, 'url', { value: request.url })
    return response
  }
}
