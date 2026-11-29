import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  CodeIcon,
  DescriptionIcon,
  EditorialIcon,
  NetworkIcon,
  TerminalIcon,
  TestcaseIcon,
} from '../components/icons'
import { PanelHeader, PanelShell, type TabSpec } from '../components/PanelHeader'
import type { EditorHandle } from '../editor/CodeEditor'
import { useIsMobile } from '../lib/useMediaQuery'
import { keys, load, remove, save } from '../lib/storage'
import { getProblem, type Problem } from '../problems'
import { loadNetworkSettings } from '../runner/network'
import { engineFromUrl } from '../runner/runner'
import { useRunner } from '../runner/useRunner'
import { CodePane } from '../workspace/CodePane'
import { NetworkView, ResultView, TestcaseView, type CaseInputs } from '../workspace/console'
import { DescriptionView, EditorialView } from '../workspace/DescriptionView'
import { WorkspaceNav } from '../workspace/WorkspaceNav'

type LeftTab = 'description' | 'editorial'
type ConsoleTab = 'testcase' | 'result' | 'network'
type MobileTab = LeftTab | 'code' | ConsoleTab

const leftTabs: TabSpec<LeftTab>[] = [
  { id: 'description', label: 'Description', icon: DescriptionIcon, iconClass: 'text-blue-s' },
  { id: 'editorial', label: 'Editorial', icon: EditorialIcon, iconClass: 'text-medium' },
]
const codeTab: TabSpec<'code'> = { id: 'code', label: 'Code', icon: CodeIcon, iconClass: 'text-green-s' }
const consoleTabs: TabSpec<ConsoleTab>[] = [
  { id: 'testcase', label: 'Testcase', icon: TestcaseIcon, iconClass: 'text-green-s' },
  { id: 'result', label: 'Test Result', icon: TerminalIcon, iconClass: 'text-green-s' },
  { id: 'network', label: 'Network', icon: NetworkIcon, iconClass: 'text-blue-s' },
]
const mobileTabs: TabSpec<MobileTab>[] = [...leftTabs, codeTab, ...consoleTabs]

export function ProblemPage() {
  const { slug } = useParams()
  const problem = getProblem(slug)
  if (!problem) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-layer-1 text-label-2">
        <p>That problem doesn't exist.</p>
        <Link to="/" className="text-blue-s hover:underline">
          Back to the problem list
        </Link>
      </div>
    )
  }
  // Keyed so every piece of state resets when moving between problems.
  return <Workspace key={problem.slug} problem={problem} />
}

const SAVE_DELAY_MS = 500

