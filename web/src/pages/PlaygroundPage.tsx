import { useCallback, useRef, useState } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { FolderIcon, TerminalIcon } from '../components/icons'
import type { TabSpec } from '../components/PanelHeader'
import type { EditorHandle } from '../editor/CodeEditor'
import { splitExtension } from '../lib/fileNames'
import { useIsMobile } from '../lib/useMediaQuery'
import { getProject, type Project } from '../playground'
import { OutputView } from '../playground/OutputView'
import { ProjectDrawer } from '../playground/ProjectDrawer'
import { useUserProjects } from '../playground/userProjects'
import { useRunner } from '../runner/useRunner'
import { caseRun } from '../workspace/caseRun'
import { CodePane } from '../workspace/CodePane'
import { DiagramView } from '../workspace/DiagramView'
import { DesktopWorkspace, MobileWorkspace, TabbedPanel } from '../workspace/layout'
import { NetworkView } from '../workspace/NetworkView'
import { RunVerdict } from '../workspace/RunVerdict'
import { hasSavedFiles } from '../workspace/savedFiles'
import { codeTab, diagramTab, networkTab } from '../workspace/tabs'
import { useDebugKeys } from '../workspace/useDebugKeys'
import { useWorkspaceFiles } from '../workspace/useWorkspaceFiles'
import { WorkspaceNav } from '../workspace/WorkspaceNav'

type OutputTab = 'output' | 'network' | 'diagram'

const baseOutputTabs: TabSpec<OutputTab>[] = [
  { id: 'output', label: 'Output', icon: TerminalIcon, iconClass: 'text-green-s' },
  networkTab,
]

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
  const { state: run, run: startRun, cancel, debug, setBreakpoints } = useRunner()
  // One input, put on the queue of the node it names: the first file's unless picked.
  const [input, setInput] = useState({ node: '', value: '[]' })
  const nodes = files.names.map((name) => splitExtension(name)[0])
  const inputNode = nodes.includes(input.node) ? input.node : nodes[0]
  const inputs = { [inputNode]: input.value }

  // Arriving at an untouched blank project, show what else there is (but not
  // when it was just picked from the list).
  const picked = (state as { picked?: boolean } | null)?.picked
  const [drawerOpen, setDrawerOpen] = useState(
    () => !picked && project.id === '' && !hasSavedFiles(project.slug),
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
  const outputTabs: TabSpec<OutputTab>[] = project.diagram ? [...baseOutputTabs, diagramTab] : baseOutputTabs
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
      onBreakpoints={setBreakpoints}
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
          dropped={run.requestsDropped[0]}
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
    <WorkspaceNav run={run} onRun={onRun} onStop={cancel} onDebug={debug}>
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
    </WorkspaceNav>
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
      <MobileWorkspace
        nav={nav}
        overlay={drawer}
        tabs={mobileTabs}
        active={mobileActive}
        onSelect={selectMobile}
        right={mobilePane === 'output' && <RunVerdict run={run} />}
        pane={mobilePane}
        panes={{ code: codePane, output: outputBody }}
      />
    )
  }

  return (
    <DesktopWorkspace nav={nav} overlay={drawer}>
      <Group orientation="horizontal" className="h-full">
        <Panel id="code" defaultSize="50%" minSize="20%">
          <TabbedPanel tabs={[codeTab]} active="code" onSelect={() => editor.current?.focus()}>
            {codePane}
          </TabbedPanel>
        </Panel>
        <Separator className="w-2" />
        <Panel id="output" defaultSize="50%" minSize="20%">
          <TabbedPanel tabs={outputTabs} active={outputTab} onSelect={(t) => setOutputTab(t)} right={<RunVerdict run={run} />}>
            {outputBody}
          </TabbedPanel>
        </Panel>
      </Group>
    </DesktopWorkspace>
  )
}
