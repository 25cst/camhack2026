import { useEffect, useRef, useState } from 'react'
import { Spinner } from '../components/icons'
import { Markdown } from '../components/Markdown'
import type { RunState } from '../runner/useRunner'
import type { CaseRun } from '../workspace/caseRun'
import { Field, ValueBox } from '../workspace/console'
import type { Project } from '.'

/** What the run is doing, as the Output tab's heading. */
function heading(run: RunState, r: CaseRun | null): { text: string; color: string } | null {
  if (r?.paused) return { text: `Paused at ${r.paused.file}, line ${r.paused.line}`, color: 'text-medium' }
  if (run.status === 'running') return { text: 'Running…', color: 'text-label-2' }
  switch (run.verdict) {
    case null:
      return null
    case 'Finished':
      return { text: 'Finished', color: 'text-label-1' }
    case 'Cancelled':
      return { text: 'Stopped', color: 'text-label-2' }
    case 'Runtime Unavailable':
      return { text: run.verdict, color: 'text-label-2' }
    default:
      return { text: run.verdict, color: 'text-red-s' }
  }
}

/**
 * The playground's input, and everything the run printed, as it
 * prints it. Before the first run, the project's description.
 */
export function OutputView({
  project,
  nodes,
  inputNode,
  input,
  onInputChange,
  run,
  caseRun,
}: {
  project: Project
  /** Every node's name (its file name without the extension). */
  nodes: string[]
  /** The node the input goes to. */
  inputNode: string
  input: string
  onInputChange(node: string, value: string): void
  run: RunState
  /** The run's only case; null before it starts, or once the input is edited. */
  caseRun: CaseRun | null
}) {
  const [showDebug, setShowDebug] = useState(true)
  const shown = caseRun?.log.filter((l) => showDebug || l.stream === 'print') ?? []
  const title = heading(run, caseRun)
  const result = caseRun?.result
  const error = result?.error ?? (run.status === 'done' ? run.message : null)

  // Follow new output while scrolled to the bottom, like a terminal.
  const scroller = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  useEffect(() => {
    const el = scroller.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [shown.length])

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        const el = e.currentTarget
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
      }}
      className="h-full overflow-y-auto px-5 py-4"
    >
      {title && (
        <div className="mb-4 flex items-baseline gap-2">
          <h2 className={`flex items-center gap-2 text-lg font-medium ${title.color}`}>
            {run.status === 'running' && !caseRun?.paused && <Spinner className="size-4" />}
            {title.text}
          </h2>
          {result && <span className="text-xs text-label-3">Runtime: {Math.round(result.runtimeMs)} ms</span>}
        </div>
      )}

      <Field
        label={`${inputNode} =`}
        aside={
          <label className="flex items-center gap-1.5 font-normal text-label-3">
            put on the queue of
            <select
              value={inputNode}
              onChange={(e) => onInputChange(e.target.value, input)}
              aria-label="Node the input goes to"
              className="rounded-[5px] bg-fill-3 px-1.5 py-0.5 font-mono text-label-1 outline-none focus:ring-1 focus:ring-blue-s"
            >
              {nodes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            at the start
          </label>
        }
      >
        <input
          value={input}
          onChange={(e) => onInputChange(inputNode, e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="block w-full rounded-lg border border-transparent bg-fill-3 px-3 py-2.5 font-mono text-sm text-label-1 outline-none focus:border-blue-s max-md:text-base"
        />
      </Field>

      {caseRun ? (
        <Field
          label="Output"
          aside={
            <label className="flex cursor-pointer items-center gap-1.5 font-normal text-label-2 select-none">
              <input
                type="checkbox"
                checked={showDebug}
                onChange={(e) => setShowDebug(e.target.checked)}
                className="size-3.5 cursor-pointer accent-blue-s"
              />
              Show debug messages
            </label>
          }
        >
          <ValueBox>
            {shown.length === 0 ? (
              <span className="text-label-3">{caseRun.running ? 'Nothing printed yet…' : '(empty)'}</span>
            ) : (
              shown.map((l, i) => (
                <div key={i} className={l.stream === 'debug' ? 'text-label-2 italic' : undefined}>
                  {l.text || ' '}
                </div>
              ))
            )}
          </ValueBox>
        </Field>
      ) : (
        run.status === 'idle' && (
          <Field label={`About ${project.title}`}>
            <div className="text-label-2">
              <Markdown>{project.description}</Markdown>
            </div>
          </Field>
        )
      )}

      {error && (
        <Field label="Error">
          <ValueBox tone={run.verdict === 'Runtime Unavailable' ? 'normal' : 'error'}>{error}</ValueBox>
        </Field>
      )}
    </div>
  )
}
