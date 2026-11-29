import { useEffect, useRef, useState } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  CodeIcon,
  DescriptionIcon,
  DiagramIcon,
  EditorialIcon,
  NetworkIcon,
  TestcaseIcon,
} from '../components/icons'
import { PanelHeader, PanelShell, type TabSpec } from '../components/PanelHeader'
import type { EditorHandle } from '../editor/CodeEditor'
import { keys, save } from '../lib/storage'
import { useIsMobile } from '../lib/useMediaQuery'
import { getProblem, type Problem } from '../problems'
import { loadNetworkSettings } from '../runner/network'
import type { Breakpoints } from '../runner/protocol'
import { engineFromUrl } from '../runner/runner'
import { useRunner } from '../runner/useRunner'
import { CodePane } from '../workspace/CodePane'
import { ConsoleBody, RunVerdict, type ConsoleTab } from '../workspace/console'
import { DescriptionView, EditorialView } from '../workspace/DescriptionView'
import { useTestCases } from '../workspace/useTestCases'
import { useWorkspaceFiles } from '../workspace/useWorkspaceFiles'
import { WorkspaceNav } from '../workspace/WorkspaceNav'

type LeftTab = 'description' | 'editorial'
type MobileTab = LeftTab | 'code' | ConsoleTab

const leftTabs: TabSpec<LeftTab>[] = [
  { id: 'description', label: 'Description', icon: DescriptionIcon, iconClass: 'text-blue-s' },
  { id: 'editorial', label: 'Editorial', icon: EditorialIcon, iconClass: 'text-medium' },
]
const codeTab: TabSpec<'code'> = { id: 'code', label: 'Code', icon: CodeIcon, iconClass: 'text-green-s' }
const baseConsoleTabs: TabSpec<ConsoleTab>[] = [
  { id: 'testcase', label: 'Testcase', icon: TestcaseIcon, iconClass: 'text-green-s' },
  { id: 'network', label: 'Network', icon: NetworkIcon, iconClass: 'text-blue-s' },
]
const diagramTab: TabSpec<ConsoleTab> = { id: 'diagram', label: 'Diagram', icon: DiagramIcon, iconClass: 'text-green-s' }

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
  const [engine] = useState(engineFromUrl)
  const { state: run, run: startRun, cancel, debug, setBreakpoints } = useRunner(engine)
  /** Every file's breakpoints, as the editor last reported them. */
  const breakpoints = useRef<Breakpoints>({})
  const onBreakpoints = (b: Breakpoints) => {
    breakpoints.current = b
    setBreakpoints(b)
  }

  // -------------------------------------------------------------- tabs
  const consoleTabs = problem.diagram ? [...baseConsoleTabs, diagramTab] : baseConsoleTabs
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
  /** Runs the given cases one after another, or all of them. */
  const runCases = (targets?: number[]) => {
    if (run.status === 'running') return
    const cases = testCases.cases.map((inputs) => ({ inputs, expected: testCases.expectedFor(inputs) }))
    startRun({
      problem: problem.slug,
      files: files.current(),
      cases,
      targets,
      timeLimitMs: problem.timeLimitMs,
      network: loadNetworkSettings(),
      breakpoints: breakpoints.current,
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

  // F8 continues and F10 steps, as in browser devtools.
  const paused = run.paused !== null
  useEffect(() => {
    if (!paused) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F8' && e.key !== 'F10') return
      e.preventDefault()
      debug(e.key === 'F8' ? 'continue' : 'step')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, debug])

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
      onBreakpoints={onBreakpoints}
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
    <WorkspaceNav
      problem={problem}
      running={run.status === 'running'}
      paused={run.paused !== null}
      compact={isMobile}
      onRun={onRun}
      onStop={cancel}
      onDebug={debug}
    />
  )

  if (isMobile) {
    return (
      <div className="flex h-dvh flex-col bg-layer-0">
        {nav}
        {/* Edge to edge on phones: no gutters or rounded panel. */}
        <div className="flex min-h-0 flex-1 flex-col bg-layer-2 pb-[env(safe-area-inset-bottom)]">
          <PanelHeader
            tabs={mobileTabs}
            active={mobileActive}
            onSelect={selectMobile}
            right={mobilePane === 'console' && <RunVerdict run={run} />}
          />
          <div className="relative min-h-0 flex-1">
            <div className={mobilePane === 'left' ? 'h-full' : 'hidden'}>{description}</div>
            {/* Kept mounted so the editor keeps its undo history and cursor. */}
            <div className={mobilePane === 'code' ? 'h-full' : 'hidden'}>{codePane}</div>
            <div className={mobilePane === 'console' ? 'h-full' : 'hidden'}>{consoleBody}</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-layer-0">
      {nav}
      <div className="min-h-0 flex-1 px-2.5 pb-2.5">
        <Group orientation="horizontal" className="h-full">
          <Panel id="left" defaultSize="50%" minSize="20%">
            <PanelShell>
              <PanelHeader tabs={leftTabs} active={leftTab} onSelect={setLeftTab} />
              <div className="min-h-0 flex-1">{description}</div>
            </PanelShell>
          </Panel>
          <Separator className="w-2" />
          <Panel id="right" defaultSize="50%" minSize="25%">
            <Group orientation="vertical" className="h-full">
              <Panel id="code" defaultSize="62%" minSize="15%">
                <PanelShell>
                  <PanelHeader tabs={[codeTab]} active="code" onSelect={() => editor.current?.focus()} />
                  <div className="min-h-0 flex-1">{codePane}</div>
                </PanelShell>
              </Panel>
              <Separator className="h-2" />
              <Panel id="console" defaultSize="38%" minSize="10%">
                <PanelShell>
                  <PanelHeader
                    tabs={consoleTabs}
                    active={consoleTab}
                    onSelect={(t) => setConsoleTab(t)}
                    right={<RunVerdict run={run} />}
                  />
                  <div className="min-h-0 flex-1">{consoleBody}</div>
                </PanelShell>
              </Panel>
            </Group>
          </Panel>
        </Group>
      </div>
    </div>
  )
}
