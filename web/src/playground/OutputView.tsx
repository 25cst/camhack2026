import { useEffect, useRef, useState } from 'react'
import { Markdown } from '../components/Markdown'
import type { RunState } from '../runner/runState'
import type { CaseRun } from '../workspace/caseRun'
import { Field, fieldInputClass, OutputLog, RunHeading, ValueBox, type Heading } from '../workspace/ui'
import type { Project } from '.'

/** What the run is doing, as the Output tab's heading. */
function heading(run: RunState, r: CaseRun | null): Heading | null {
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
  const title = heading(run, caseRun)
  const result = caseRun?.result
  const error = result?.error ?? (run.status === 'done' ? run.message : null)

  // Follow new output while scrolled to the bottom, like a terminal.
  const scroller = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  useEffect(() => {
    const el = scroller.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [caseRun?.log.length, showDebug])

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
        <RunHeading heading={title} spinner={run.status === 'running' && !caseRun?.paused} runtimeMs={result?.runtimeMs} />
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
          className={fieldInputClass}
        />
      </Field>

      {caseRun ? (
        <OutputLog
          log={caseRun.log}
          showDebug={showDebug}
          onShowDebug={setShowDebug}
          empty={caseRun.running ? 'Nothing printed yet…' : '(empty)'}
        />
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
