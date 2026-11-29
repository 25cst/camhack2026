// How runs are carried out, chosen on the Settings page.

import { keys, load, save } from '../lib/storage'

export interface RunSettings {
  /** Test cases run at once, each in its own worker. */
  parallelCases: number
}

export const MAX_PARALLEL_CASES = 16

export const defaultRunSettings: RunSettings = { parallelCases: 4 }

/** Between 1 and MAX_PARALLEL_CASES. */
export const clampParallelCases = (n: number) => Math.max(1, Math.min(MAX_PARALLEL_CASES, Math.floor(n) || 1))

/** Saved settings, with defaults for anything missing (e.g. added since). */
export function loadRunSettings(): RunSettings {
  const settings = { ...defaultRunSettings, ...load<Partial<RunSettings>>(keys.runSettings, {}) }
  return { ...settings, parallelCases: clampParallelCases(settings.parallelCases) }
}

export function saveRunSettings(settings: RunSettings) {
  save(keys.runSettings, settings)
}
