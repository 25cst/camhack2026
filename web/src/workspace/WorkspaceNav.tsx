import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconLabel } from '../components/IconLabel'
import {
  ChevronLeft,
  ChevronRight,
  ContinueIcon,
  ListIcon,
  Logo,
  PlayIcon,
  SettingsIcon,
  StepIcon,
  StopIcon,
} from '../components/icons'
import { neighbours, type Problem } from '../problems'
import type { DebugCommand } from '../runner/protocol'
import type { RunState } from '../runner/runState'

interface RunControlsProps {
  run: RunState
  onRun(): void
  onStop(): void
  onDebug(command: DebugCommand): void
}

const iconButton =
  'flex size-8 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1'

/** The workspace's nav bar: home, then `children` (where this workspace is), Run in the middle, Settings. */
export function WorkspaceNav({ children, ...controls }: RunControlsProps & { children: ReactNode }) {
  return (
    <header className="relative flex h-12 shrink-0 items-center gap-1 px-2.5 sm:px-3">
      <Link to="/" className="mr-1 flex size-8 items-center justify-center" aria-label="Home">
        <Logo className="size-[22px]" />
      </Link>
      <div className="mx-1 h-4 w-px bg-divider" />
      {children}
      <RunControls {...controls} />
      <SettingsLink />
    </header>
  )
}

/** The problem page's place in the nav bar: the problem list, and on wider screens, the problems either side. */
export function ProblemLinks({
  problem,
  compact,
  listOpen,
  onToggleList,
}: {
  problem: Problem
  compact: boolean
  listOpen: boolean
  onToggleList(): void
}) {
  const { prev, next } = neighbours(problem.slug)
  return (
    <>
      <button
        type="button"
        onClick={onToggleList}
        aria-expanded={listOpen}
        title="Problem List"
        className={`flex h-8 items-center rounded-[5px] px-2 text-label-1 hover:bg-fill-3 ${listOpen ? 'bg-fill-3' : ''}`}
      >
        <IconLabel icon={ListIcon} text="Problem List" iconOnlyOnPhones />
      </button>
      {!compact && (
        <>
          <NeighbourLink problem={prev} label="Previous problem" icon={<ChevronLeft className="size-[18px]" />} />
          <NeighbourLink problem={next} label="Next problem" icon={<ChevronRight className="size-[18px]" />} />
        </>
      )}
    </>
  )
}

function SettingsLink() {
  return (
    <Link to="/settings" className={`${iconButton} ml-auto`} aria-label="Settings" title="Settings">
      <SettingsIcon className="size-[18px]" />
    </Link>
  )
}

/** Run / Stop, centred in the nav bar, with Continue and Step beside it while paused. */
function RunControls({ run, onRun, onStop, onDebug }: RunControlsProps) {
  const running = run.status === 'running'
  const paused = run.paused !== null
  const runShortcut = navigator.platform.startsWith('Mac') ? "⌘'" : "Ctrl+'"
  return (
    <div className="absolute left-1/2 -translate-x-1/2">
      {/* One button that toggles between Run and Stop, styled like GitHub's
          default button. Fixed width so swapping the label doesn't shift the layout. */}
      <button
        type="button"
        onClick={running ? onStop : onRun}
        title={running ? 'Stop' : `Run (${runShortcut})`}
        className="flex h-8 w-[84px] items-center justify-center gap-2 rounded-md border border-divider bg-fill-2 text-sm font-medium text-label-1 hover:border-label-3 hover:bg-fill-3"
      >
        <span className="flex text-label-2">{running ? <StopIcon className="size-4" /> : <PlayIcon className="size-4" />}</span>
        {running ? 'Stop' : 'Run'}
      </button>
      {/* Beside Run rather than with it, so Run doesn't move when they appear. */}
      {paused && (
        <div className="absolute top-0 left-full ml-1.5 flex gap-1.5">
          <DebugButton label="Continue" shortcut="F8" onClick={() => onDebug('continue')}>
            <ContinueIcon className="size-4" />
          </DebugButton>
          <DebugButton label="Step" shortcut="F10" onClick={() => onDebug('step')}>
            <StepIcon className="size-4" />
          </DebugButton>
        </div>
      )}
    </div>
  )
}

/** Shown beside Stop while paused at a breakpoint. */
function DebugButton({
  label,
  shortcut,
  onClick,
  children,
}: {
  label: string
  shortcut: string
  onClick(): void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={`${label} (${shortcut})`}
      className="flex size-8 items-center justify-center rounded-md border border-divider bg-fill-2 text-label-1 hover:border-label-3 hover:bg-fill-3"
    >
      {children}
    </button>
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
