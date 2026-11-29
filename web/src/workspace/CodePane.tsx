import { useCallback, useState, type RefObject } from 'react'
import { ResetIcon } from '../components/icons'
import { CodeEditor, type DiagnosticCounts, type EditorHandle } from '../editor/CodeEditor'
import { plural } from '../lib/plural'
import type { Breakpoints, SourceDiagnostic } from '../runner/protocol'
import type { PausedAt } from '../runner/runState'
import { FileTabs } from './FileTabs'
import type { WorkspaceFiles } from './useWorkspaceFiles'

interface Props {
  files: WorkspaceFiles
  diagnostics: SourceDiagnostic[]
  paused: PausedAt | null
  /** The files can be read, selected and copied, but not changed, added, renamed or reset. */
  readOnly?: boolean
  editorRef: RefObject<EditorHandle | null>
  onBreakpoints(breakpoints: Breakpoints): void
  onRun(): void
}

/** File tabs + toolbar, editor, status bar. The panel header is rendered by the layout. */
export function CodePane({ files, diagnostics, paused, readOnly = false, editorRef, onBreakpoints, onRun }: Props) {
  const [cursor, setCursor] = useState<[number, number]>([1, 1])
  const onCursor = useCallback((line: number, column: number) => setCursor([line, column]), [])
  // What the editor shows: run diagnostics, replaced by the live syntax check.
  const [counts, setCounts] = useState<DiagnosticCounts>({})
  const shown = Object.entries(counts)
  const errors = shown.reduce((n, [, c]) => n + c.errors, 0)
  const warnings = shown.reduce((n, [, c]) => n + c.warnings, 0)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-border px-1.5">
        <FileTabs
          files={files.names}
          active={files.active}
          withErrors={new Set(shown.filter(([, c]) => c.errors > 0).map(([file]) => file))}
          onSelect={files.select}
          onAdd={files.add}
          onDelete={files.remove}
          onRename={files.rename}
          onMove={files.move}
          onFocusEditor={() => editorRef.current?.focus()}
          readOnly={readOnly}
        />
        {readOnly ? (
          <span className="shrink-0 px-1 text-xs text-label-3">Read-only</span>
        ) : (
          <>
            <span className="flex shrink-0 items-center gap-1.5 pl-1 text-xs text-label-3">
              <span className={`size-1 rounded-full ${files.isSaved ? 'bg-label-3' : 'bg-medium'}`} />
              {files.isSaved ? 'Saved' : 'Saving…'}
            </span>
            <button
              type="button"
              onClick={files.reset}
              title="Reset to the starter files (edits can be undone with Ctrl+Z; added or deleted files can't)"
              aria-label="Reset to default code"
              className="flex size-6 shrink-0 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1"
            >
              <ResetIcon className="size-4" />
            </button>
          </>
        )}
      </div>

      <div className="min-h-0 flex-1">
        <CodeEditor
          ref={editorRef}
          readOnly={readOnly}
          files={files.names}
          active={files.active}
          initialValue={files.contentOf}
          diagnostics={diagnostics}
          paused={paused}
          onChange={files.edit}
          onBreakpoints={onBreakpoints}
          onDiagnostics={setCounts}
          onCursor={onCursor}
          onRun={onRun}
        />
      </div>

      <div className="flex h-9 shrink-0 items-center gap-3 px-3 text-xs text-label-3">
        {errors > 0 && <span className="text-red-s">{plural(errors, 'error')}</span>}
        {warnings > 0 && <span className="text-medium">{plural(warnings, 'warning')}</span>}
        <span className="ml-auto">
          Ln {cursor[0]}, Col {cursor[1]}
        </span>
      </div>
    </div>
  )
}
