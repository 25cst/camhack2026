import type { Ref } from 'react'
import { ResetIcon } from '../components/icons'
import { CodeEditor, type EditorHandle } from '../editor/CodeEditor'
import type { SourceDiagnostic } from '../runner/protocol'

interface Props {
  initialCode: () => string
  saved: boolean
  cursor: [number, number]
  diagnostics: SourceDiagnostic[]
  editorRef: Ref<EditorHandle>
  onChange(code: string): void
  onCursor(line: number, column: number): void
  onReset(): void
  onRun(): void
}

/** Toolbar + editor + status bar. The panel header is rendered by the layout. */
export function CodePane({ initialCode, saved, cursor, diagnostics, editorRef, onChange, onCursor, onReset, onRun }: Props) {
  const errors = diagnostics.filter((d) => d.severity === 'error').length
  const warnings = diagnostics.filter((d) => d.severity === 'warning').length

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-border px-2.5">
        <span className="flex items-center gap-1.5 text-xs text-label-3">
          <span className={`size-1 rounded-full ${saved ? 'bg-label-3' : 'bg-medium'}`} />
          {saved ? 'Saved' : 'Saving…'}
        </span>
        <button
          type="button"
          onClick={onReset}
          title="Reset to default code (undo with Ctrl+Z)"
          aria-label="Reset to default code"
          className="ml-auto flex size-6 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1"
        >
          <ResetIcon className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1">
        <CodeEditor
          ref={editorRef}
          initialValue={initialCode}
          diagnostics={diagnostics}
          onChange={onChange}
          onCursor={onCursor}
          onRun={onRun}
        />
      </div>

      <div className="flex h-9 shrink-0 items-center gap-3 px-3 text-xs text-label-3">
        {errors > 0 && <span className="text-red-s">{errors} error{errors > 1 ? 's' : ''}</span>}
        {warnings > 0 && <span className="text-medium">{warnings} warning{warnings > 1 ? 's' : ''}</span>}
        <span className="ml-auto">
          Ln {cursor[0]}, Col {cursor[1]}
        </span>
      </div>
    </div>
  )
}
