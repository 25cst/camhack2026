import type { Diagram, DiagramRequest, DiagramScript } from '../diagram/api'
import { errorMessage } from '../lib/errorMessage'
import type { SourceFile, WorkerEvent } from './protocol'

export interface DiagramHost {
  /** Lay out a fresh diagram for test case `index`. */
  startCase(index: number, files: SourceFile[], inputs: Record<string, string>): void
  /** Answer a node's request to http://diagram/... with the script's onRequest. */
  answer(request: Request, node: string | null): Response
}

/**
 * Runs the problem's diagram script inside the runner: a fresh layout per test
 * case, then one onRequest call per request, sending the page a copy of the
 * diagram after each.
 */
export function createDiagramHost(script: DiagramScript | null, post: (event: WorkerEvent) => void): DiagramHost {
  let caseIndex = -1
  /** null if layout() threw. */
  let diagram: Diagram | null = null
  let requests = 0

  const reportError = (message: string) => post({ type: 'diagram-error', case: caseIndex, message })
  const publish = (current: Diagram) => {
    try {
      post({ type: 'diagram', case: caseIndex, diagram: current, requests })
    } catch (e) {
      // postMessage can't clone functions and the like.
      reportError(`The diagram can't be sent to the page: ${errorMessage(e)}`)
    }
  }
  const failed = (message: string) => new Response(message, { status: 500 })

  return {
    startCase(index, files, inputs) {
      caseIndex = index
      requests = 0
      if (!script) return
      try {
        diagram = script.layout({ files, inputs })
        publish(diagram)
      } catch (e) {
        diagram = null
        reportError(`layout() threw: ${errorMessage(e)}`)
      }
    },

    answer(request, node) {
      if (!script) return new Response('This problem has no diagram.', { status: 404 })
      if (!diagram) return failed('The diagram failed to lay out.')
      let req: DiagramRequest
      try {
        const url = new URL(request.url)
        req = {
          url: request.url,
          path: url.pathname.split('/').filter(Boolean).map(decodeURIComponent),
          query: Object.fromEntries(url.searchParams),
          node,
        }
      } catch (e) {
        return failed(`Bad diagram URL: ${errorMessage(e)}`)
      }
      try {
        const reply = script.onRequest?.(diagram, req) ?? 0
        requests++
        publish(diagram)
        return new Response(String(reply))
      } catch (e) {
        const message = `onRequest() threw on ${req.url}: ${errorMessage(e)}`
        reportError(message)
        return failed(message)
      }
    },
  }
}
