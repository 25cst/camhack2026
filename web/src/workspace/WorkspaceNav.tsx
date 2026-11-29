import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ListIcon, Logo, PlayIcon, SettingsIcon, StopIcon } from '../components/icons'
import { neighbours, type Problem } from '../problems'

interface Props {
  problem: Problem
  running: boolean
  compact: boolean
  onRun(): void
  onStop(): void
}

const iconButton =
  'flex size-8 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1'

export function WorkspaceNav({ problem, running, compact, onRun, onStop }: Props) {
  const { prev, next } = neighbours(problem.slug)
  const runShortcut = navigator.platform.startsWith('Mac') ? "⌘'" : "Ctrl+'"

  // One button that toggles between Run and Stop. Fixed width so swapping the
  // label doesn't shift the layout.
  const runGroup = (
    <button
      type="button"
      onClick={running ? onStop : onRun}
      title={running ? 'Stop' : `Run (${runShortcut})`}
      className={`flex h-8 w-[76px] items-center justify-center gap-1.5 rounded-[5px] bg-fill-2 text-sm font-medium hover:bg-fill-3 ${
        running ? 'text-label-2' : 'text-green-s'
      }`}
    >
      {running ? <StopIcon className="size-4" /> : <PlayIcon className="size-4" />}
      {running ? 'Stop' : 'Run'}
    </button>
  )

  return (
    <header className="relative flex h-12 shrink-0 items-center gap-1 px-2.5 sm:px-3">
      <Link to="/" className="mr-1 flex size-8 items-center justify-center" aria-label="Home">
        <Logo className="size-[22px]" />
      </Link>
      <div className="mx-1 h-4 w-px bg-divider" />
      <Link
        to="/problems"
        className="flex h-8 items-center gap-2 rounded-[5px] px-2 text-label-1 hover:bg-fill-3"
      >
        <ListIcon className="size-[18px] text-label-2" />
        <span className="font-medium max-sm:hidden">Problem List</span>
      </Link>
      {!compact && (
        <>
          <NeighbourLink problem={prev} label="Previous problem" icon={<ChevronLeft className="size-[18px]" />} />
          <NeighbourLink problem={next} label="Next problem" icon={<ChevronRight className="size-[18px]" />} />
        </>
      )}
      <div className="absolute left-1/2 -translate-x-1/2">{runGroup}</div>
      <Link to="/settings" className={`${iconButton} ml-auto`} aria-label="Settings" title="Settings">
        <SettingsIcon className="size-[18px]" />
      </Link>
    </header>
  )
}

function NeighbourLink({ problem, label, icon }: { problem?: Problem; label: string; icon: ReactNode }) {
  if (!problem) {
    return (
      <span className={`${iconButton} pointer-events-none opacity-40`} aria-label={label}>
        {icon}
      </span>
    )
  }
  return (
    <Link to={`/problems/${problem.slug}/description`} className={iconButton} aria-label={label} title={problem.title}>
      {icon}
    </Link>
  )
}
