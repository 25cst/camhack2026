import { useState, type ReactNode } from 'react'
import { CloseIcon, PlusIcon, ResetIcon, Spinner } from '../components/icons'
import { plural } from '../lib/plural'
import type { Problem } from '../problems'
import type { CaseStatus } from '../runner/protocol'
import type { NetworkEntry, RunState, Verdict } from '../runner/useRunner'
import { caseRun, type CaseInputs, type CaseRun } from './caseRun'
import { DiagramView } from './DiagramView'
import type { TestCases } from './useTestCases'
import type { WorkspaceFiles } from './useWorkspaceFiles'

// The console panel: a vertical list of test cases shared by every tab
// (Testcase, Network, Diagram), and the selected case's view beside it.

export type ConsoleTab = 'testcase' | 'network' | 'diagram'

export function ConsoleBody({
  tab,
  problem,
  run,
  testCases,
  files,
  onOpenFile,
}: {
  tab: ConsoleTab
  problem: Problem
  run: RunState
  testCases: TestCases
  files: WorkspaceFiles
  /** A file node in the diagram was clicked. */
  onOpenFile(name: string): void
}) {
  const { cases, selected } = testCases
  const runs = cases.map((inputs, i) => caseRun(run, i, inputs))
  const selectedRun = runs[selected]
  const inputs = cases[selected]

  let view: ReactNode
  switch (tab) {
    case 'testcase':
      view = (
        <TestcaseView
          params={problem.tests.params}
          inputs={inputs}
          expected={testCases.expectedFor(inputs)}
          run={selectedRun}
          runStatus={run.status}
          onChange={testCases.setInput}
        />
      )
      break
    case 'network':
      view = (
        <NetworkView
          // Collapse expanded requests when the run or case changes.
          key={`${run.runId}:${selected}`}
          requests={selectedRun ? run.requests.filter((r) => r.case === selected) : []}
          run={selectedRun}
        />
      )
      break
    case 'diagram':
      view = problem.diagram && (
        <DiagramView
          load={problem.diagram}
          files={files.saved}
          inputs={inputs}
          fromRun={selectedRun ? run.diagrams[selected] : undefined}
          activeFile={files.active}
          onSelectFile={onOpenFile}
        />
      )
      break
  }

  return (
    <div className="flex h-full min-h-0">
      <CaseList
        runs={runs}
        active={selected}
        modified={testCases.modified}
        canRemove={testCases.isCustom}
        onSelect={testCases.select}
        onAdd={testCases.add}
        onRemove={testCases.remove}
        onReset={testCases.reset}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <RunBanner run={run} />
        <div className="min-h-0 flex-1">{view}</div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- shared bits

const dotColor: Record<CaseStatus, string> = {
  passed: 'bg-green-s',
  failed: 'bg-red-s',
  error: 'bg-red-s',
  finished: 'bg-label-3',
}

const verdictColor: Partial<Record<Verdict, string>> = {
  Accepted: 'text-green-s',
  'Wrong Answer': 'text-red-s',
  'Runtime Error': 'text-red-s',
  'Compile Error': 'text-red-s',
  'Time Limit Exceeded': 'text-red-s',
  'Internal Error': 'text-red-s',
  Cancelled: 'text-label-2',
}

/** Verdicts where no test case got to run. */
const runLevel = new Set<Verdict>(['Compile Error', 'Runtime Unavailable', 'Internal Error'])

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="mb-2 text-xs font-medium text-[rgb(239_242_246/0.6)]">{label}</div>
      {children}
    </div>
  )
}

