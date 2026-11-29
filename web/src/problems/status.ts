import { keys, load } from '../lib/storage'
import { hasSavedFiles } from '../workspace/savedFiles'
import type { Problem } from '.'

export type Status = 'solved' | 'attempted' | null

/** Solved once every case passed; attempted once the code was changed. */
export function statusOf(p: Problem): Status {
  if (load(keys.solved(p.slug), false)) return 'solved'
  if (hasSavedFiles(p.slug)) return 'attempted'
  return null
}
