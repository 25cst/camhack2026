// Runs one submission against its test cases, then gets terminated by the page.

import { DIAGRAM_HOST } from '../diagram/api'
import { diagramLoader } from '../diagram/scripts'
import { errorMessage } from '../lib/errorMessage'
import { createDiagramHost, type DiagramHost } from './diagramHost'
import { loadEngine } from './engines'
import { EngineUnavailableError } from './engines/types'
import { fakeResponse, usesFakeNetwork, type NetworkSettings } from './network'
import type { CaseStatus, RunRequest, WorkerEvent } from './protocol'

// The project is typed against the DOM lib; describe just what we use of the
// worker global scope.
interface WorkerScope {
  postMessage(event: WorkerEvent): void
  fetch: typeof fetch
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null
}
const scope = self as unknown as WorkerScope

const MAX_BODY_CHARS = 64 * 1024

const post = (event: WorkerEvent) => scope.postMessage(event)

/** Index of the test case currently running, for tagging network requests. */
let currentCase = -1
/** The file running, if the engine says; diagram requests are attributed to it. */
let currentNode: string | null = null
let diagram: DiagramHost = createDiagramHost(null, post)

type Fetcher = (request: Request) => Promise<Response>

/**
 * Where a request goes: http://diagram/ to the problem's diagram script, else
 * the fake or real network as the settings (and the URL's scheme) say.
 */
async function route(request: Request, network: NetworkSettings, realFetch: Fetcher) {
  const url = new URL(request.url)
  let response: Response
  if (url.host === DIAGRAM_HOST) response = diagram.answer(request, currentNode)
  else response = await (usesFakeNetwork(url, network) ? fakeResponse(url, network) : realFetch(request))
  // Responses made in JS have an empty url, which reqwest refuses to parse.
  if (!response.url) Object.defineProperty(response, 'url', { value: request.url })
  return response
}

/**
 * Wrap the worker's global fetch so every request the program makes (SEND →
 * reqwest → fetch) is routed (see `route`) and reported to the network log.
 */
function instrumentFetch(network: NetworkSettings) {
  const realFetch: Fetcher = scope.fetch.bind(scope)
  let nextId = 1
  scope.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const id = nextId++
    post({ type: 'request', case: currentCase, id, method: request.method, url: request.url })
    const started = performance.now()
    try {
      const response = await route(request, network, realFetch)
      let body = await response.clone().text()
      if (body.length > MAX_BODY_CHARS) body = body.slice(0, MAX_BODY_CHARS) + '\n… (truncated)'
      post({ type: 'response', id, status: response.status, body, durationMs: performance.now() - started })
      return response
    } catch (e) {
      post({ type: 'response', id, status: null, error: String(e), durationMs: performance.now() - started })
      throw e
    }
  }
}

/** Printed output, ignoring trailing spaces on each line and blank lines at either end. */
const normalise = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()

/** The program's printed output against the expected output, line by line. */
const sameOutput = (output: string, expected: string) => normalise(output) === normalise(expected)

async function run(request: RunRequest) {
  const engine = await loadEngine(request.engine)
  const loadDiagram = diagramLoader(request.problem)
  diagram = createDiagramHost(loadDiagram ? await loadDiagram() : null, post)
  await engine.init?.()
  instrumentFetch(request.network)

  const compiled = await engine.compile(request.files)
  post({ type: 'diagnostics', diagnostics: compiled.diagnostics })
  if (compiled.error !== undefined || compiled.program === null) {
    post({ type: 'compile-error', message: compiled.error ?? 'Compilation failed' })
    return
  }

  for (const [i, testCase] of request.cases.entries()) {
    currentCase = i
    currentNode = null
    post({ type: 'case-start', case: i })
    diagram.startCase(i, request.files, testCase.inputs)
    const started = performance.now()
    let status: CaseStatus
    let output: string | null = null
    let error: string | undefined
    try {
      output = await engine.runCase(compiled.program, testCase.inputs, {
        setNode: (file) => (currentNode = file),
      })
      if (testCase.expected === null) status = 'finished'
      else status = sameOutput(output, testCase.expected) ? 'passed' : 'failed'
    } catch (e) {
      if (e instanceof EngineUnavailableError) throw e
      status = 'error'
      error = errorMessage(e)
    }
    post({
      type: 'case-end',
      case: i,
      result: { status, output, error, runtimeMs: performance.now() - started },
    })
  }
  post({ type: 'done' })
}

scope.onmessage = async ({ data }: MessageEvent<RunRequest>) => {
  if (data.type !== 'run') return
  try {
    await run(data)
  } catch (e) {
    const unavailable = e instanceof EngineUnavailableError
    post({
      type: 'fatal',
      reason: unavailable ? 'unavailable' : 'internal',
      message: errorMessage(e),
    })
  }
}