function Workspace({ problem }: { problem: Problem }) {
  const { tab } = useParams()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { slug, tests } = problem

  // -------------------------------------------------------------- tabs
  const leftTab: LeftTab = tab === 'editorial' ? 'editorial' : 'description'
  const setLeftTab = (t: LeftTab) => navigate(`/problems/${slug}/${t}`, { replace: true })
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('testcase')
  const [mobilePane, setMobilePane] = useState<'left' | 'code' | 'console'>('left')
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

  // -------------------------------------------------------------- code
  // The editor owns the document; this ref mirrors it for Run and for
  // re-seeding the editor when the layout switches between desktop and mobile.
  const code = useRef<string>(null!)
  if (code.current === null) code.current = load<string | null>(keys.code(slug), null) ?? problem.starter
  const currentCode = useCallback(() => code.current, [])
  const [saved, setSaved] = useState(true)
  const [cursor, setCursor] = useState<[number, number]>([1, 1])
  const editor = useRef<EditorHandle>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const persistCode = useCallback(() => {
    clearTimeout(saveTimer.current)
    saveTimer.current = undefined
    if (code.current === problem.starter) remove(keys.code(slug))
    else save(keys.code(slug), code.current)
    setSaved(true)
  }, [problem.starter, slug])

  const onCodeChange = useCallback(
    (value: string) => {
      code.current = value
      setSaved(false)
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(persistCode, SAVE_DELAY_MS)
    },
    [persistCode],
  )
  // Don't lose the last keystrokes when navigating away mid-debounce.
  useEffect(
    () => () => {
      if (saveTimer.current !== undefined) persistCode()
    },
    [persistCode],
  )
  const onCursor = useCallback((line: number, column: number) => setCursor([line, column]), [])

  // -------------------------------------------------------------- test cases
  const defaultCases = useMemo(() => tests.cases.map((c) => ({ ...c.inputs })), [tests])
  const [cases, setCases] = useState<CaseInputs[]>(() => load(keys.cases(slug), null) ?? defaultCases)
  const [activeCase, setActiveCase] = useState(0)
  const casesModified = JSON.stringify(cases) !== JSON.stringify(defaultCases)

  useEffect(() => {
    if (casesModified) save(keys.cases(slug), cases)
    else remove(keys.cases(slug))
  }, [cases, casesModified, slug])

  const expectedFor = (inputs: CaseInputs): string | null =>
    tests.cases.find((c) => tests.params.every((p) => (c.inputs[p] ?? '').trim() === (inputs[p] ?? '').trim()))
      ?.expected ?? null

  // -------------------------------------------------------------- running
  const [engine] = useState(engineFromUrl)
  const { state: run, run: startRun, cancel } = useRunner(engine)

  const onRun = () => {
    if (run.status === 'running') return
    startRun({
      source: code.current,
      cases: cases.map((inputs) => ({ inputs, expected: expectedFor(inputs) })),
      timeLimitMs: problem.timeLimitMs,
      network: loadNetworkSettings(),
    })
    setConsoleTab('result')
    if (isMobile) setMobilePane('console')
  }

  useEffect(() => {
    if (run.verdict === 'Accepted') save(keys.solved(slug), true)
  }, [run.verdict, slug])

  // -------------------------------------------------------------- views
  const description = leftTab === 'description' ? <DescriptionView problem={problem} /> : <EditorialView problem={problem} />

  const codePane = (
    <CodePane
      initialCode={currentCode}
      saved={saved}
      cursor={cursor}
      diagnostics={run.diagnostics}
      editorRef={editor}
      onChange={onCodeChange}
      onCursor={onCursor}
      onReset={() => editor.current?.setValue(problem.starter)}
      onRun={onRun}
    />
  )

  const consoleViews: Record<ConsoleTab, ReactNode> = {
    testcase: (
      <TestcaseView
        params={tests.params}
        cases={cases}
        active={Math.min(activeCase, cases.length - 1)}
        modified={casesModified}
        onSelect={setActiveCase}
        onChange={(i, param, value) =>
          setCases((cs) => cs.map((c, j) => (j === i ? { ...c, [param]: value } : c)))
        }
        onAdd={() => {
          setCases((cs) => [...cs, { ...(cs[activeCase] ?? cs[cs.length - 1] ?? {}) }])
          setActiveCase(cases.length)
        }}
        onRemove={(i) => {
          setCases((cs) => cs.filter((_, j) => j !== i))
          setActiveCase((a) => (a >= i ? Math.max(0, a - 1) : a))
        }}
        onReset={() => {
          setCases(defaultCases)
          setActiveCase(0)
        }}
      />
    ),
    result: <ResultView key={run.runId} run={run} params={tests.params} />,
    network: <NetworkView key={run.runId} run={run} />,
  }

  const nav = (
    <WorkspaceNav problem={problem} running={run.status === 'running'} compact={isMobile} onRun={onRun} onStop={cancel} />
  )

  if (isMobile) {
    return (
      <div className="flex h-dvh flex-col bg-layer-0">
        {nav}
        {/* Edge to edge on phones: no gutters or rounded panel. */}
        <div className="flex min-h-0 flex-1 flex-col bg-layer-2 pb-[env(safe-area-inset-bottom)]">
          <PanelHeader tabs={mobileTabs} active={mobileActive} onSelect={selectMobile} />
          <div className="relative min-h-0 flex-1">
            <div className={mobilePane === 'left' ? 'h-full' : 'hidden'}>{description}</div>
            {/* Kept mounted so the editor keeps its undo history and cursor. */}
            <div className={mobilePane === 'code' ? 'h-full' : 'hidden'}>{codePane}</div>
            <div className={mobilePane === 'console' ? 'h-full' : 'hidden'}>{consoleViews[consoleTab]}</div>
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
                  <PanelHeader tabs={consoleTabs} active={consoleTab} onSelect={(t) => setConsoleTab(t)} />
                  <div className="min-h-0 flex-1">{consoleViews[consoleTab]}</div>
                </PanelShell>
              </Panel>
            </Group>
          </Panel>
        </Group>
      </div>
    </div>
  )
}
