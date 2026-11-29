import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// Static hosts without SPA rewrites (e.g. GitHub Pages) serve 404.html for
// unknown paths, so ship a copy of index.html under that name.
function spaFallback(): Plugin {
  let outDir = 'dist'
  return {
    name: 'spa-fallback',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      // Also called for the worker bundle, which has no index.html.
      const index = resolve(outDir, 'index.html')
      if (existsSync(index)) copyFileSync(index, resolve(outDir, '404.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Set BASE_PATH=/repo-name/ when hosting under a sub-path.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), spaFallback()],
  // ES workers so the runner worker can `import` the wasm-pack output.
  worker: { format: 'es' },
  // The wasm build lives in ../runtime/pkg, outside this folder.
  server: { fs: { allow: ['..'] } },
  // The workspace chunk is mostly CodeMirror and is lazy-loaded.
  build: { chunkSizeWarningLimit: 800 },
})
