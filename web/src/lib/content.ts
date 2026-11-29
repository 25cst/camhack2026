// Problems and playground projects are folders of plain files, bundled at
// build time: a description.md with frontmatter, and starter/ files.

import type { SourceFile } from '../runner/protocol'

/** `key: value` lines between `---` fences at the top; quotes and `# comments` are stripped. */
export function parseFrontmatter(source: string): { data: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source)
  if (!match) return { data: {}, body: source }
  const data: Record<string, string> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^\s*([\w-]+)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(line)
    if (kv) data[kv[1]] = kv[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return { data, body: source.slice(match[0].length) }
}

/** The files under `<dir>/starter/` in a raw glob, named by their path inside it; unsorted. */
export function starterFilesIn(starters: Record<string, string>, dir: string): SourceFile[] {
  const prefix = `${dir}/starter/`
  return Object.entries(starters)
    .filter(([path]) => path.startsWith(prefix))
    .map(([path, content]) => ({ name: path.slice(prefix.length), content }))
}
