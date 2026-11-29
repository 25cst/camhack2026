import type { SourceDiagnostic, SourceFile } from '../protocol'
import type { Engine } from './types'

// A fake engine for developing the UI before the runtime exists.
// Enable with `?engine=mock` in the page URL.
//
// It "echoes": it prints every input message on its own line, so the Echo
// problem passes and the others fail. Magic words in the source exercise the
// other paths:
//   TODO          warning squiggle on that line
//   SYNTAX_ERROR  compile error with an error squiggle
//   PANIC         runtime error
//   LOOP          infinite loop (time limit exceeded; the page kills the worker)
//   SEND "<url>"  a literal URL is requested, file by file (Network and Diagram
//                 tabs); other servers are faked and reply with ?value= or 0
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function findWord(files: SourceFile[], word: string, severity: SourceDiagnostic['severity'], message: string) {
  const out: SourceDiagnostic[] = []
  for (const file of files) {
    file.content.split('\n').forEach((text, i) => {
      const col = text.indexOf(word)
      if (col >= 0) {
        out.push({ file: file.name, severity, message, line: i + 1, column: col + 1, endColumn: col + 1 + word.length })
      }
    })
  }
  return out
}

export const mockEngine: Engine = {
  async compile(files) {
    await sleep(150)
    const errors = findWord(files, 'SYNTAX_ERROR', 'error', 'mock: unexpected token `SYNTAX_ERROR`')
    const diagnostics = [...errors, ...findWord(files, 'TODO', 'warning', 'mock: unfinished code')]
    if (errors.length > 0) {
      const e = errors[0]
      return { program: null, diagnostics, error: `${e.file}, line ${e.line}: ${e.message}` }
    }
    return { program: files, diagnostics }
  },

  async runCase(program, inputs, { setNode }) {
    const files = program as SourceFile[]
    const source = files.map((f) => f.content).join('\n')
    for (const file of files) {
      setNode(file.name)
      const code = file.content
        .split('\n')
        .filter((line) => !line.trimStart().startsWith('//'))
        .join('\n')
      for (const [, url] of code.matchAll(/\bSEND\s+"([^"]*)"/g)) {
        await sleep(60)
        const response = await fetch(url)
        if (!response.ok) throw new Error(`mock: ${url} failed: ${await response.text()}`)
      }
    }
    setNode(null)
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

    // PRINT each message, one per line.
    return messages.map(String).join('\n')
  },

  async fakeFetch(request) {
    await sleep(40 + Math.random() * 120)
    const value = new URL(request.url).searchParams.get('value') ?? '0'
    return new Response(value, { status: 200, headers: { 'content-type': 'text/plain' } })
  },
}