function ValueBox({ children, tone = 'normal' }: { children: ReactNode; tone?: 'normal' | 'error' }) {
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

function Empty({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-24 items-center justify-center p-6 text-center text-sm text-label-3">{children}</div>
}

// ----------------------------------------------------------------- case list

/** The last run's overall verdict, for the console's tab bar. */
export function RunVerdict({ run }: { run: RunState }) {
  if (run.status === 'running') {
    return (
      <span className="flex items-center gap-1.5 px-2 text-xs font-medium text-label-2">
        <Spinner className="size-3" /> Running…
      </span>
    )
  }
  if (!run.verdict) return null
  return <span className={`px-2 text-xs font-medium ${verdictColor[run.verdict] ?? 'text-label-2'}`}>{run.verdict}</span>
}

/**
 * The test cases, top to bottom of the panel. The selected one is full
 * strength with a bar on its left; the others are dimmed, like the file tabs.
 */
function CaseList({
  runs,
  active,
  modified,
  canRemove,
  onSelect,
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
  onSelect(i: number): void
  onAdd(): void
  onRemove(i: number): void
  onReset(): void
}) {
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label="Test cases"
      className="w-24 shrink-0 overflow-y-auto border-r border-border py-1"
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
            {/* The case's status, swapped for × on hover when it can be removed. */}
            <span
              className={`pointer-events-none flex size-3 items-center justify-center ${removable ? 'group-hover:hidden' : ''}`}
            >
              {r?.running ? (
                <Spinner className="size-3 text-label-3" />
              ) : (
                status && <span className={`size-2 rounded-full ${dotColor[status]}`} />
              )}
            </span>
            {removable && (
              <button
                type="button"
                onClick={() => onRemove(i)}
                aria-label={`Remove case ${i + 1}`}
                className="relative hidden size-3 items-center justify-center text-label-3 group-hover:flex hover:text-label-1"
              >
                <CloseIcon className="size-2.5" strokeWidth={3} />
              </button>
            )}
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

/** Compile errors and the like: nothing ran, whichever case is selected. */
function RunBanner({ run }: { run: RunState }) {
  if (!run.verdict || !runLevel.has(run.verdict) || !run.message) return null
  return (
    <div className="shrink-0 px-5 pt-4">
      <ValueBox tone={run.verdict === 'Runtime Unavailable' ? 'normal' : 'error'}>{run.message}</ValueBox>
    </div>
  )
}

// ------------------------------------------------------------------ Testcase

function caseHeading(r: CaseRun, runStatus: RunState['status']): { text: string; color: string } | null {
  if (r.running) return { text: 'Running…', color: 'text-label-2' }
  const result = r.result
  if (!result) return runStatus === 'running' ? { text: 'Waiting…', color: 'text-label-3' } : null
  switch (result.status) {
    case 'passed':
      return { text: 'Passed', color: 'text-green-s' }
    case 'failed':
      return { text: 'Wrong Answer', color: 'text-red-s' }
    case 'error':
      return { text: result.error?.startsWith('Time Limit') ? 'Time Limit Exceeded' : 'Runtime Error', color: 'text-red-s' }
    case 'finished':
      return { text: 'Finished', color: 'text-label-1' }
  }
}

/** The selected case's inputs (editable), then its output and expected output. */
function TestcaseView({
  params,
  inputs,
  expected,
  run,
  runStatus,
  onChange,
}: {
  params: string[]
  inputs: CaseInputs
  /** From the problem's tests; null for custom cases. */
  expected: string | null
  run: CaseRun | null
  runStatus: RunState['status']
  onChange(param: string, value: string): void
}) {
  const heading = run && caseHeading(run, runStatus)
  const result = run?.result

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      {heading && (
        <div className="mb-4 flex items-baseline gap-2">
          <h2 className={`flex items-center gap-2 text-lg font-medium ${heading.color}`}>
            {run.running && <Spinner className="size-4" />}
            {heading.text}
          </h2>
          {result && <span className="text-xs text-label-3">Runtime: {Math.round(result.runtimeMs)} ms</span>}
        </div>
      )}

      {params.length === 0 && <div className="mb-4 text-sm text-label-3">This problem has no inputs.</div>}
      {params.map((param) => (
        <Field key={param} label={`${param} =`}>
          <textarea
            value={inputs[param] ?? ''}
            onChange={(e) => onChange(param, e.target.value)}
            rows={Math.max(1, (inputs[param] ?? '').split('\n').length)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="block w-full resize-none rounded-lg border border-transparent bg-fill-3 px-3 py-2.5 font-mono text-sm text-label-1 outline-none [field-sizing:content] focus:border-blue-s max-md:text-base"
          />
        </Field>
      ))}

      {result?.error ? (
        <Field label="Error">
          <ValueBox tone="error">{result.error}</ValueBox>
        </Field>
      ) : (
        result && (
          <Field label="Output">
            <ValueBox>{result.output || <span className="text-label-3">(empty)</span>}</ValueBox>
          </Field>
        )
      )}

      <Field label="Expected">
        <ValueBox>
          {expected === null ? (
            <span className="text-label-3">No expected output for a custom test case.</span>
          ) : (
            expected || <span className="text-label-3">(empty)</span>
          )}
        </ValueBox>
      </Field>
    </div>
  )
}

// ------------------------------------------------------------------- Network

function StatusBadge({ entry }: { entry: NetworkEntry }) {
  if (entry.status === undefined) return <Spinner className="size-3.5 text-label-3" />
  if (entry.status === null) return <span className="text-red-s">failed</span>
  const color = entry.status < 300 ? 'text-green-s' : entry.status < 400 ? 'text-blue-s' : 'text-red-s'
  return <span className={color}>{entry.status}</span>
}

/** Requests the selected case made with SEND. */
function NetworkView({ requests, run }: { requests: NetworkEntry[]; run: CaseRun | null }) {
  const [open, setOpen] = useState<number | null>(null)

  if (!run) return <Empty>Requests your program makes with SEND will appear here when you run this case.</Empty>
  if (requests.length === 0) {
    return <Empty>{run.running || !run.result ? 'No requests yet…' : 'This case made no requests.'}</Empty>
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <div className="mb-2 text-xs text-label-3">{plural(requests.length, 'request')}</div>
      <div className="font-mono text-[13px]">
        {requests.map((entry, i) => {
          const expanded = open === entry.id
          return (
            <div key={entry.id} className={`rounded-lg ${i % 2 === 0 ? 'bg-fill-1' : ''}`}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : entry.id)}
                aria-expanded={expanded}
                className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-fill-3"
              >
                <span className="flex w-11 shrink-0 items-center">
                  <StatusBadge entry={entry} />
                </span>
                <span className="w-8 shrink-0 text-label-3">{entry.method}</span>
                <span className="min-w-0 flex-1 truncate text-label-1" title={entry.url}>
                  {entry.url}
                </span>
                <span className="w-14 shrink-0 text-right text-label-3">
                  {entry.durationMs === undefined ? '' : `${Math.round(entry.durationMs)} ms`}
                </span>
              </button>
              {expanded && (
                <div className="space-y-3 px-3 pt-1 pb-3">
                  <div className="text-xs break-all text-label-2">{entry.url}</div>
                  {entry.error ? (
                    <ValueBox tone="error">
                      {entry.error}
                      {/fetch/i.test(entry.error) &&
                        '\n\nIf the server is up, the browser may have blocked it: the response needs an Access-Control-Allow-Origin header.'}
                    </ValueBox>
                  ) : entry.status === undefined ? (
                    <ValueBox>
                      <span className="text-label-3">Waiting for response…</span>
                    </ValueBox>
                  ) : (
                    <ValueBox>{entry.body || <span className="text-label-3">(empty body)</span>}</ValueBox>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
