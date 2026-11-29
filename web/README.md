# web

Static problem site: problem list, problem workspace (statement / editor /
test cases), and a runner that executes code in a Web Worker.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (BASE_PATH=/sub/path/ for sub-path hosting)
npm run lint
```

## Layout

```
problems/<slug>/          problem content: markdown + tests (see problems/README.md)
learn.md                  the Learn page (home): markdown, every heading links to itself
src/
  problems/               loads problems/ at build time
  pages/                  problem list, problem workspace
  workspace/              the problem page's panels
    useWorkspaceFiles.ts  the player's files: edit, add/delete/rename/reorder, save
    useTestCases.ts       the editable test cases and which one is selected
    CodePane.tsx          file tabs + editor + status bar
    console.tsx           case list shared by the Testcase / Network / Diagram tabs
  diagram/
    api.ts                what problems' diagram.ts scripts are written against
    scripts.ts            finds a problem's diagram script (page and worker)
    render.tsx            gates, pins and wires as SVG
  lib/                    localStorage, media queries, file names, small helpers
  editor/
    CodeEditor.tsx        CodeMirror 6 wrapper, one state per file (diagnostics → red squiggles)
    theme.ts              dark theme + syntax colours
    language/definition.ts  keywords and completion rules (placeholder syntax)
  runner/
    protocol.ts           page ⇄ worker messages
    runner.ts             fresh worker per run, per-case time limit, cancel
    worker.ts             compile → run each case → judge; logs fetch() for the Network tab
    diagramHost.ts        answers http://diagram/ requests with the problem's script
    engines/wasm.ts       the real runtime goes here (stub until wasm-pack output exists)
    engines/mock.ts       fake engine for UI work
```

## Learn page

`learn.md` is the home page. It's plain GitHub-flavoured markdown (raw HTML is
shown as text). Every heading gets an id and links to itself, e.g.
`/#the-register`; links starting with `/` stay in the site, others open in a
new tab. Its code samples follow the placeholder syntax in
`src/editor/language/definition.ts`, so update both together.

## Running code

Run is wired end to end, but the real engine (`engines/wasm.ts`) reports
"Runtime Unavailable" until the Rust runtime is compiled to wasm.

Add `?engine=mock` to a problem URL to use the fake engine. It prints each
input message on its own line, so Echo passes and the others fail, and
these words in the code trigger the other paths:

| Word           | Result                                  |
|----------------|-----------------------------------------|
| `TODO`         | warning squiggle                        |
| `SYNTAX_ERROR` | Compile Error + error squiggle          |
| `PANIC`        | Runtime Error                           |
| `LOOP`         | infinite loop → Time Limit Exceeded     |
| `SEND "<url>"` | that literal URL is requested: `http://diagram/…` goes to the diagram script, anything else gets a fake reply (`?value=` or 0) |

Shortcut: Ctrl/⌘ + Enter or Ctrl/⌘ + ' runs the code.
