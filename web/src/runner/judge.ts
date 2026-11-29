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

const TAG = /^\[([^\]]*)\] ?/

/** `[a] 7` → `a`, the node that printed it; untagged lines (one file) → ''. */
const nodeOf = (line: string) => TAG.exec(line)?.[1] ?? ''
const untag = (line: string) => line.replace(TAG, '')
const isTagged = (line: string) => TAG.test(line)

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

/**
 * The program's printed output against the expected lines. Expected lines
 * without tags only care about the order things were printed in, whoever
 * printed them. Tagged ones are compared node by node; one file prints
 * untagged lines, which match a problem whose output all comes from one node.
 */
export function sameOutput(output: string, expected: string[]) {
  const got = lines(output)
  const want = lines(expected.join('\n'))
  if (!want.some(isTagged)) return got.map(untag).join('\n') === want.join('\n')
  if (!got.some(isTagged) && new Set(want.map(nodeOf)).size === 1) return got.join('\n') === want.map(untag).join('\n')
  return byNode(got) === byNode(want)
}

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
