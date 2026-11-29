// Per-browser persistence in localStorage. Every access is wrapped because
// storage can be unavailable (private windows, blocked site data).

const PREFIX = 'camhack:'

export const keys = {
  /** Edited files for a problem: Record<file name, contents>. */
  files: (slug: string) => `${PREFIX}files:${slug}`,
  cases: (slug: string) => `${PREFIX}cases:${slug}`,
  solved: (slug: string) => `${PREFIX}solved:${slug}`,
  networkSettings: `${PREFIX}settings:network`,
  runSettings: `${PREFIX}settings:run`,
  /** The playground projects the player made: { id, title }[]. */
  projects: `${PREFIX}projects`,
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Quota exceeded or storage blocked: the edit just isn't persisted.
  }
}

export function remove(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // ignore
  }
}
