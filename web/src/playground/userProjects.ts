// The player's own playground projects, saved in this browser, each at
// /playground/<id> with its own saved files. There are none to begin with.

import { useSyncExternalStore } from 'react'
import { keys, load, remove, save } from '../lib/storage'
import { hasSavedFiles, restoreFiles, storeFiles } from '../workspace/savedFiles'
import { blankProject, demoProjects, type Project } from '.'

interface SavedProject {
  id: string
  title: string
  /** The demo it was copied from, whose starter files, description and diagram it keeps. */
  base?: string
}

/**
 * There used to always be a "My project" at /playground: keep it for anyone
 * who wrote something in it before there was a project list.
 */
const LEGACY: SavedProject = { id: '', title: 'My project' }

const listeners = new Set<() => void>()
let saved: SavedProject[] | null = null
let snapshot: Project[] | null = null

function toProject({ id, title, base }: SavedProject): Project {
  const from = demoProjects.find((d) => d.id === base) ?? blankProject
  return { ...from, id, slug: id ? `playground/${id}` : blankProject.slug, title, summary: '' }
}

function stored(): SavedProject[] {
  const raw = load<unknown>(keys.projects, null)
  if (raw === null) return hasSavedFiles(blankProject.slug) ? [LEGACY] : []
  return Array.isArray(raw)
    ? raw.filter((p): p is SavedProject => typeof p?.id === 'string' && typeof p?.title === 'string')
    : []
}

function current(): SavedProject[] {
  return (saved ??= stored())
}

function getSnapshot(): Project[] {
  return (snapshot ??= current().map(toProject))
}

function write(list: SavedProject[]) {
  save(keys.projects, list)
  saved = list
  snapshot = null
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The player's projects, in their order: new ones go on top. */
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

/** A new project with one node, like a blank one, at the top. */
export function createProject(title: string): Project {
  const project = { id: newId(), title: title.trim() || untitled() }
  write([project, ...current()])
  return toProject(project)
}

export const isDemo = (project: Project) => demoProjects.some((d) => d.slug === project.slug)

/** A new project with a copy of another's files: right after the player's, or at the top for a demo's starter files. */
export function copyProject(from: Project): Project {
  const demo = isDemo(from)
  const source = current().find((p) => p.id === from.id)
  const copy = { id: newId(), title: freeTitle(`${from.title} copy`), base: demo ? from.id : source?.base }
  const project = toProject(copy)
  storeFiles(project, demo ? from.files : restoreFiles(from))
  const list = current()
  const at = source ? list.indexOf(source) + 1 : 0
  write([...list.slice(0, at), copy, ...list.slice(at)])
  return project
}

/** Moves the project to `index` in the list. */
export function moveProject(id: string, index: number) {
  const list = current()
  const project = list.find((p) => p.id === id)
  if (!project || list[index] === project) return
  const rest = list.filter((p) => p !== project)
  write([...rest.slice(0, index), project, ...rest.slice(index)])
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
