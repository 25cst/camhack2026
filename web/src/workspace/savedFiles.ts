import { keys, load, remove, save } from '../lib/storage'
import type { Problem, SourceFile } from '../problems'

// The player's files, in tab order. A file whose content matches the starter
// file of the same name is stored without it, so starter updates still reach
// files the player never touched.
interface StoredFile {
  name: string
  content?: string
}

export function restoreFiles(problem: Pick<Problem, 'slug' | 'files'>): SourceFile[] {
  const stored = load<unknown>(keys.files(problem.slug), null)
  if (!Array.isArray(stored) || stored.length === 0) return problem.files
  const starter = new Map(problem.files.map((f) => [f.name, f.content]))
  return (stored as StoredFile[]).map((f) => ({ name: f.name, content: f.content ?? starter.get(f.name) ?? '' }))
}

export function storeFiles(problem: Pick<Problem, 'slug' | 'files'>, files: SourceFile[]) {
  const pristine =
    files.length === problem.files.length &&
    files.every((f, i) => f.name === problem.files[i].name && f.content === problem.files[i].content)
  if (pristine) return remove(keys.files(problem.slug))
  const starter = new Map(problem.files.map((f) => [f.name, f.content]))
  save(
    keys.files(problem.slug),
    files.map((f): StoredFile => (starter.get(f.name) === f.content ? { name: f.name } : f)),
  )
}

/** The player has changed the files from the starter ones. */
export const hasSavedFiles = (slug: string) => load<unknown>(keys.files(slug), null) !== null
