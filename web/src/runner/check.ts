// problems/<slug>/check.{ts,js}: passes outputs other than a case's expected
// lines (see problems/README.md). Loaded lazily, by the runner worker.

/** Gets the printed lines (normalised like `expected`) and the case's inputs. */
export type Check = (output: string[], inputs: Record<string, string>) => boolean

const modules = import.meta.glob<Check>('/problems/*/check.{ts,js}', { import: 'default' })

export function checkLoader(slug: string): (() => Promise<Check>) | null {
  return modules[`/problems/${slug}/check.ts`] ?? modules[`/problems/${slug}/check.js`] ?? null
}
