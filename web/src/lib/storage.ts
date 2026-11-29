// localStorage can be missing or throw (private mode, blocked storage), so
// every access is guarded and the site works without it.

const PREFIX = 'camhack:'

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // ignore
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    // ignore
  }
}

export const keys = {
  code: (slug: string) => `code:${slug}`,
  cases: (slug: string) => `cases:${slug}`,
  solved: (slug: string) => `solved:${slug}`,
  networkSettings: 'settings:network',
}
