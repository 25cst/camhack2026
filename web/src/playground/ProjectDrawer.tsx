import { useEffect } from 'react'
import { CloseIcon, FolderIcon } from '../components/icons'
import { plural } from '../lib/plural'
import { blankProject, demoProjects, type Project } from '.'

interface Props {
  open: boolean
  current: Project
  onOpenProject(project: Project): void
  onClose(): void
}

/**
 * The project list, sliding in over the left of the workspace. Picking a
 * project opens it; Escape or a click outside closes the list.
 */
export function ProjectDrawer({ open, current, onOpenProject, onClose }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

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
          <Heading>Demos</Heading>
          {demoProjects.map((p) => (
            <ProjectRow key={p.slug} project={p} active={p.slug === current.slug} onOpen={() => onOpenProject(p)} />
          ))}
          <Heading>Start from scratch</Heading>
          <ProjectRow
            project={blankProject}
            active={current.slug === blankProject.slug}
            onOpen={() => onOpenProject(blankProject)}
          />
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

function ProjectRow({ project, active, onOpen }: { project: Project; active: boolean; onOpen(): void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active}
      className={`mb-1 block w-full rounded-lg px-3 py-2.5 text-left ${active ? 'bg-fill-3' : 'hover:bg-fill-2'}`}
    >
      <div className="flex items-baseline gap-2">
        <span className="font-medium text-label-1">{project.title}</span>
        <span className="ml-auto shrink-0 text-xs text-label-3">{plural(project.files.length, 'file')}</span>
      </div>
      {project.summary && <div className="mt-0.5 text-[13px] leading-5 text-label-2">{project.summary}</div>}
    </button>
  )
}
