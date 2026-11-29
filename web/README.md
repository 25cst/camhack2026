# web

Static problem site: problem list, problem workspace (statement / editor /
test cases), and a runner that executes code in a Web Worker.

Building, hosting and how runs work: see [../BUILDING.md](../BUILDING.md).

```sh
npm install
npm run build:wasm # compile ../runtime to wasm (needs wasm-pack)
npm run dev        # http://localhost:5173
npm run build      # wasm + static site in dist/ (BASE_PATH=/sub/path/ for sub-path hosting)
npm run lint
```

## Layout

```
problems/<slug>/          problem content: markdown + tests (see problems/README.md)
learn.md                  the Learn page (home): markdown, every heading links to itself
src/
  problems/               loads problems/ at build time
  playground/             loads playground/ at build time; the player's own projects
  pages/                  learn, problem list, problem and playground workspaces, settings
  workspace/              panels shared by the problem and playground pages
    layout.tsx            desktop panels / phone tabs, shared by both pages
    WorkspaceNav.tsx      nav bar with Run / Stop and the debugger buttons
    useWorkspaceFiles.ts  the player's files: edit, add/delete/rename/reorder, save
    useTestCases.ts       the editable test cases and which one is selected
    CodePane.tsx          file tabs + editor + status bar
    ConsoleBody.tsx       case list shared by the Testcase / Network / Diagram tabs
    ui.tsx                fields, value boxes, output log, run heading
  diagram/
    api.ts                what problems' diagram.ts scripts are written against
    scripts.ts            finds a problem's diagram script (page and worker)
    render.tsx            gates, pins and wires as SVG
  lib/                    localStorage, frontmatter, media queries, popups, file names, small helpers
  editor/
    CodeEditor.tsx        CodeMirror 6 wrapper, one state per file (live syntax check + run diagnostics → squiggles)
    theme.ts              dark theme + syntax colours
    language/definition.ts  keywords and completion rules
  runner/
    protocol.ts           page ⇄ worker messages
    runner.ts             fresh worker per run, per-case time limit, cancel
    runState.ts           the run as the page sees it, built from runner events
    useRunner.ts          React hook: starts runs, holds their state and breakpoints
    worker.ts             compile → run each case → judge; logs fetch() for the Network tab
    judge.ts              compares printed output with the expected output
    network.ts            network settings; routes requests to local servers, the fake or real network
    diagramHost.ts        answers http://diagram/ requests with the problem's script
    wasmRuntime.ts        loads ../runtime/pkg, turns parse errors into diagnostics
    engines/wasm.ts       the real runtime
    engines/mock.ts       fake engine for UI work
```

## Learn page

`learn.md` is the home page. It's plain GitHub-flavoured markdown (raw HTML is
shown as text). Every heading gets an id and links to itself, e.g.
`/#the-register`; links starting with `/` stay in the site, others open in a
new tab. Its code samples follow the language in
`src/editor/language/definition.ts`, so update both together.

## Running code

Run uses the Rust runtime compiled to wasm. Without `npm run build:wasm` it
reports "Runtime Unavailable".

Add `?engine=mock` to a problem URL to use the fake engine. It prints each
input message on its own line, so Echo passes and the others fail, and
these words in the code trigger the other paths:

| Word           | Result                                  |
|----------------|-----------------------------------------|
| `TODO`         | warning squiggle                        |
| `SYNTAX_ERROR` | Compile Error + error squiggle          |
| `PANIC`        | Runtime Error                           |
| `LOOP`         | infinite loop → Time Limit Exceeded     |
| `send "<url>"` | that literal URL is requested: `http://diagram/…` goes to the diagram script, anything else to the network chosen in Settings |

Shortcut: Ctrl/⌘ + Enter or Ctrl/⌘ + ' runs the code.
