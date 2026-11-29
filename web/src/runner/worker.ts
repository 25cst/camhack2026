// Runs one submission against its test cases, then gets terminated by the page.

import { DIAGRAM_HOST } from '../diagram/api'
import { diagramLoader } from '../diagram/scripts'
import { errorMessage } from '../lib/errorMessage'
import { checkLoader } from './check'
import { createDiagramHost, type DiagramHost } from './diagramHost'
import { loadEngine } from './engines'
import { EngineUnavailableError, ProgramError, type DebugControls, type RunContext } from './engines/types'
import { judge } from './judge'
import { createRouter, jitter, NODE_HEADER, textResponse, type Fetcher, type LocalServer } from './network'
import type { Breakpoints, CaseStatus, PageMessage, RunRequest, SourceDiagnostic, WorkerEvent } from './protocol'

// The project is typed against the DOM lib; describe just what we use of the
// worker global scope.
interface WorkerScope {
  postMessage(event: WorkerEvent): void
  fetch: typeof fetch
  onmessage: ((event: MessageEvent<PageMessage>) => void) | null
}
const scope = self as unknown as WorkerScope

const MAX_BODY_CHARS = 64 * 1024
/** Printed lines sent to the page per case; the judge still sees all of them. */
const MAX_LOG_LINES = 1000

const post = (event: WorkerEvent) => scope.postMessage(event)

/** Index of the test case currently running, for tagging network requests. */
let currentCase = -1
/**
 * The file running, if the engine says; requests without an x-node header
 * (see NODE_HEADER) are attributed to it.
 */
let currentNode: string | null = null
let diagram: DiagramHost = createDiagramHost(null, post)

let breakpoints: Breakpoints = {}
/** The programs running now that can be paused, by file. */
const debuggees = new Map<string, DebugControls>()
/**
 * Files paused at a breakpoint, and on which line, oldest first. Several nodes
 * can be paused at once; the page shows, and steps, the last one.
 */
const pausedAt = new Map<string, number>()
/** When the first of them paused, while any is paused. */
let pausedSince: number | null = null
/** Time the current case spent paused, which doesn't count as its runtime. */
let pausedMs = 0
/** Printed lines sent to the page in the current case. */
let logLines = 0
/** Ids for the network log: incoming messages and requests. */
let nextNetworkId = 1
/** Where node:// messages go, while the engine serves them (see RunContext.serveNodes). */
let deliverToNode: ((name: string, value: bigint) => string | null) | null = null
/** node:// deliveries jitter on the fake network; the real one has its own. */
let fakeJitter = true

/** The paused node the page shows, if any. */
const shownPause = () => [...pausedAt].at(-1) ?? null

const context: RunContext = {
  setNode: (file) => (currentNode = file),
  breakpoints: (file) => breakpoints[file] ?? [],
  attach(file, controls) {
    if (controls) debuggees.set(file, controls)
    else debuggees.delete(file)
  },
  paused(file, line) {
    pausedAt.delete(file)
    if (line !== null) {
      pausedSince ??= performance.now()
      pausedAt.set(file, line)
    }
    const shown = shownPause()
    if (shown) {
      post({ type: 'paused', case: currentCase, file: shown[0], line: shown[1] })
      return
    }
    if (pausedSince !== null) pausedMs += performance.now() - pausedSince
    pausedSince = null
    post({ type: 'resumed', case: currentCase })
  },
  incoming(file, value) {
    post({ type: 'incoming', case: currentCase, id: nextNetworkId++, to: file, value })
  },
  serveNodes(deliver) {
    deliverToNode = deliver
  },
  output(stream, text) {
    if (logLines > MAX_LOG_LINES) return
    if (logLines++ === MAX_LOG_LINES) text = '… (more output not shown)'
    post({ type: 'output', case: currentCase, stream, text })
  },
}

/** The node a request came from. */
const sender = (request: Request) => request.headers.get(NODE_HEADER) ?? currentNode

/** Requests to http://diagram/ go to the problem's diagram script. */
const diagramServer: LocalServer = (request, url) =>
  url.host === DIAGRAM_HOST ? diagram.answer(request, sender(request)) : null

/**
 * node://<name>/<value> puts `value` on node `name`'s queue (`name` is its file
 * name, with or without the extension) and replies "empty", so the sender gets
 * no message back. On the fake network, delivery takes a few ms of random jitter.
 */
