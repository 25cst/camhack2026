// Players can name their files freely, but not change the extension.

/** `node-0.echo` → [`node-0`, `.echo`]; no extension → [name, '']. */
export function splitExtension(name: string): [string, string] {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
}

/** Why `base` can't be used as a file name, or null if it can. */
export function invalidBaseName(base: string, taken: string[], extension: string): string | null {
  if (base === '') return 'Name the file'
  if (base.length > 40) return 'Too long'
  if (!/^[\w-]+$/.test(base)) return 'Letters, digits, - and _ only'
  if (taken.includes(base + extension)) return 'Already exists'
  return null
}

/** The first free `node-N<extension>`. */
export function nextFileName(taken: string[], extension: string): string {
  for (let i = 0; ; i++) {
    const name = `node-${i}${extension}`
    if (!taken.includes(name)) return name
  }
}
