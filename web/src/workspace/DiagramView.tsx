import { useEffect, useMemo, useState } from 'react'
import type { Diagram, DiagramScript } from '../diagram/api'
import { DiagramSvg } from '../diagram/render'
import { errorMessage } from '../lib/errorMessage'
import { plural } from '../lib/plural'
import type { SourceFile } from '../runner/protocol'
import type { CaseDiagram } from '../runner/useRunner'

interface Props {
  load: () => Promise<DiagramScript>
  files: SourceFile[]
  /** The selected test case's inputs. */
  inputs: Record<string, string>
  /** The selected case's diagram from the last run, if it's been reached. */
  fromRun: CaseDiagram | undefined
  activeFile: string
  onSelectFile(file: string): void
}

/**
 * Shows the selected case's diagram as the script left it in the runner.
 * Before the case has run, the page lays it out itself from the current files.
 */
export function DiagramView({ load, files, inputs, fromRun, activeFile, onSelectFile }: Props) {
  const [script, setScript] = useState<DiagramScript | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    load().then(
      (s) => live && setScript(() => s),
      (e) => live && setLoadError(errorMessage(e)),
    )
    return () => {
      live = false
    }
  }, [load])

  const local = useMemo((): { diagram: Diagram | null; error: string | null } | null => {
    if (!script || fromRun) return null
    try {
      return { diagram: script.layout({ files, inputs }), error: null }
    } catch (e) {
      return { diagram: null, error: `layout() threw: ${errorMessage(e)}` }
    }
  }, [script, fromRun, files, inputs])

  const shown = fromRun ?? local
  const error = loadError ? `Couldn't load the diagram script: ${loadError}` : shown?.error
  const fileNames = useMemo(() => new Set(files.map((f) => f.name)), [files])

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {fromRun && (
        <span className="absolute top-3 right-4 text-xs text-label-3">
          {plural(fromRun.requests, 'request')}
        </span>
      )}
      {error && (
        <div className="mx-5 mt-4 shrink-0 rounded-lg bg-red-bg px-3 py-2.5 font-mono text-sm whitespace-pre-wrap text-red-s">
          {error}
        </div>
      )}
      <div className="flex min-h-0 flex-1 items-center justify-center p-3">
        {shown?.diagram && (
          <DiagramSvg diagram={shown.diagram} clickable={fileNames} highlighted={activeFile} onNodeClick={onSelectFile} />
        )}
      </div>
    </div>
  )
}
