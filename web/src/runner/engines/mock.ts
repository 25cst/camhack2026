import type { SourceDiagnostic } from '../protocol'
import type { Engine } from './types'

// A fake engine for developing the UI before the runtime exists.
// Enable with `?engine=mock` in the page URL.
//
// It "echoes" every input message through SEND, so the Echo problem passes and
// the others fail. Magic words in the source exercise the other paths:
//   TODO          warning squiggle on that line
//   SYNTAX_ERROR  compile error with an error squiggle
//   PANIC         runtime error
//   LOOP          infinite loop (time limit exceeded; the page kills the worker)

const JUDGE = 'https://judge.example/send'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function findWord(source: string, word: string, severity: SourceDiagnostic['severity'], message: string) {
  const out: SourceDiagnostic[] = []
  source.split('\n').forEach((text, i) => {
    const col = text.indexOf(word)
    if (col >= 0) {
      out.push({ severity, message, line: i + 1, column: col + 1, endColumn: col + 1 + word.length })
    }
  })
  return out
}

export const mockEngine: Engine = {
  async compile(source) {
    await sleep(150)
    const errors = findWord(source, 'SYNTAX_ERROR', 'error', 'mock: unexpected token `SYNTAX_ERROR`')
    const diagnostics = [...errors, ...findWord(source, 'TODO', 'warning', 'mock: unfinished code')]
    if (errors.length > 0) {
      const e = errors[0]
      return { program: null, diagnostics, error: `Line ${e.line}: ${e.message}` }
    }
    return { program: source, diagnostics }
  },

  async runCase(program, inputs) {
    const source = program as string
    if (source.includes('LOOP')) for (;;);
    if (source.includes('PANIC')) {
      await sleep(100)
      throw new Error('mock panic: RECV on an empty queue with no pending messages')
    }

    const first = Object.values(inputs)[0] ?? '[]'
    let messages: unknown
    try {
      messages = JSON.parse(first)
    } catch {
      throw new Error(`mock: could not parse input ${JSON.stringify(first)} as JSON`)
    }
    if (!Array.isArray(messages)) throw new Error('mock: expected an array of messages')

    const sent: number[] = []
    for (const m of messages) {
      const response = await fetch(`${JUDGE}?value=${encodeURIComponent(String(m))}`)
      sent.push(Number(await response.text()))
    }
    return JSON.stringify(sent)
  },

  async fakeFetch(request) {
    await sleep(40 + Math.random() * 120)
    const value = new URL(request.url).searchParams.get('value') ?? '0'
    return new Response(value, { status: 200, headers: { 'content-type': 'text/plain' } })
  },
}