const nodeServer: LocalServer = async (request, url) => {
  if (url.protocol !== 'node:') return null
  const name = decodeURIComponent(url.hostname)
  const payload = decodeURIComponent(url.pathname.slice(1))
  if (!/^-?\d+$/.test(payload)) return textResponse(`Not a 64-bit integer: ${payload}`, 400)
  const value = BigInt.asIntN(64, BigInt(payload))
  // Before delivering, so the sender stays busy (not idle) while it's in flight.
  if (fakeJitter) await jitter()
  if (!deliverToNode) return textResponse('This engine has no nodes to message.', 404)
  const to = deliverToNode(name, value)
  if (to === null) return textResponse(`No node named ${name}`, 404)
  const from = sender(request) ?? undefined
  post({ type: 'incoming', case: currentCase, id: nextNetworkId++, to, from, value: String(value) })
  return textResponse('empty')
}

/**
 * Replace the worker's global fetch, which the program's requests go through
 * (`send` → reqwest → fetch), so each one is answered by `route` and reported
 * to the network log.
 */
function instrumentFetch(route: Fetcher) {
  scope.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const id = nextNetworkId++
    post({ type: 'request', case: currentCase, id, method: request.method, url: request.url })
    const started = performance.now()
    try {
      const response = await route(request)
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

async function run(request: RunRequest) {
  breakpoints = request.breakpoints
  const engine = await loadEngine(request.engine)
  const loadDiagram = diagramLoader(request.problem)
  diagram = createDiagramHost(loadDiagram ? await loadDiagram() : null, post)
  const loadCheck = checkLoader(request.problem)
  const check = loadCheck ? await loadCheck() : null
  await engine.init?.()
  fakeJitter = request.network.mode === 'fake'
  instrumentFetch(createRouter(request.network, [diagramServer, nodeServer], scope.fetch.bind(scope)))

  const compiled = await engine.compile(request.files)
  // Runtime errors with a line are added to these as the cases hit them.
  const diagnostics = [...compiled.diagnostics]
  post({ type: 'diagnostics', diagnostics: compiled.diagnostics })
  if (compiled.error !== undefined || compiled.program === null) {
    post({ type: 'compile-error', message: compiled.error ?? 'Compilation failed' })
    return
  }

  for (let i = await nextCase(); i !== null; i = await nextCase()) {
    const testCase = request.cases[i]
    currentCase = i
    currentNode = null
    post({ type: 'case-start', case: i })
    diagram.startCase(i, request.files, testCase.inputs)
    pausedMs = 0
    pausedAt.clear()
    pausedSince = null
    logLines = 0
    const started = performance.now()
    let status: CaseStatus
    let output: string | null = null
    let error: string | undefined
    try {
      output = await engine.runCase(compiled.program, testCase.inputs, context)
      if (testCase.expected === null) status = 'finished'
      else {
        const verdict = judge(output, testCase.expected, check, testCase.inputs)
        status = verdict.passed ? 'passed' : 'failed'
        error = verdict.error
      }
    } catch (e) {
      if (e instanceof EngineUnavailableError) throw e
      status = 'error'
      error = errorMessage(e)
      const found = e instanceof ProgramError ? e.diagnostic : undefined
      const seen = (d: SourceDiagnostic) => found && d.file === found.file && d.line === found.line && d.message === found.message
      if (found && !diagnostics.some(seen)) {
        diagnostics.push(found)
        post({ type: 'diagnostics', diagnostics: [...diagnostics] })
      }
    }
    post({
      type: 'case-end',
      case: i,
      result: { status, output, error, runtimeMs: performance.now() - started - pausedMs },
    })
  }
  post({ type: 'done' })
}

/** Cases the page said to run next, not taken yet; and whoever waits for one. */
const nextCases: (number | null)[] = []
let wantCase: ((i: number | null) => void) | null = null

const nextCase = () =>
  new Promise<number | null>((resolve) => {
    if (nextCases.length) resolve(nextCases.shift()!)
    else wantCase = resolve
  })

function control(message: Exclude<PageMessage, RunRequest>) {
  switch (message.type) {
    case 'next':
      if (wantCase) {
        wantCase(message.case)
        wantCase = null
      } else nextCases.push(message.case)
      break
    case 'debug': {
      const shown = shownPause()
      const controls = shown && debuggees.get(shown[0])
      if (message.command === 'step') controls?.step()
      else controls?.resume()
      break
    }
    case 'breakpoints':
      breakpoints = message.breakpoints
      for (const [file, controls] of debuggees) controls.setBreakpoints(breakpoints[file] ?? [])
      break
  }
}

scope.onmessage = async ({ data }: MessageEvent<PageMessage>) => {
  if (data.type !== 'run') return control(data)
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
