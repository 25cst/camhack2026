import type { ReactNode } from 'react'
import { Spinner } from '../components/icons'
import type { LogLine } from '../runner/runState'

// Building blocks of the workspace's output panels: the problem console's
// tabs and the playground's Output tab.

export function Field({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-medium text-[rgb(239_242_246/0.6)]">
        {label}
        {aside}
      </div>
      {children}
    </div>
  )
}

export function ValueBox({ children, tone = 'normal' }: { children: ReactNode; tone?: 'normal' | 'error' }) {
  return (
    <div
      className={`rounded-lg px-3 py-2.5 font-mono text-sm whitespace-pre-wrap break-all ${
        tone === 'error' ? 'bg-red-bg text-red-s' : 'bg-fill-3 text-label-1'
      }`}
    >
      {children}
    </div>
  )
}

/** For an <input> or <textarea> in a Field, styled like a ValueBox. */
export const fieldInputClass =
  'block w-full rounded-lg border border-transparent bg-fill-3 px-3 py-2.5 font-mono text-sm text-label-1 outline-none focus:border-blue-s max-md:text-base'

export function Empty({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-24 items-center justify-center p-6 text-center text-sm text-label-3">{children}</div>
}

export interface Heading {
  text: string
  /** Text colour class, e.g. text-red-s. */
  color: string
}

/** What a run is doing, above its inputs and output. */
export function RunHeading({ heading, spinner, runtimeMs }: { heading: Heading; spinner: boolean; runtimeMs?: number }) {
  return (
    <div className="mb-4 flex items-baseline gap-2">
      <h2 className={`flex items-center gap-2 text-lg font-medium ${heading.color}`}>
        {spinner && <Spinner className="size-4" />}
        {heading.text}
      </h2>
      {runtimeMs !== undefined && <span className="text-xs text-label-3">Runtime: {Math.round(runtimeMs)} ms</span>}
    </div>
  )
}

/** What a run printed, in order, as it prints it; debug lines in italics, unless hidden. */
export function OutputLog({
  log,
  showDebug,
  onShowDebug,
  empty,
}: {
  log: LogLine[]
  showDebug: boolean
  onShowDebug(show: boolean): void
  /** Shown when nothing (visible) has been printed. */
  empty: string
}) {
  const shown = log.filter((l) => showDebug || l.stream === 'print')
  return (
    <Field
      label="Output"
      aside={
        <label className="flex cursor-pointer items-center gap-1.5 font-normal text-label-2 select-none">
          <input
            type="checkbox"
            checked={showDebug}
            onChange={(e) => onShowDebug(e.target.checked)}
            className="size-3.5 cursor-pointer accent-blue-s"
          />
          Show debug messages
        </label>
      }
    >
      <ValueBox>
        {shown.length === 0 ? (
          <span className="text-label-3">{empty}</span>
        ) : (
          shown.map((l, i) => (
            <div key={i} className={l.stream === 'debug' ? 'text-label-2 italic' : undefined}>
              {l.text || ' '}
            </div>
          ))
        )}
      </ValueBox>
    </Field>
  )
}
