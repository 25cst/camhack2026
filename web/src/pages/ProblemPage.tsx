import { useCallback, useEffect, useRef, useState } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { DescriptionIcon, EditorialIcon, TestcaseIcon } from '../components/icons'
import type { TabSpec } from '../components/PanelHeader'
import type { EditorHandle } from '../editor/CodeEditor'
import { keys, save } from '../lib/storage'
import { useIsMobile } from '../lib/useMediaQuery'
import { getProblem, type Problem } from '../problems'
import { ProblemDrawer } from '../problems/ProblemDrawer'
import { loadRunSettings } from '../runner/runSettings'
import { useRunner } from '../runner/useRunner'
import { CodePane } from '../workspace/CodePane'
import { ConsoleBody, type ConsoleTab } from '../workspace/ConsoleBody'
import { DescriptionView, EditorialView } from '../workspace/DescriptionView'
import { DesktopWorkspace, MobileWorkspace, TabbedPanel } from '../workspace/layout'
import { RunVerdict } from '../workspace/RunVerdict'
import { codeTab, diagramTab, networkTab } from '../workspace/tabs'
import { useDebugKeys } from '../workspace/useDebugKeys'
import { useTestCases } from '../workspace/useTestCases'
import { useWorkspaceFiles } from '../workspace/useWorkspaceFiles'
import { ProblemLinks, WorkspaceNav } from '../workspace/WorkspaceNav'

type LeftTab = 'description' | 'editorial'
type MobileTab = LeftTab | 'code' | ConsoleTab

const leftTabs: TabSpec<LeftTab>[] = [
  { id: 'description', label: 'Description', icon: DescriptionIcon, iconClass: 'text-blue-s' },
  { id: 'editorial', label: 'Editorial', icon: EditorialIcon, iconClass: 'text-medium' },
]
const baseConsoleTabs: TabSpec<ConsoleTab>[] = [
  { id: 'testcase', label: 'Testcase', icon: TestcaseIcon, iconClass: 'text-green-s' },
  networkTab,
]

export function ProblemPage() {
  const { slug } = useParams()
  const problem = getProblem(slug)
  if (!problem) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-layer-1 text-label-2">
        <p>That problem doesn't exist.</p>
        <Link to="/problems" className="text-blue-s hover:underline">
          Back to the problem list
        </Link>
      </div>
    )
  }
  // Keyed so every piece of state resets when moving between problems.
  return <Workspace key={problem.slug} problem={problem} />
}

