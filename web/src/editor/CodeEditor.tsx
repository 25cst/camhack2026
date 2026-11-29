import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit } from '@codemirror/language'
import { lintGutter, lintKeymap, setDiagnostics, type Diagnostic } from '@codemirror/lint'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { EditorState, Prec, type Text } from '@codemirror/state'
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import type { SourceDiagnostic } from '../runner/protocol'
import { languageSupport } from './language'
import { darkTheme } from './theme'

export interface EditorHandle {
  /** Replace the whole document (undoable). */
  setValue(value: string): void
  focus(): void
}

interface Props {
  /** Read once when the editor mounts; the editor owns the document after that. */
  initialValue: () => string
  diagnostics: SourceDiagnostic[]
  onChange(value: string): void
  onCursor(line: number, column: number): void
  onRun(): void
  ref?: Ref<EditorHandle>
}

/** Convert 1-based runtime positions to CodeMirror offsets, clamped to the doc. */
function toDiagnostics(doc: Text, items: SourceDiagnostic[]): Diagnostic[] {
  return items
    .filter((d) => d.line >= 1 && d.line <= doc.lines)
    .map((d) => {
      const start = doc.line(d.line)
      const end = doc.line(Math.min(Math.max(d.endLine ?? d.line, d.line), doc.lines))
      const from = d.column ? Math.min(start.from + d.column - 1, start.to) : start.from
      let to = d.endColumn ? Math.min(end.from + d.endColumn - 1, end.to) : end.to
      if (to <= from) to = Math.min(from + 1, end.to)
      return { from, to: Math.max(from, to), severity: d.severity, message: d.message }
    })
}

export function CodeEditor({ initialValue, diagnostics, onChange, onCursor, onRun, ref }: Props) {
  const parent = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const callbacks = useRef({ onChange, onCursor, onRun })
  useEffect(() => {
    callbacks.current = { onChange, onCursor, onRun }
  })

  useEffect(() => {
    const runKeys = Prec.highest(
      keymap.of([
        { key: 'Mod-Enter', run: () => (callbacks.current.onRun(), true) },
        { key: "Mod-'", run: () => (callbacks.current.onRun(), true) },
      ]),
    )
    const v = new EditorView({
      parent: parent.current!,
      state: EditorState.create({
        doc: initialValue(),
        extensions: [
          runKeys,
          lineNumbers(),
          foldGutter(),
          lintGutter(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          dropCursor(),
          EditorState.allowMultipleSelections.of(true),
          indentUnit.of('    '),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          autocompletion({ icons: false }),
          highlightSelectionMatches(),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...completionKeymap,
            ...lintKeymap,
            indentWithTab,
          ]),
          languageSupport(),
          darkTheme,
          EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) callbacks.current.onChange(update.state.doc.toString())
            if (update.docChanged || update.selectionSet) {
              const head = update.state.selection.main.head
              const line = update.state.doc.lineAt(head)
              callbacks.current.onCursor(line.number, head - line.from + 1)
            }
          }),
        ],
      }),
    })
    view.current = v
    return () => {
      v.destroy()
      view.current = null
    }
    // The editor owns its document after mount; initialValue is only the seed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const v = view.current
    if (v) v.dispatch(setDiagnostics(v.state, toDiagnostics(v.state.doc, diagnostics)))
  }, [diagnostics])

  useImperativeHandle(ref, () => ({
    setValue(value) {
      const v = view.current
      if (v) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
    },
    focus() {
      view.current?.focus()
    },
  }))

  return <div ref={parent} className="code-editor h-full min-h-0 overflow-hidden" />
}
