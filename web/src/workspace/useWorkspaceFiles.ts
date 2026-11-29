import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { confirmDelete } from '../lib/confirm'
import type { EditorHandle } from '../editor/CodeEditor'
import { nextFileName } from '../lib/fileNames'
import type { Problem, SourceFile } from '../problems'
import { restoreFiles, storeFiles } from './savedFiles'

const SAVE_DELAY_MS = 500

/** What the files start as: a problem, or a playground project. */
export type FileSource = Pick<Problem, 'slug' | 'files' | 'extension'>

export interface WorkspaceFiles {
  /** File names in tab order. */
  names: string[]
  active: string
  /** The files as of the last save: for views that redraw on edits (the diagram). */
  saved: SourceFile[]
  /** False while an edit is waiting to be saved. */
  isSaved: boolean
  /** The files right now, for Run. */
  current(): SourceFile[]
  /** One file's content right now; seeds the editor. */
  contentOf(name: string): string
  select(name: string): void
  /** Called by the editor on every edit. */
  edit(name: string, content: string): void
  /** Adds an empty file and returns its name. */
  add(): string
  remove(name: string): void
  rename(from: string, to: string): void
  move(name: string, index: number): void
  /** Back to the starter files. Content changes are undoable; added or deleted files aren't. */
  reset(): void
}

/**
 * The player's files. The editor owns the documents; this mirrors them (in
 * tab order) for running, saving, and re-seeding the editor when it remounts.
 * `readOnly` files are always the starter ones and never saved.
 */
export function useWorkspaceFiles(
  problem: FileSource,
  editor: RefObject<EditorHandle | null>,
  readOnly = false,
): WorkspaceFiles {
  const [saved, setSaved] = useState(() => (readOnly ? problem.files : restoreFiles(problem)))
  const files = useRef(saved)
  const [names, setNames] = useState(() => saved.map((f) => f.name))
  const [active, setActive] = useState(names[0])
  const [isSaved, setIsSaved] = useState(true)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const persist = useCallback(() => {
    clearTimeout(saveTimer.current)
    saveTimer.current = undefined
    storeFiles(problem, files.current)
    setSaved(files.current)
    setIsSaved(true)
  }, [problem])

  // Don't lose the last keystrokes when leaving mid-debounce, in the app or by
  // closing / reloading the page.
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current !== undefined) persist()
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [persist])

  const edit = useCallback(
    (name: string, content: string) => {
      files.current = files.current.map((f) => (f.name === name ? { ...f, content } : f))
      setIsSaved(false)
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(persist, SAVE_DELAY_MS)
    },
    [persist],
  )

  /** Change which files exist or their order. Saved straight away. */
  const restructure = (next: SourceFile[]) => {
    files.current = next
    setNames(next.map((f) => f.name))
    persist()
  }

  const contentOf = useCallback((name: string) => files.current.find((f) => f.name === name)?.content ?? '', [])

  return {
    names,
    active,
    saved,
    isSaved,
    current: () => files.current,
    contentOf,
    select: setActive,
    edit,
    add() {
      const name = nextFileName(names, problem.extension)
      restructure([...files.current, { name, content: '' }])
      setActive(name)
      return name
    },
    async remove(name) {
      const i = names.indexOf(name)
      if (names.length <= 1 || i < 0) return
      if (contentOf(name).trim() && !(await confirmDelete(`Delete ${name}?`))) return
      const next = files.current.filter((f) => f.name !== name)
      if (active === name) setActive(next[Math.min(i, next.length - 1)].name)
      restructure(next)
    },
    rename(from, to) {
      editor.current?.rename(from, to)
      restructure(files.current.map((f) => (f.name === from ? { ...f, name: to } : f)))
      if (active === from) setActive(to)
    },
    move(name, index) {
      const file = files.current.find((f) => f.name === name)
      if (!file || names[index] === name) return
      const rest = files.current.filter((f) => f !== file)
      restructure([...rest.slice(0, index), file, ...rest.slice(index)])
    },
    reset() {
      // Through the editor first, so each content change lands in its undo history.
      for (const f of problem.files) if (names.includes(f.name)) editor.current?.setValue(f.name, f.content)
      restructure(problem.files)
      if (!problem.files.some((f) => f.name === active)) setActive(problem.files[0].name)
    },
  }
}
