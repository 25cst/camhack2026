import type { DiagramScript } from './api'

// problems/<slug>/diagram.{ts,js}, loaded lazily. Imported by the page (to
// draw before anything runs) and by the runner worker (to answer requests).
const modules = import.meta.glob<DiagramScript>('/problems/*/diagram.{ts,js}', { import: 'default' })

export function diagramLoader(slug: string): (() => Promise<DiagramScript>) | null {
  return modules[`/problems/${slug}/diagram.ts`] ?? modules[`/problems/${slug}/diagram.js`] ?? null
}
