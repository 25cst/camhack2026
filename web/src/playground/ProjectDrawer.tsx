import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CloseIcon, CopyIcon, FolderIcon, MenuIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import { plural } from '../lib/plural'
import { useDismiss } from '../lib/useDismiss'
import { restoreFiles } from '../workspace/savedFiles'
import { demoProjects, type Project } from '.'
import { copyProject, createProject, deleteProject, moveProject, renameProject, untitled, useUserProjects } from './userProjects'

interface Props {
  open: boolean
  current: Project
  onOpenProject(project: Project): void
  /** Called after one of the player's projects is deleted. */
  onDeleted(project: Project): void
  onClose(): void
}

/**
 * The project list, sliding in over the left of the workspace. Picking a
 * project opens it; Escape or a click outside closes the list. The player's
 * own can be dragged into another order, and each one's menu renames, copies
 * or deletes it; a demo's copies it.
 */
export function ProjectDrawer({ open, current, onOpenProject, onDeleted, onClose }: Props) {
  const mine = useUserProjects()
  /** The project being renamed, or 'new' while naming a new one. */
  const [chosen, setEditing] = useState<string | null>(null)
  const editing = open ? chosen : null
  /** The project whose menu is open. */
  const [menuOpen, setMenu] = useState<string | null>(null)
  const menu = open ? menuOpen : null
  /** The id of the project being dragged. */
  const dragged = useRef<string | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.target instanceof HTMLInputElement) return
      if (menu) setMenu(null)
      else onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, menu, onClose])

  const actions = (p: Project, own: boolean): MenuAction[] => {
    const copy: MenuAction = {
      label: own ? 'Copy' : 'Copy to your projects',
      icon: CopyIcon,
      run: () => setEditing(copyProject(p).slug),
    }
    if (!own) return [copy]
    return [
      { label: 'Rename', icon: PencilIcon, run: () => setEditing(p.slug) },
      copy,
      {
        label: 'Delete',
        icon: TrashIcon,
        danger: true,
        run: () => {
          if (!window.confirm(`Delete ${p.title} and its files? This can't be undone.`)) return
          deleteProject(p)
          onDeleted(p)
        },
      },
    ]
  }

  const row = (p: Project, own: boolean) => (
    <ProjectRow
      key={p.slug}
      project={p}
      files={own ? restoreFiles(p).length : p.files.length}
      active={p.slug === current.slug}
      onOpen={() => onOpenProject(p)}
      onRename={own ? () => setEditing(p.slug) : undefined}
      drag={
        own
          ? {
              onStart: () => (dragged.current = p.id),
              onOver: () => {
                if (dragged.current === null) return false
                moveProject(dragged.current, mine.indexOf(p))
                return true
              },
              onEnd: () => (dragged.current = null),
            }
          : undefined
      }
      actions={actions(p, own)}
      menuOpen={menu === p.slug}
      onMenu={(o) => setMenu(o ? p.slug : null)}
    />
  )

  return (
    <div className={`absolute inset-0 z-30 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-label="Projects"
        inert={!open}
        className={`absolute inset-y-0 left-0 flex w-[340px] max-w-[calc(100%-48px)] flex-col bg-layer-2 shadow-[4px_0_24px_rgb(0_0_0/0.5)] transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border pr-1.5 pl-4">
          <FolderIcon className="size-4 text-label-2" />
          <h2 className="font-medium text-label-1">Projects</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close projects"
            title="Close (Esc)"
            className="ml-auto flex size-8 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <div className="flex items-center justify-between pr-1">
            <Heading>Your projects</Heading>
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="flex h-7 items-center gap-1 rounded-[5px] px-2 text-xs font-medium text-label-2 hover:bg-fill-3 hover:text-label-1"
            >
              <PlusIcon className="size-3.5" />
              New project
            </button>
          </div>
          {mine.map((p) =>
            editing === p.slug ? (
              <NameInput
                key={p.slug}
                initial={p.title}
                onDone={(title) => {
                  setEditing(null)
                  if (title) renameProject(p.id, title)
                }}
              />
            ) : (
              row(p, true)
            ),
          )}
          {editing === 'new' && (
            <NameInput
              initial={untitled()}
              onDone={(title) => {
                setEditing(null)
                if (title) onOpenProject(createProject(title))
              }}
            />
          )}
          <Heading>Demos</Heading>
          {demoProjects.map((p) => row(p, false))}
        </div>
        <p className="shrink-0 border-t border-border px-4 py-3 text-xs text-label-3">
          Edits are saved in this browser, separately for each project.
        </p>
      </aside>
    </div>
  )
}

