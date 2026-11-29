// Playground projects live as plain files in /playground/<slug>/, laid out
// like a problem (see problems/README.md): description.md, starter/ and an
// optional diagram.ts. They are bundled at build time.
//
// description.md's frontmatter has `title`, `summary` (one line, for the
// project list), `order` (in the list) and `files`: the tab order, as file
// names without the extension, comma separated. Files it leaves out go after
// the others, alphabetically, and the first tab is the one shown first.

import type { DiagramScript } from '../diagram/api'
import { diagramLoader } from '../diagram/scripts'
import { splitExtension } from '../lib/fileNames'
import { parseFrontmatter } from '../problems'
import type { SourceFile } from '../runner/protocol'

export interface Project {
  /** URL segment, `/playground/<id>`; '' for the blank project. */
  id: string
  /** `playground/<id>`: what its files are saved under, and its diagram is loaded by. */
  slug: string
  title: string
  /** One line for the project list. */
  summary: string
  /** Markdown, shown before the first run. */
  description: string
  files: SourceFile[]
  extension: string
  diagram: (() => Promise<DiagramScript>) | null
}

const descriptions = import.meta.glob<string>('/playground/*/description.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const starters = import.meta.glob<string>('/playground/*/starter/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Where the playground starts: one empty-ish node. */
export const blankProject: Project = {
  id: '',
  slug: 'playground',
  title: 'Blank project',
  summary: 'One node, nothing in it yet.',
  description:
    'Write some code and press **Run**. Every file is a node: add files with **+** and have them message each other with `send "node://<name>/<value>"`.',
  files: [{ name: 'node-0.echo', content: 'on_start {\n    print "Hello from node-0"\n}\n' }],
  extension: '.echo',
  diagram: null,
}

function load(): Project[] {
  const list = Object.entries(descriptions).map(([path, source]) => {
    const dir = path.slice(0, path.lastIndexOf('/'))
    const id = dir.slice(dir.lastIndexOf('/') + 1)
    const { data, body } = parseFrontmatter(source)
    const prefix = `${dir}/starter/`
    const tabOrder = (data.files ?? '').split(',').map((f) => f.trim())
    const rank = (name: string) => {
      const i = tabOrder.indexOf(splitExtension(name)[0])
      return i < 0 ? Infinity : i
    }
    const files = Object.entries(starters)
      .filter(([p]) => p.startsWith(prefix))
      .map(([p, content]) => ({ name: p.slice(prefix.length), content }))
      .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
    const slug = `playground/${id}`
    return {
      order: Number(data.order) || Infinity,
      project: {
        id,
        slug,
        title: data.title || id,
        summary: data.summary ?? '',
        description: body,
        files: files.length > 0 ? files : blankProject.files,
        extension: '.echo',
        diagram: diagramLoader(slug),
      },
    }
  })
  return list.sort((a, b) => a.order - b.order || a.project.title.localeCompare(b.project.title)).map((p) => p.project)
}

/** The demo projects, in the order of their `order:` frontmatter. */
export const demoProjects: Project[] = load()

export function getProject(id: string | undefined): Project | undefined {
  if (!id) return blankProject
  return demoProjects.find((p) => p.id === id)
}
