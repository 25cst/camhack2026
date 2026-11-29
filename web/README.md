# web

Static problem site: problem list, problem workspace (statement / editor /
test cases), and a runner that executes code in a Web Worker.

Building, hosting and how runs work: see [../BUILDING.md](../BUILDING.md).

```sh
npm install
npm run build:wasm # compile ../runtime to wasm (needs wasm-pack)
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (BASE_PATH=/sub/path/ for sub-path hosting)
npm run lint
```

## Layout

```
problems/<slug>/          problem content: markdown + tests (see problems/README.md)
src/
  problems/               loads problems/ at build time
  pages/                  problem list, problem workspace, settings
  workspace/              workspace panels (nav, description, code, console tabs)
  editor/
    CodeEditor.tsx        CodeMirror 6 wrapper (live syntax check + run diagnostics → squiggles)
    theme.ts              dark theme + syntax colours
    language/definition.ts  keywords and completion rules
  runner/
    protocol.ts           page ⇄ worker messages
    runner.ts             fresh worker per run, per-case time limit, cancel
    worker.ts             compile → run each case → judge; routes and logs fetch()
    network.ts            network settings + the fake network
    wasmRuntime.ts        loads ../runtime/pkg, turns parse errors into diagnostics
    engines/wasm.ts       the real runtime
    engines/mock.ts       fake engine for UI work
```

## Running code

Run uses the Rust runtime compiled to wasm. Without `npm run build:wasm` it
reports "Runtime Unavailable".

Add `?engine=mock` to a problem URL to use the fake engine. It echoes the
input messages through `fetch`, so Echo passes and the others fail, and
these words in the code trigger the other paths:

| Word           | Result                                  |
|----------------|-----------------------------------------|
| `TODO`         | warning squiggle                        |
| `SYNTAX_ERROR` | Compile Error + error squiggle          |
| `PANIC`        | Runtime Error                           |
| `LOOP`         | infinite loop → Time Limit Exceeded     |

Shortcut: Ctrl/⌘ + Enter or Ctrl/⌘ + ' runs the code.
