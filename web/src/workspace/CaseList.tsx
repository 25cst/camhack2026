import type { ReactNode } from 'react'
import { CloseIcon, PlayIcon, PlusIcon, ResetIcon, Spinner, StopIcon, SyncIcon } from '../components/icons'
import type { CaseStatus } from '../runner/protocol'
import type { CaseRun } from './caseRun'

const dotColor: Record<CaseStatus, string> = {
  passed: 'bg-green-s',
  failed: 'bg-red-s',
  error: 'bg-red-s',
  finished: 'bg-label-3',
}

/**
 * The test cases, top to bottom of the panel. The selected one is full
 * strength with a bar on its left; the others are dimmed, like the file tabs.
 */
export function CaseList({
  runs,
  active,
  modified,
  canRemove,
  canRun,
  onSelect,
  onRun,
  onStop,
  onAdd,
  onRemove,
  onReset,
}: {
  /** One per current test case. */
  runs: (CaseRun | null)[]
  active: number
  modified: boolean
  /** Only cases the player added can be removed. */
  canRemove(i: number): boolean
  /** Nothing is running, so a single case can be. */
  canRun: boolean
  onSelect(i: number): void
  onRun(i: number): void
  onStop(): void
  onAdd(): void
  onRemove(i: number): void
  onReset(): void
}) {
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label="Test cases"
      className="w-32 shrink-0 overflow-y-auto border-r border-border py-1"
    >
      {runs.map((r, i) => {
        const status = r?.result?.status
        const removable = canRemove(i)
        return (
          <div
            key={i}
            className={`group relative flex h-7 items-center gap-1.5 pl-3 text-sm ${
              i === active
                ? 'text-label-1 before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-r before:bg-label-1'
                : 'text-label-3 hover:text-label-2'
            }`}
          >
            {/* Covers the row so all of it selects the case; the × sits above it. */}
            <button
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Case ${i + 1}`}
              onClick={() => onSelect(i)}
              className="absolute inset-0"
            />
            <span className="pointer-events-none">Case {i + 1}</span>
            <span className="pointer-events-none flex size-3 items-center justify-center">
              {r?.paused ? (
                <span className="size-2 rounded-full bg-medium" title="Paused" />
              ) : r?.running ? (
                <Spinner className="size-3 text-label-3" />
              ) : (
                status && <span className={`size-2 rounded-full ${dotColor[status]}`} />
              )}
            </span>
            {/* Shown on hover at the row's end, like the job list on GitHub Actions. */}
            <span className="relative ml-auto hidden items-center pr-1 group-hover:flex">
              {r?.running ? (
                <RowAction label="Stop" title="Stop" onClick={onStop}>
                  <StopIcon />
                </RowAction>
              ) : (
                canRun && (
                  <RowAction
                    label={`${status ? 'Rerun' : 'Run'} case ${i + 1}`}
                    title={`${status ? 'Rerun' : 'Run'} this case`}
                    onClick={() => onRun(i)}
                  >
                    {status ? <SyncIcon /> : <PlayIcon />}
                  </RowAction>
                )
              )}
              {removable && (
                <RowAction label={`Remove case ${i + 1}`} title="Remove this case" onClick={() => onRemove(i)}>
                  <CloseIcon strokeWidth={2.5} />
                </RowAction>
              )}
            </span>
          </div>
        )
      })}
      <div className="flex h-7 items-center gap-1 pl-1.5">
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add test case"
          title="Add test case (copies the selected one)"
          className="flex size-6 items-center justify-center text-label-3 hover:text-label-1"
        >
          <PlusIcon className="size-4" />
        </button>
        {modified && (
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset test cases"
            title="Reset test cases"
            className="flex size-6 items-center justify-center text-label-3 hover:text-label-1"
          >
            <ResetIcon className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}

/** A borderless icon button, as GitHub shows on hover for re-running a job. */
function RowAction({ label, title, onClick, children }: { label: string; title: string; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={title}
      className="flex size-5 items-center justify-center rounded-md text-[14px] text-label-2 hover:bg-fill-4 hover:text-label-1"
    >
      {children}
    </button>
  )
}