function Heading({ children }: { children: string }) {
  return <h3 className="px-2 pt-2 pb-1.5 text-xs font-medium text-label-3">{children}</h3>
}

/** Names a project: Enter or leaving the box saves, Escape cancels (null). */
function NameInput({ initial, onDone }: { initial: string; onDone(title: string | null): void }) {
  const [value, setValue] = useState(initial)
  const done = useRef(false)
  const finish = (title: string | null) => {
    if (done.current) return
    done.current = true
    onDone(title)
  }
  return (
    <input
      autoFocus
      value={value}
      aria-label="Project name"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(value.trim() || null)
        if (e.key === 'Escape') finish(null)
      }}
      className="mb-1 block w-full rounded-lg border border-blue-s bg-fill-3 px-3 py-2.5 font-medium text-label-1 outline-none"
    />
  )
}

interface MenuAction {
  label: string
  icon(props: { className?: string }): ReactNode
  danger?: boolean
  run(): void
}

function ProjectRow({
  project,
  files,
  active,
  onOpen,
  onRename,
  drag,
  actions,
  menuOpen,
  onMenu,
}: {
  project: Project
  files: number
  active: boolean
  onOpen(): void
  onRename?(): void
  /** For the player's own: dragging one over another moves it there. onOver says whether a project is being dragged. */
  drag?: { onStart(): void; onOver(): boolean; onEnd(): void }
  actions: MenuAction[]
  menuOpen: boolean
  onMenu(open: boolean): void
}) {
  return (
    <div className="relative mb-1">
      <button
        type="button"
        onClick={onOpen}
        onDoubleClick={onRename}
        draggable={drag !== undefined}
        onDragStart={(e) => {
          drag?.onStart()
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(e) => {
          if (drag?.onOver()) e.preventDefault()
        }}
        onDragEnd={drag?.onEnd}
        aria-current={active}
        title={onRename && 'Double-click to rename, drag to reorder'}
        className={`block w-full rounded-lg py-2.5 pr-10 pl-3 text-left ${active ? 'bg-fill-3' : 'hover:bg-fill-2'}`}
      >
        <div className="flex items-baseline gap-2">
          <span className="truncate font-medium text-label-1">{project.title}</span>
          <span className="ml-auto shrink-0 text-xs text-label-3">{plural(files, 'file')}</span>
        </div>
        {project.summary && <div className="mt-0.5 text-[13px] leading-5 text-label-2">{project.summary}</div>}
      </button>
      <button
        type="button"
        data-project-menu
        onClick={() => onMenu(!menuOpen)}
        aria-label={`${project.title} menu`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title="Rename, copy or delete"
        className={`absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1 ${
          menuOpen ? 'bg-fill-3 text-label-1' : ''
        }`}
      >
        <MenuIcon className="size-4" />
      </button>
      {menuOpen && <ProjectMenu actions={actions} onClose={() => onMenu(false)} />}
    </div>
  )
}

function ProjectMenu({ actions, onClose }: { actions: MenuAction[]; onClose(): void }) {
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(), [])
  // The drawer handles Escape: it closes this menu first, then the drawer.
  useDismiss(menu, '[data-project-menu]', onClose, { escape: false })

  return (
    <div
      ref={menu}
      role="menu"
      className="absolute top-9 right-1.5 z-10 min-w-44 rounded-lg bg-layer-pop p-1 shadow-[0_4px_16px_rgb(0_0_0/0.5)]"
    >
      {actions.map(({ label, icon: Icon, danger, run }) => (
        <button
          key={label}
          type="button"
          role="menuitem"
          onClick={() => {
            onClose()
            run()
          }}
          className={`flex h-8 w-full items-center gap-2 rounded-[5px] px-2 text-[13px] whitespace-nowrap outline-none hover:bg-fill-3 focus-visible:bg-fill-3 ${
            danger ? 'text-red-s' : 'text-label-2 hover:text-label-1'
          }`}
        >
          <Icon className="size-3.5" />
          {label}
        </button>
      ))}
    </div>
  )
}
