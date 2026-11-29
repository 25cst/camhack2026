import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, CloseIcon, PlusIcon } from '../components/icons'
import { invalidBaseName, splitExtension } from '../lib/fileNames'

interface Props {
  files: string[]
  active: string
  /** Files with errors get a red dot. */
  withErrors: Set<string>
  onSelect(file: string): void
  /** Returns the new file's name, which is then offered for renaming. */
  onAdd(): string
  onDelete(file: string): void
  onRename(from: string, to: string): void
  onMove(file: string, index: number): void
  /** Renaming was confirmed or cancelled from the keyboard: hand focus back. */
  onFocusEditor(): void
}

/**
 * The editor's file tabs. Double-click a tab to rename it, drag to reorder,
 * × to delete (hidden while there's only one file). The ⌄ button before them
 * lists every file; picking one there scrolls its tab to the middle.
 */
export function FileTabs({
  files,
  active,
  withErrors,
  onSelect,
  onAdd,
  onDelete,
  onRename,
  onMove,
  onFocusEditor,
}: Props) {
  const [renaming, setRenaming] = useState<string | null>(null)
  const dragged = useRef<string | null>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [setMenuOpen])

  /** Select `file` and scroll the strip so its tab is in the middle. */
  const selectFromMenu = (file: string) => {
    setMenuOpen(false)
    onSelect(file)
    const box = strip.current
    const tab = box?.querySelector<HTMLElement>(`[data-file="${CSS.escape(file)}"]`)
    if (!box || !tab) return
    box.scrollTo({ left: tab.offsetLeft + tab.offsetWidth / 2 - box.clientWidth / 2, behavior: 'smooth' })
  }

  return (
    <div className="relative flex min-w-0 flex-1 items-center gap-1">
      <button
        type="button"
        data-files-toggle
        onClick={() => setMenuOpen((o) => !o)}
        title="All files"
        aria-label="All files"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className={`flex size-6 shrink-0 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1 ${
          menuOpen ? 'bg-fill-3 text-label-1' : ''
        }`}
      >
        <ChevronDown className="size-3.5" />
      </button>
      {menuOpen && (
        <FileMenu
          files={files}
          active={active}
          withErrors={withErrors}
          onSelect={selectFromMenu}
          onClose={closeMenu}
        />
      )}
      <div
        ref={strip}
        role="tablist"
        aria-label="Files"
        className="relative flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto scrollbar-none"
      >
        {files.map((file, index) =>
          file === renaming ? (
            <RenameInput
              key={file}
              file={file}
              taken={files.filter((f) => f !== file)}
              onDone={(to, fromKeyboard) => {
                setRenaming(null)
                if (to && to !== file) onRename(file, to)
                if (fromKeyboard) onFocusEditor()
              }}
            />
          ) : (
            <div
              key={file}
              data-file={file}
              role="tab"
              aria-selected={file === active}
              tabIndex={0}
              draggable
              onDragStart={(e) => {
                dragged.current = file
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                if (dragged.current === null) return
                e.preventDefault()
                onMove(dragged.current, index)
              }}
              onDragEnd={() => (dragged.current = null)}
              onClick={() => onSelect(file)}
              onDoubleClick={() => setRenaming(file)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelect(file)
                if (e.key === 'F2') setRenaming(file)
              }}
              title={`${file} (double-click to rename, drag to reorder)`}
              className={`group flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-[5px] pr-1 pl-2 font-mono text-xs select-none ${
                file === active ? 'bg-fill-3 text-label-1' : 'text-label-2 hover:bg-fill-2 hover:text-label-1'
              }`}
            >
              {file}
              {withErrors.has(file) && <span className="size-1.5 rounded-full bg-red-s" aria-label="has errors" />}
              {files.length > 1 ? (
                <button
                  type="button"
                  aria-label={`Delete ${file}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(file)
                  }}
                  className={`flex size-4 items-center justify-center rounded-[3px] text-label-3 hover:bg-fill-4 hover:text-label-1 ${
                    file === active ? '' : 'invisible group-hover:visible'
                  }`}
                >
                  <CloseIcon className="size-2.5" strokeWidth={3} />
                </button>
              ) : (
                <span className="w-1" />
              )}
            </div>
          ),
        )}
        <button
          type="button"
          onClick={() => setRenaming(onAdd())}
          title="New file"
          aria-label="New file"
          className="flex size-6 shrink-0 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1"
        >
          <PlusIcon className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

/** Every file, below the ⌄ button. Arrow keys move between them; Escape or a click elsewhere closes it. */
function FileMenu({
  files,
  active,
  withErrors,
  onSelect,
  onClose,
}: {
  files: string[]
  active: string
  withErrors: Set<string>
  onSelect(file: string): void
  onClose(): void
}) {
  const menu = useRef<HTMLDivElement>(null)

  // Start from the open file, so the arrow keys move on from it.
  useEffect(() => menu.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus(), [])

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element
      // The toggle button handles its own clicks.
      if (!menu.current?.contains(target) && !target.closest('[data-files-toggle]')) onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const moveFocus = (step: number) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + step + items.length) % items.length]?.focus()
  }

  return (
    <div
      ref={menu}
      role="menu"
      aria-label="All files"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        e.preventDefault()
        moveFocus(e.key === 'ArrowDown' ? 1 : -1)
      }}
      className="absolute top-full left-0 z-20 mt-1.5 max-h-96 min-w-44 overflow-y-auto rounded-lg bg-layer-pop p-1 shadow-[0_4px_16px_rgb(0_0_0/0.5)]"
    >
      {files.map((file) => (
        <button
          key={file}
          type="button"
          role="menuitem"
          aria-current={file === active}
          onClick={() => onSelect(file)}
          className={`flex h-7 w-full items-center gap-2 rounded-[5px] px-2 font-mono text-xs whitespace-nowrap outline-none hover:bg-fill-3 focus-visible:bg-fill-3 ${
            file === active ? 'text-label-1' : 'text-label-2 hover:text-label-1'
          }`}
        >
          <span className={`size-1 shrink-0 rounded-full ${file === active ? 'bg-label-1' : ''}`} />
          {file}
          {withErrors.has(file) && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-red-s" aria-label="has errors" />}
        </button>
      ))}
    </div>
  )
}

/** Edits the name before the extension; the extension can't be changed. */
function RenameInput({
  file,
  taken,
  onDone,
}: {
  file: string
  taken: string[]
  onDone(to: string | null, fromKeyboard: boolean): void
}) {
  const [initialBase, extension] = splitExtension(file)
  const [base, setBase] = useState(initialBase)
  const error = invalidBaseName(base, taken, extension)
  // Enter hands focus to the editor, which blurs the input: only finish once.
  const finished = useRef(false)
  const finish = (to: string | null, fromKeyboard: boolean) => {
    if (finished.current) return
    finished.current = true
    onDone(to, fromKeyboard)
  }

  return (
    <label
      title={error ?? undefined}
      className={`flex h-6 shrink-0 items-center rounded-[5px] bg-fill-3 px-2 font-mono text-xs text-label-1 ring-1 ${
        error ? 'ring-red-s' : 'ring-blue-s'
      }`}
    >
      <input
        autoFocus
        value={base}
        size={Math.max(base.length, 1)}
        spellCheck={false}
        aria-label={`Rename ${file}`}
        aria-invalid={error !== null}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setBase(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !error) finish(base + extension, true)
          if (e.key === 'Escape') finish(null, true)
        }}
        onBlur={() => finish(error ? null : base + extension, false)}
        className="min-w-0 bg-transparent outline-none"
      />
      <span className="text-label-3">{extension}</span>
    </label>
  )
}
