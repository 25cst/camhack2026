import { useCallback, useRef, useState } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { CodeIcon, DiagramIcon, FolderIcon, Logo, NetworkIcon, TerminalIcon } from '../components/icons'
import { PanelHeader, PanelShell, type TabSpec } from '../components/PanelHeader'
import type { EditorHandle } from '../editor/CodeEditor'
import { splitExtension } from '../lib/fileNames'
import { keys, load } from '../lib/storage'
import { useIsMobile } from '../lib/useMediaQuery'
import { getProject, type Project } from '../playground'
import { OutputView } from '../playground/OutputView'
import { ProjectDrawer } from '../playground/ProjectDrawer'
import { useUserProjects } from '../playground/userProjects'
import { loadNetworkSettings } from '../runner/network'
import type { Breakpoints } from '../runner/protocol'
import { engineFromUrl } from '../runner/runner'
import { useRunner } from '../runner/useRunner'
import { caseRun } from '../workspace/caseRun'
import { CodePane } from '../workspace/CodePane'
import { NetworkView, RunVerdict } from '../workspace/console'
import { DiagramView } from '../workspace/DiagramView'
import { useDebugKeys } from '../workspace/useDebugKeys'
import { useWorkspaceFiles } from '../workspace/useWorkspaceFiles'
import { RunControls, SettingsLink } from '../workspace/WorkspaceNav'

type OutputTab = 'output' | 'network' | 'diagram'

const codeTab: TabSpec<'code'> = { id: 'code', label: 'Code', icon: CodeIcon, iconClass: 'text-green-s' }
const baseOutputTabs: TabSpec<OutputTab>[] = [
  { id: 'output', label: 'Output', icon: TerminalIcon, iconClass: 'text-green-s' },
  { id: 'network', label: 'Network', icon: NetworkIcon, iconClass: 'text-blue-s' },
]
const diagramTab: TabSpec<OutputTab> = { id: 'diagram', label: 'Diagram', icon: DiagramIcon, iconClass: 'text-green-s' }

/** A playground run goes on until it ends or is stopped: the longest a timer can wait (about 24 days). */
const NO_TIME_LIMIT_MS = 2 ** 31 - 1

export function PlaygroundPage() {
  const { project: id } = useParams()
  const { search } = useLocation()
  const mine = useUserProjects()
  // /playground is "My project"; once that's deleted, the first of the others.
  const project = id ? (mine.find((p) => p.id === id) ?? getProject(id)) : mine.find((p) => p.id === '')
  if (!id && !project) return <Navigate to={{ pathname: `/playground/${mine[0].id}`, search }} replace />
  if (!project) return <Navigate to={{ pathname: '/playground', search }} replace />
  // Keyed so every piece of state resets when switching projects.
  return <Playground key={project.slug} project={project} />
}