function Workspace({ problem }: { problem: Problem }) {
  const { tab } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const isMobile = useIsMobile()
  const editor = useRef<EditorHandle>(null)
  const files = useWorkspaceFiles(problem, editor)
  const testCases = useTestCases(problem)
  const { state: run, run: startRun, cancel, debug, setBreakpoints } = useRunner()
  const [listOpen, setListOpen] = useState(false)
  const closeList = useCallback(() => setListOpen(false), [])

  // -------------------------------------------------------------- tabs
  const consoleTabs: TabSpec<ConsoleTab>[] = problem.diagram ? [...baseConsoleTabs, diagramTab] : baseConsoleTabs
  const leftTab: LeftTab = tab === 'editorial' ? 'editorial' : 'description'
  // Keep the query string (e.g. ?engine=mock) when switching tabs.
  const setLeftTab = (t: LeftTab) => navigate({ pathname: `/problems/${problem.slug}/${t}`, search }, { replace: true })
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('testcase')
  const [mobilePane, setMobilePane] = useState<'left' | 'code' | 'console'>('left')
  const mobileTabs: TabSpec<MobileTab>[] = [...leftTabs, codeTab, ...consoleTabs]
  const mobileActive: MobileTab = mobilePane === 'left' ? leftTab : mobilePane === 'code' ? 'code' : consoleTab
  const selectMobile = (t: MobileTab) => {
    if (t === 'description' || t === 'editorial') {
      setMobilePane('left')
      setLeftTab(t)
    } else if (t === 'code') {
      setMobilePane('code')
    } else {
      setMobilePane('console')
      setConsoleTab(t)
    }
  }

  // -------------------------------------------------------------- running
  /** Runs the given cases, or all of them, as many at once as the settings say. */
  const runCases = (targets?: number[]) => {
    if (run.status === 'running') return
    const cases = testCases.cases.map((inputs) => ({ inputs, expected: testCases.expectedFor(inputs) }))
    startRun({
      problem: problem.slug,
      files: files.current(),
      cases,
      targets,
      timeLimitMs: problem.timeLimitMs,
      parallel: loadRunSettings().parallelCases,
      // Show where it stopped: its case in the console, its file in the editor.
      onPaused: (at) => {
        testCases.select(at.case)
        files.select(at.file)
        if (isMobile) setMobilePane('code')
      },
    })
    // Stay on whichever console tab is open: each shows the run as it happens.
    if (isMobile) setMobilePane('console')
  }

  const onRun = () => runCases()
  const onRunCase = (i: number) => {
    testCases.select(i)
    runCases([i])
  }

  useDebugKeys(run.paused !== null, debug)

  useEffect(() => {
    // Only a run of every case counts: rerun cases may have passed with older code.
    if (run.verdict === 'Accepted' && run.full) save(keys.solved(problem.slug), true)
  }, [run.verdict, run.full, problem.slug])

  // -------------------------------------------------------------- views
  const description = leftTab === 'description' ? <DescriptionView problem={problem} /> : <EditorialView problem={problem} />
  const codePane = (
    <CodePane
      files={files}
      diagnostics={run.diagnostics}
      paused={run.paused}
      editorRef={editor}
      onBreakpoints={setBreakpoints}
      onRun={onRun}
    />
  )
  const consoleBody = (
    <ConsoleBody
      tab={consoleTab}
      problem={problem}
      run={run}
      testCases={testCases}
      files={files}
      onRunCase={onRunCase}
      onStop={cancel}
      onOpenFile={(name) => {
        files.select(name)
        if (isMobile) setMobilePane('code')
      }}
    />
  )

  const nav = (
    <WorkspaceNav run={run} onRun={onRun} onStop={cancel} onDebug={debug}>
      <ProblemLinks problem={problem} compact={isMobile} listOpen={listOpen} onToggleList={() => setListOpen((o) => !o)} />
    </WorkspaceNav>
  )
  const list = <ProblemDrawer open={listOpen} current={problem} onClose={closeList} />

  if (isMobile) {
    return (
      <MobileWorkspace
        nav={nav}
        overlay={list}
        tabs={mobileTabs}
        active={mobileActive}
        onSelect={selectMobile}
        right={mobilePane === 'console' && <RunVerdict run={run} />}
        pane={mobilePane}
        panes={{ left: description, code: codePane, console: consoleBody }}
      />
    )
  }

  return (
    <DesktopWorkspace nav={nav} overlay={list}>
      <Group orientation="horizontal" className="h-full">
        <Panel id="left" defaultSize="50%" minSize="20%">
          <TabbedPanel tabs={leftTabs} active={leftTab} onSelect={setLeftTab}>
            {description}
          </TabbedPanel>
        </Panel>
        <Separator className="w-2" />
        <Panel id="right" defaultSize="50%" minSize="25%">
          <Group orientation="vertical" className="h-full">
            <Panel id="code" defaultSize="62%" minSize="15%">
              <TabbedPanel tabs={[codeTab]} active="code" onSelect={() => editor.current?.focus()}>
                {codePane}
              </TabbedPanel>
            </Panel>
            <Separator className="h-2" />
            <Panel id="console" defaultSize="38%" minSize="10%">
              <TabbedPanel tabs={consoleTabs} active={consoleTab} onSelect={(t) => setConsoleTab(t)} right={<RunVerdict run={run} />}>
                {consoleBody}
              </TabbedPanel>
            </Panel>
          </Group>
        </Panel>
      </Group>
    </DesktopWorkspace>
  )
}
