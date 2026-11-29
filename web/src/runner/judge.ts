// How a test case's output is judged. A program's output is what it printed,
// one line per `print`.

import { errorMessage } from '../lib/errorMessage'
import type { Check } from './check'

/** Ignore trailing spaces on each line, blank lines at either end and CRLF. */
const normalise = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()

/** The printed lines as `check` gets them: no output is no lines. */
const lines = (output: string) => {
  const text = normalise(output)
  return text === '' ? [] : text.split('\n')
}

/** `[a] 7` → `a`, the node that printed it; untagged lines (one file) → ''. */
const nodeOf = (line: string) => /^\[([^\]]*)\]/.exec(line)?.[1] ?? ''

/**
 * Each node's lines in the order it printed them, nodes in name order. Nodes
 * run side by side, so how their lines interleave doesn't matter.
 */
const byNode = (lines: string[]) =>
  lines
    .map((line) => [nodeOf(line), line] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, line]) => line)
    .join('\n')

/** The program's printed output against the expected lines. */
export const sameOutput = (output: string, expected: string[]) =>
  byNode(lines(output)) === byNode(lines(expected.join('\n')))

/**
 * Passes if the output is the expected lines, or else if the problem's check
 * accepts it. A check that throws fails the case, with `error` saying why.
 */
export function judge(
  output: string,
  expected: string[],
  check: Check | null,
  inputs: Record<string, string>,
): { passed: boolean; error?: string } {
  const matches = sameOutput(output, expected)
  if (matches || check === null) return { passed: matches }
  try {
    return { passed: Boolean(check(lines(output), { ...inputs })) }
  } catch (e) {
    return { passed: false, error: `The problem's check failed: ${errorMessage(e)}` }
  }
}
