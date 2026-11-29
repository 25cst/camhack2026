import { useCallback, useState, type RefObject } from 'react'
import { ResetIcon } from '../components/icons'
import { CodeEditor, type EditorHandle } from '../editor/CodeEditor'
import { plural } from '../lib/plural'
import type { SourceDiagnostic } from '../runner/protocol'
import { FileTabs } from './FileTabs'
import type { WorkspaceFiles } from './useWorkspaceFiles'

interface Props {
  files: WorkspaceFiles
  diagnostics: SourceDiagnostic[]
  editorRef: RefObject<EditorHandle | null>
  onRun(): void
}

/** File tabs + toolbar, editor, status bar. The panel header is rendered by the layout. */
export function CodePane({ files, diagnostics, editorRef, onRun }: Props) {
  const [cursor, setCursor] = useState<[number, number]>([1, 1])
  const onCursor = useCallback((line: number, column: number) => setCursor([line, column]), [])
  const errors = diagnostics.filter((d) => d.severity === 'error')
  const warnings = diagnostics.filter((d) => d.severity === 'warning').length

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-border px-1.5">
        <FileTabs
          files={files.names}
          active={files.active}
          withErrors={new Set(errors.map((d) => d.file))}
          onSelect={files.select}
          onAdd={files.add}
          onDelete={files.remove}
          onRename={files.rename}
          onMove={files.move}
          onFocusEditor={() => editorRef.current?.focus()}
        />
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
      </div>

      <div className="min-h-0 flex-1">
        <CodeEditor
          ref={editorRef}
          files={files.names}
          active={files.active}
          initialValue={files.contentOf}
          diagnostics={diagnostics}
          onChange={files.edit}
          onCursor={onCursor}
          onRun={onRun}
        />
      </div>

      <div className="flex h-9 shrink-0 items-center gap-3 px-3 text-xs text-label-3">
        {errors.length > 0 && <span className="text-red-s">{plural(errors.length, 'error')}</span>}
        {warnings > 0 && <span className="text-medium">{plural(warnings, 'warning')}</span>}
        <span className="ml-auto">
          Ln {cursor[0]}, Col {cursor[1]}
        </span>
      </div>
    </div>
  )
}
