# Problems

Every folder here is one problem. The folder name is the URL slug
(`problems/echo/` → `/problems/echo`). Edit the files and the dev server
hot-reloads.

```
problems/<slug>/
  description.md   required: frontmatter + problem statement
  editorial.md     optional: shown in the "Editorial" tab
  tests.json       optional: sample test cases shown in the "Testcase" tab
  starter/         optional: initial code, one editor tab per file
    node-0.echo
  check.ts         optional: passes outputs other than `expected` (also check.js)
  diagram.ts       optional: draws the files as a diagram (also diagram.js)
```

## description.md

Plain markdown (GitHub-flavoured: tables, strikethrough, etc.) with a small
frontmatter block. Only flat `key: value` lines are supported.

```markdown
---
id: 1
title: Echo
difficulty: Easy          # Easy | Medium | Hard
tags: Messages, Basics    # comma separated
timeLimit: 2000           # per test case, in ms (optional, default 2000)
---

Statement goes here...
```

Follow the LeetCode conventions so it renders the same way:

- `**Example 1:**` then a fenced code block with `Input:` / `Output:` lines
  (the block is rendered with a grey left border). Put multi-line output on
  the lines after `Output:`.
- `**Constraints:**` then a bullet list.
- Inline code with backticks.

## tests.json

```json
{
  "params": ["messages"],
  "cases": [
    { "inputs": { "messages": "[1,2,3]" }, "expected": ["1", "2", "3"] }
  ]
}
```

`params` are the labelled input boxes in the Testcase tab (`messages =`).
`messages` is a JSON array of integers, put on each node's message queue
before its `on_start` runs. A program's output is what it `print`s, one line
per `print`, and is compared to `expected`, the lines it should print
(trailing spaces and blank lines at either end don't matter). A problem
with a `check.ts` also passes any output its check accepts (see below).
Output goes through `print` rather than `send` because replies to `send` can
arrive in any order. The problem's own cases always come first in the
Testcase tab and can't be removed; players can add their own after them.

> `print` isn't in the runtime yet, so the editorial solutions don't parse and
> every case fails until it is.

## check.ts

For problems with more than one right answer, e.g. lines from several nodes
that can come in any order. A problem case passes if its output is
`expected`, or else if the default export returns true. It gets the printed
lines (trimmed like `expected`; no output is `[]`) and the case's inputs, as
the strings in tests.json. Throwing fails the case and shows the error.
`expected` is still needed: it's the answer shown in the Testcase tab.
Players' own cases have no verdict, so the check isn't run for them.

```ts
import type { Check } from '../../src/runner/check'

// Any order of the expected lines.
const check: Check = (output, { messages }) => {
  const [a, b] = JSON.parse(messages) as number[]
  return [...output].sort().join() === [a & b, a ^ b].sort().join()
}

export default check
```

## starter/

Every file in `starter/` becomes a tab in the code editor, in alphabetical
order. Each file is its own node: for every test case each node runs in
file-name order with the case's messages, and the output is everything they
printed. Diagnostics name the file they belong to. With no `starter/` folder
the editor gets one empty `node-0.echo`.

Players can add, delete, rename and reorder files, but not change their
extension. New files are named `node-N` plus the first starter file's
extension. Their files are saved in the browser; a file still matching the
starter file of the same name is saved without its content, so editing a
starter file reaches everyone who hasn't touched it.

## diagram.ts

Adds a **Diagram** tab next to Test Result that draws the player's files, e.g.
as a logic circuit where each file is a gate. Nodes talk to it with `send`,
like any other server:

```
send "http://diagram/wire/sum/" .. reg
```

Requests to `http://diagram/...` never leave the browser, whatever the network
settings: the runner answers them with the script's `onRequest`, and its
return value is the reply the node receives (as a message, like every `send`
reply). The script is TypeScript (or JS) running in the page and the runner;
types and helpers come from `src/diagram/api.ts`. See `half-adder/` for a
complete example.

```ts
import { findWire, parseSignal, setWire, type DiagramScript } from '../../src/diagram/api'

const script: DiagramScript = {
  // Draws the current files before anything runs, and starts each test case.
  layout({ files, inputs }) {
    return {
      nodes: [
        { id: 'A', x: 0, y: 20, shape: 'input', value: 1 },
        // No shape: taken from the name, so and.echo is an AND gate.
        { id: 'and.echo', x: 120, y: 14 },
        { id: 'OUT', x: 240, y: 20, shape: 'output' },
      ],
      wires: [
        { from: 'A', to: 'and.echo', input: 0, value: 1 },
        { id: 'out', from: 'and.echo', to: 'OUT' },
      ],
    }
  },
  // One call per request, in order. Mutate the diagram to redraw it; return
  // the reply (default 0). Throwing fails the request: a runtime error.
  onRequest(diagram, { path, query, node }) {
    // http://diagram/wire/out/1 → path = ['wire', 'out', '1']
    const wire = findWire(diagram, path[1])
    if (!wire) throw new Error(`no wire ${path[1]}`)
    setWire(diagram, wire, parseSignal(path[2]))
    return 0
  },
}

export default script
```

- **Requests** come with `url`, decoded `path` segments, `query`, and `node`:
  the sending file, when the engine knows it (null otherwise).
- **Shapes:** `and or xor nand nor xnor not buf` gates, `box`, and `input` /
  `output` pins. Gates are about 50 × 40 units; the view scales to fit.
- **Wires** run from a node's output to input `input` (0 = top) of another,
  turning at x = `bend` (halfway by default). Give wires that leave the same
  node different bends so they don't overlap. A wire's colour comes from
  `value` (1 bright, 0 dark, unset grey) unless `color` is set. `findWire`
  looks one up by `id` or index.
- Nodes whose id is a file name can be clicked to open the file; the open file
  is drawn at full strength and the others dimmed.
- Each test case gets a fresh `layout()`; the tab shows the case picked with
  the Case pills. Diagram requests also appear in the Network tab.
- With `?engine=mock`, a literal `send "http://diagram/..."` in a file is
  requested (lines starting with `#` are skipped).
