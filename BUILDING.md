# Building, running and hosting

The repo has two parts:

```
runtime/   the language: parser + executor, in Rust. Builds natively and to wasm.
web/       the problem site (Vite + React). Runs programs with runtime/ compiled to wasm.
```

## Prerequisites

| Tool | For | Install |
|---|---|---|
| Rust (stable, edition 2024) | everything | <https://rustup.rs> |
| `wasm32-unknown-unknown` target | the wasm build | `rustup target add wasm32-unknown-unknown` |
| [`wasm-pack`](https://github.com/wasm-bindgen/wasm-pack) | the wasm build | `cargo install wasm-pack`, or your package manager |
| Node.js 20+ and npm | the site | <https://nodejs.org> |

`wasm-pack` downloads a matching `wasm-bindgen` CLI and runs `wasm-opt` on its
own; you don't need to install either.

## The runtime

```sh
cd runtime
cargo build                                     # native library
cargo build --target wasm32-unknown-unknown     # check that it builds for wasm
wasm-pack build --target web                    # wasm + JS bindings → runtime/pkg/
```

`runtime/pkg/` is build output and is git-ignored (wasm-pack writes its own
`.gitignore` into it).

The only difference between the two targets is in `src/platform.rs`: background tasks
are spawned with tokio natively and with `wasm_bindgen_futures::spawn_local` in
the browser. The JS bindings live in `src/wasm.rs` and are only compiled for
wasm:

| Export | |
|---|---|
| `check(source)` | Parse only. Throws a `ParseError` (`start`, `end`, `message`). |
| `run(source, messages)` | Parse and run with `messages` (a `BigInt64Array`) already queued. Resolves to the program's output. Throws a `ParseError`, or a string for runtime errors. |

There is no CLI yet.

## The site

```sh
cd web
npm install
npm run build:wasm   # = cd ../runtime && wasm-pack build --target web
npm run dev          # http://localhost:5173
```

Re-run `npm run build:wasm` after changing the Rust code. In dev, reload the page
to pick up the new wasm.

Without `runtime/pkg/` the site still builds and runs, but Run reports
"Runtime Unavailable" and the editor shows no syntax errors. Add `?engine=mock`
to a problem URL to use the fake engine instead (see `web/README.md`).

Other scripts:

```sh
npm run lint         # oxlint
npm run build        # wasm + typecheck + static site in web/dist/
npm run preview      # serve web/dist/ at http://localhost:4173
```

### How a run works

1. Pressing Run starts a fresh Web Worker (`src/runner/worker.ts`), which loads
   the wasm.
2. The source is parsed. Parse errors become a Compile Error and a squiggle.
   The editor also parses as you type, on the main thread, using the same wasm.
3. For each test case, `messages` is put on the program's queue and the program
   runs until nothing is left in flight. Its output is compared line by line,
   after trimming whitespace, with `expected` from `tests.json`.
4. The page enforces the time limit by killing the worker, so infinite loops
   and a `recv` that waits forever end as Time Limit Exceeded.

`send` requests go through the worker's `fetch`, which logs them to the
Network tab and routes them according to **Settings → Network**:

- **Fake network** (default): answered in the browser with the URL's `n` query
  parameter, or `0`, after a random delay up to the configured latency.
- **Real network**: `http://` and `https://` URLs are fetched for real, so the
  server has to send CORS headers. Other schemes (`node://…`) always use the
  fake network. URLs must have a host: `node://a/?n=1`, not `node:1`.

### Still to do

- `print` isn't in the language yet. Until it is, `run()` returns empty output,
  editorial solutions show a syntax error, and every test case with expected
  output fails. To hook it up, return what the program printed (one line per
  `print`) from `run()` in `runtime/src/wasm.rs`; nothing in `web/` needs to change.
- The fake network only echoes `n`. Smarter fake servers (e.g. a `node://`
  network) belong in `fakeResponse` in `web/src/runner/network.ts`.

## Hosting

`npm run build` produces a fully static site in `web/dist/`, including the
`.wasm` file. Any static file host works, with two requirements:

- **Serve `.wasm` as `application/wasm`.** Most hosts already do. Otherwise the
  browser falls back to a slower load path, or fails on very strict hosts.
- **Unknown paths must serve `index.html`** (it's a single-page app). The build
  also writes `dist/404.html` as a copy for hosts without rewrites, such as GitHub
  Pages. For nginx, see `web/nginx.conf` (`try_files $uri $uri/ /index.html`).

When the site lives under a sub-path, set `BASE_PATH` at build time:

```sh
BASE_PATH=/camhack2026/ npm run build
```

### GitHub Pages

A minimal workflow (`.github/workflows/pages.yml`) that builds the wasm and the
site and deploys `web/dist/`:

```yaml
name: Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with:
          targets: wasm32-unknown-unknown
      - run: cargo install wasm-pack
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: web/package-lock.json
      - run: npm ci
        working-directory: web
      - run: npm run build
        working-directory: web
        env:
          BASE_PATH: /${{ github.event.repository.name }}/
      - uses: actions/upload-pages-artifact@v3
        with:
          path: web/dist
      - id: deployment
        uses: actions/deploy-pages@v4
```

Then set **Settings → Pages → Source** to "GitHub Actions" in the repository.

### Anywhere else

Upload `web/dist/` as-is. For example, to try it locally:

```sh
cd web/dist && python3 -m http.server 8000
```

(`python3 -m http.server` has no SPA rewrites, so open the site from `/` rather
than reloading on a problem URL.)