function Playground({ project }: { project: Project }) {
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const isMobile = useIsMobile()
  const editor = useRef<EditorHandle>(null)
  const files = useWorkspaceFiles(project, editor)
  const [engine] = useState(engineFromUrl)
  const { state: run, run: startRun, cancel, debug, setBreakpoints } = useRunner(engine)
  const breakpoints = useRef<Breakpoints>({})
  const onBreakpoints = (b: Breakpoints) => {
    breakpoints.current = b
    setBreakpoints(b)
  }
  // One input, put on the queue of the node it names: the first file's unless picked.
  const [input, setInput] = useState({ node: '', value: '[]' })
  const nodes = files.names.map((name) => splitExtension(name)[0])
  const inputNode = nodes.includes(input.node) ? input.node : nodes[0]
  const inputs = { [inputNode]: input.value }

  // Arriving at an untouched blank project, show what else there is (but not
  // when it was just picked from the list).
  const picked = (state as { picked?: boolean } | null)?.picked
  const [drawerOpen, setDrawerOpen] = useState(
    () => !picked && project.id === '' && load<unknown>(keys.files(project.slug), null) === null,
  )
  const closeDrawer = useCallback(() => setDrawerOpen(false), [setDrawerOpen])
  const openProject = (p: Project) => {
    setDrawerOpen(false)
    if (p.slug !== project.slug) navigate({ pathname: p.id ? `/playground/${p.id}` : '/playground', search }, { state: { picked: true } })
  }
  const onDeleted = (p: Project) => {
    if (p.slug === project.slug) navigate({ pathname: '/playground', search }, { replace: true, state: { picked: true } })
  }

  // -------------------------------------------------------------- tabs
  const outputTabs = project.diagram ? [...baseOutputTabs, diagramTab] : baseOutputTabs
  // A project with a diagram is mostly there to be watched.
  const [outputTab, setOutputTab] = useState<OutputTab>(project.diagram ? 'diagram' : 'output')
  const [mobilePane, setMobilePane] = useState<'code' | 'output'>('code')
  const mobileTabs: TabSpec<'code' | OutputTab>[] = [codeTab, ...outputTabs]
  const mobileActive = mobilePane === 'code' ? 'code' : outputTab
  const selectMobile = (t: 'code' | OutputTab) => {
    if (t === 'code') return setMobilePane('code')
    setMobilePane('output')
    setOutputTab(t)
  }

  // -------------------------------------------------------------- running
  const onRun = () => {
    if (run.status === 'running') return
    startRun({
      problem: project.slug,
      files: files.current(),
      cases: [{ inputs, expected: null }],
      timeLimitMs: NO_TIME_LIMIT_MS,
      network: loadNetworkSettings(),
      breakpoints: breakpoints.current,
      onPaused: (at) => {
        files.select(at.file)
        if (isMobile) setMobilePane('code')
      },
    })
    if (isMobile) setMobilePane('output')
  }
  useDebugKeys(run.paused !== null, debug)

  // -------------------------------------------------------------- views
  /** The run's only case, unless the input has been edited since. */
  const ran = caseRun(run, 0, inputs)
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
  let outputBody
  switch (outputTab) {
    case 'output':
      outputBody = (
        <OutputView
          project={project}
          nodes={nodes}
          inputNode={inputNode}
          input={input.value}
          onInputChange={(node, value) => setInput({ node, value })}
          run={run}
          caseRun={ran}
        />
      )
      break
    case 'network':
      outputBody = (
        <NetworkView
          key={run.runId}
          requests={ran ? run.requests : []}
          run={ran}
          placeholder="Messages put on each node's queue, and the requests your nodes make with SEND, will appear here when you run."
        />
      )
      break
    case 'diagram':
      outputBody = project.diagram && (
        <DiagramView
          load={project.diagram}
          files={files.saved}
          inputs={inputs}
          fromRun={ran ? run.diagrams[0] : undefined}
          activeFile={files.active}
          onSelectFile={(name) => {
            files.select(name)
            if (isMobile) setMobilePane('code')
          }}
        />
      )
      break
  }

  const nav = (
    <header className="relative flex h-12 shrink-0 items-center gap-1 px-2.5 sm:px-3">
      <Link to="/" className="mr-1 flex size-8 items-center justify-center" aria-label="Home">
        <Logo className="size-[22px]" />
      </Link>
      <div className="mx-1 h-4 w-px bg-divider" />
      <button
        type="button"
        onClick={() => setDrawerOpen((o) => !o)}
        aria-expanded={drawerOpen}
        title="Open a project"
        className={`flex h-8 min-w-0 items-center gap-2 rounded-[5px] px-2 text-label-1 hover:bg-fill-3 ${drawerOpen ? 'bg-fill-3' : ''}`}
      >
        <FolderIcon className="size-[18px] shrink-0 text-label-2" />
        <span className="truncate font-medium max-sm:hidden">{project.title}</span>
      </button>
      <RunControls
        running={run.status === 'running'}
        paused={run.paused !== null}
        onRun={onRun}
        onStop={cancel}
        onDebug={debug}
      />
      <SettingsLink />
    </header>
  )
  const drawer = (
    <ProjectDrawer
      open={drawerOpen}
      current={project}
      onOpenProject={openProject}
      onDeleted={onDeleted}
      onClose={closeDrawer}
    />
  )

  if (isMobile) {
    return (
      <div className="flex h-dvh flex-col bg-layer-0">
        {nav}
        <div className="relative flex min-h-0 flex-1 flex-col bg-layer-2 pb-[env(safe-area-inset-bottom)]">
          <PanelHeader
            tabs={mobileTabs}
            active={mobileActive}
            onSelect={selectMobile}
            right={mobilePane === 'output' && <RunVerdict run={run} />}
          />
          <div className="relative min-h-0 flex-1">
            {/* Kept mounted so the editor keeps its undo history and cursor. */}
            <div className={mobilePane === 'code' ? 'h-full' : 'hidden'}>{codePane}</div>
            <div className={mobilePane === 'output' ? 'h-full' : 'hidden'}>{outputBody}</div>
          </div>
          {drawer}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-layer-0">
      {nav}
      <div className="relative min-h-0 flex-1 px-2.5 pb-2.5">
        <Group orientation="horizontal" className="h-full">
          <Panel id="code" defaultSize="50%" minSize="20%">
            <PanelShell>
              <PanelHeader tabs={[codeTab]} active="code" onSelect={() => editor.current?.focus()} />
              <div className="min-h-0 flex-1">{codePane}</div>
            </PanelShell>
          </Panel>
          <Separator className="w-2" />
          <Panel id="output" defaultSize="50%" minSize="20%">
            <PanelShell>
              <PanelHeader tabs={outputTabs} active={outputTab} onSelect={(t) => setOutputTab(t)} right={<RunVerdict run={run} />} />
              <div className="min-h-0 flex-1">{outputBody}</div>
            </PanelShell>
          </Panel>
        </Group>
        {drawer}
      </div>
    </div>
  )
}
