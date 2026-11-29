import type { DiagramScript } from './api'

// problems/<slug>/diagram.{ts,js} and playground/<slug>/diagram.{ts,js},
// loaded lazily. Imported by the page (to draw before anything runs) and by
// the runner worker (to answer requests).
const modules = import.meta.glob<DiagramScript>(['/problems/*/diagram.{ts,js}', '/playground/*/diagram.{ts,js}'], {
  import: 'default',
})

/** `slug` is a problem's, or `playground/<slug>` for a playground project. */
export function diagramLoader(slug: string): (() => Promise<DiagramScript>) | null {
  const dir = slug.startsWith('playground/') ? `/${slug}` : `/problems/${slug}`
  return modules[`${dir}/diagram.ts`] ?? modules[`${dir}/diagram.js`] ?? null
}
