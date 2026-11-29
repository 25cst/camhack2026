// The player's own playground projects, saved in this browser. The first one,
// "My project", lives at /playground and the others at /playground/<id>, each
// with its own saved files. There is always at least one: deleting the last
// brings back an empty "My project".

import { useSyncExternalStore } from 'react'
import { keys, load, remove, save } from '../lib/storage'
import { restoreFiles, storeFiles } from '../workspace/savedFiles'
import { blankProject, demoProjects, type Project } from '.'

interface SavedProject {
  id: string
  title: string
  /** The demo it was copied from, whose starter files, description and diagram it keeps. */
  base?: string
}

const DEFAULT: SavedProject = { id: '', title: 'My project' }

const listeners = new Set<() => void>()
let saved: SavedProject[] | null = null
let snapshot: Project[] | null = null

function toProject({ id, title, base }: SavedProject): Project {
  const from = demoProjects.find((d) => d.id === base) ?? blankProject
  return { ...from, id, slug: id ? `playground/${id}` : blankProject.slug, title, summary: '' }
}

function stored(): SavedProject[] {
  const raw = load<unknown>(keys.projects, null)
  const list = Array.isArray(raw)
    ? raw.filter((p): p is SavedProject => typeof p?.id === 'string' && typeof p?.title === 'string')
    : []
  return list.length > 0 ? list : [DEFAULT]
}

function current(): SavedProject[] {
  return (saved ??= stored())
}

function getSnapshot(): Project[] {
  return (snapshot ??= current().map(toProject))
}

function write(list: SavedProject[]) {
  save(keys.projects, list)
  saved = list.length > 0 ? list : [DEFAULT]
  snapshot = null
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The player's projects, in the order made. */
export function useUserProjects(): Project[] {
  return useSyncExternalStore(subscribe, getSnapshot)
}

/** A title not yet taken, `Untitled 1` or `<title> copy`. */
function freeTitle(title?: string): string {
  const taken = new Set(current().map((p) => p.title))
  if (title && !taken.has(title)) return title
  for (let n = 1; ; n++) {
    const t = title ? `${title} ${n + 1}` : `Untitled ${n}`
    if (!taken.has(t)) return t
  }
}

export const untitled = () => freeTitle()

const newId = () => `p-${Math.random().toString(36).slice(2, 8)}`

/** A new project with one node, like a blank one. */
export function createProject(title: string): Project {
  const project = { id: newId(), title: title.trim() || untitled() }
  write([...current(), project])
  return toProject(project)
}

/** A new project with a copy of another's files (a demo's or the player's), right after it. */
export function copyProject(from: Project): Project {
  const demo = demoProjects.some((d) => d.slug === from.slug)
  const source = current().find((p) => p.id === from.id)
  const copy = { id: newId(), title: freeTitle(`${from.title} copy`), base: demo ? from.id : source?.base }
  const project = toProject(copy)
  storeFiles(project, restoreFiles(from))
  const list = current()
  const at = source ? list.indexOf(source) + 1 : list.length
  write([...list.slice(0, at), copy, ...list.slice(at)])
  return project
}

export function renameProject(id: string, title: string) {
  const name = title.trim()
  if (name) write(current().map((p) => (p.id === id ? { ...p, title: name } : p)))
}

/** Deletes the project and its files. */
export function deleteProject(project: Project) {
  write(current().filter((p) => p.id !== project.id))
  remove(keys.files(project.slug))
}
