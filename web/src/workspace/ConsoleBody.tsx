import type { ReactNode } from 'react'
import type { Problem } from '../problems'
import type { RunState, Verdict } from '../runner/runState'
import { CaseList } from './CaseList'
import { caseRun } from './caseRun'
import { DiagramView } from './DiagramView'
import { NetworkView } from './NetworkView'
import { TestcaseView } from './TestcaseView'
import { ValueBox } from './ui'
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
  onRunCase,
  onStop,
}: {
  tab: ConsoleTab
  problem: Problem
  run: RunState
  testCases: TestCases
  files: WorkspaceFiles
  /** A file node in the diagram was clicked. */
  onOpenFile(name: string): void
  /** Run (or rerun) just this case. */
  onRunCase(i: number): void
  onStop(): void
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
          hasCheck={problem.hasCheck}
          run={selectedRun}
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
          dropped={run.requestsDropped[selected]}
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
        canRun={run.status !== 'running'}
        onSelect={testCases.select}
        onRun={onRunCase}
        onStop={onStop}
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

/** Verdicts where no test case got to run. */
const runLevel = new Set<Verdict>(['Compile Error', 'Runtime Unavailable', 'Internal Error'])

/** Compile errors and the like: nothing ran, whichever case is selected. */
function RunBanner({ run }: { run: RunState }) {
  if (!run.verdict || !runLevel.has(run.verdict) || !run.message) return null
  return (
    <div className="shrink-0 px-5 pt-4">
      <ValueBox tone={run.verdict === 'Runtime Unavailable' ? 'normal' : 'error'}>{run.message}</ValueBox>
    </div>
  )
}
