import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit } from '@codemirror/language'
import { forEachDiagnostic, linter, lintKeymap, setDiagnostics, type Diagnostic } from '@codemirror/lint'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { EditorState, Prec, type Extension, type Text } from '@codemirror/state'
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
import type { Breakpoints, SourceDiagnostic } from '../runner/protocol'
import { breakableLines, checkSource, loadRuntime } from '../runner/wasmRuntime'
import {
  breakpointLines,
  breakpoints,
  breakpointsChanged,
  pausedLineOf,
  setBreakableLines,
  setPausedLine,
} from './breakpoints'
import { languageSupport } from './language'
import { darkTheme } from './theme'

export interface EditorHandle {
  /** Replace a file's whole document (undoable, also when it isn't the one shown). */
  setValue(file: string, value: string): void
  /** Move a file's document, undo history and all, to a new name. Call before `files` changes. */
  rename(from: string, to: string): void
  focus(): void
}

/** Errors and warnings shown in each file. */
export type DiagnosticCounts = Record<string, { errors: number; warnings: number }>

interface Props {
  /** File names. New ones are seeded with initialValue; removed ones are dropped. */
  files: string[]
  /** The file being shown. */
  active: string
  /** Read once per file when it first appears; the editor owns the documents after that. */
  initialValue: (file: string) => string
  /**
   * Diagnostics for every file from the last run; each one is shown in the
   * file it names, until the live syntax check replaces it.
   */
  diagnostics: SourceDiagnostic[]
  /** Where the program is stopped at a breakpoint, if it is. */
  paused: { file: string; line: number } | null
  onChange(file: string, value: string): void
  /** Called with every file's breakpoints when any of them change. */
  onBreakpoints(breakpoints: Breakpoints): void
  /** Called when the number of diagnostics shown in any file changes. */
  onDiagnostics(counts: DiagnosticCounts): void
  onCursor(line: number, column: number): void
  onRun(): void
  /** Text can be selected and copied, but not changed. Read once, on mount. */
  readOnly?: boolean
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

function countDiagnostics(states: [string, EditorState][]): DiagnosticCounts {
  const counts: DiagnosticCounts = {}
  for (const [file, state] of states) {
    const count = { errors: 0, warnings: 0 }
    forEachDiagnostic(state, (d) => {
      if (d.severity === 'error') count.errors++
      else if (d.severity === 'warning') count.warnings++
    })
    counts[file] = count
  }
  return counts
}

/** Scroll the paused line, if any, to the middle of the view. */
function revealPaused(view: EditorView) {
  const line = pausedLineOf(view.state)
  if (line === null || line > view.state.doc.lines) return
  view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'center' }) })
}

function reportCursor(state: EditorState, onCursor: Props['onCursor']) {
  const head = state.selection.main.head
  const line = state.doc.lineAt(head)
  onCursor(line.number, head - line.from + 1)
}

/**
 * One EditorView and one EditorState per file. Switching files swaps the
 * file's state into the view, so each keeps its own undo history and selection.
 */
export function CodeEditor({
  files,
  active,
  initialValue,
  diagnostics,
  paused,
  onChange,
  onBreakpoints,
  onDiagnostics,
  onCursor,
  onRun,
  readOnly = false,
  ref,
}: Props) {
  const parent = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  /** States of the files that aren't in the view. */
  const parked = useRef(new Map<string, EditorState>())
  /** The file whose state is in the view. */
  const shown = useRef(active)
  const extensions = useRef<Extension>([])
  const callbacks = useRef({ onChange, onBreakpoints, onDiagnostics, onCursor, onRun })
  useEffect(() => {
    callbacks.current = { onChange, onBreakpoints, onDiagnostics, onCursor, onRun }
  })
  const lastCounts = useRef('')
  /** Tell the parent each file's diagnostic counts, if they changed. */
  const reportCounts = useRef(() => {
    const v = view.current
    if (!v) return
    const counts = countDiagnostics([[shown.current, v.state], ...parked.current])
    const key = JSON.stringify(counts)
    if (key === lastCounts.current) return
    lastCounts.current = key
    callbacks.current.onDiagnostics(counts)
  })
  const lastBreakpoints = useRef('')
  /** Tell the parent every file's breakpoints, if they changed. */
  const reportBreakpoints = useRef(() => {
    const v = view.current
    if (!v) return
    const all: Breakpoints = {}
    for (const [file, state] of [[shown.current, v.state] as const, ...parked.current]) {
      const lines = breakpointLines(state)
      if (lines.length > 0) all[file] = lines
    }
    const key = JSON.stringify(all)
    if (key === lastBreakpoints.current) return
    lastBreakpoints.current = key
    callbacks.current.onBreakpoints(all)
  })

  useEffect(() => {
    const runKeys = Prec.highest(
      keymap.of([
        { key: 'Mod-Enter', run: () => (callbacks.current.onRun(), true) },
        { key: "Mod-'", run: () => (callbacks.current.onRun(), true) },
      ]),
    )
    /**
     * Syntax errors as you type, from the runtime's own parser (if it's built).
     * When it parses, also which lines can take a breakpoint.
     */
    const syntaxCheck = linter(
      async (view) => {
        const name = shown.current
        let rt
        try {
          rt = await loadRuntime()
        } catch {
          return []
        }
        const doc = view.state.doc
        const content = doc.toString()
        const lines = breakableLines(rt, content)
        if (lines && view.state.doc === doc) view.dispatch({ effects: setBreakableLines.of(lines) })
        return toDiagnostics(doc, checkSource(rt, { name, content }))
      },
      { delay: 300 },
    )
    extensions.current = [
      runKeys,
      breakpoints(),
      lineNumbers(),
      foldGutter(),
      syntaxCheck,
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
      // readOnly stops typing and editing commands; the filter also stops the
      // ones that don't check it, like accepting a completion.
      readOnly ? [EditorState.readOnly.of(true), EditorState.changeFilter.of(() => false)] : [],
      EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) callbacks.current.onChange(shown.current, update.state.doc.toString())
        if (update.docChanged || update.selectionSet) reportCursor(update.state, callbacks.current.onCursor)
        if (breakpointsChanged(update.startState, update.state)) reportBreakpoints.current()
        reportCounts.current()
      }),
    ]
    const states = parked.current
    const v = new EditorView({
      parent: parent.current!,
      state: EditorState.create({ doc: initialValue(shown.current), extensions: extensions.current }),
    })
    view.current = v
    return () => {
      states.clear()
      v.destroy()
      view.current = null
    }
    // The editor owns its documents after mount; initialValue is only the seed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // One effect so a new file exists before it's shown, and a deleted shown
  // file is swapped out before it's dropped.
  useEffect(() => {
    const v = view.current
    if (!v) return
    const states = parked.current
    for (const file of files) {
      if (file !== shown.current && !states.has(file)) {
        states.set(file, EditorState.create({ doc: initialValue(file), extensions: extensions.current }))
      }
    }
    const next = states.get(active)
    if (active !== shown.current && next) {
      states.set(shown.current, v.state)
      states.delete(active)
      shown.current = active
      v.setState(next)
      reportCursor(next, callbacks.current.onCursor)
      revealPaused(v)
    }
    for (const file of [...states.keys()]) if (!files.includes(file)) states.delete(file)
    reportCounts.current()
    reportBreakpoints.current()
    // initialValue is only read for files that just appeared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, active])

  useEffect(() => {
    const v = view.current
    if (!v) return
    const forFile = (file: string, doc: Text) => toDiagnostics(doc, diagnostics.filter((d) => d.file === file))
    for (const [file, state] of parked.current) {
      parked.current.set(file, state.update(setDiagnostics(state, forFile(file, state.doc))).state)
    }
    v.dispatch(setDiagnostics(v.state, forFile(shown.current, v.state.doc)))
    reportCounts.current()
  }, [diagnostics])

  // Show the paused line in its file, and clear it everywhere else.
  const pausedFile = paused?.file ?? null
  const pausedLine = paused?.line ?? null
  useEffect(() => {
    const v = view.current
    if (!v) return
    const lineFor = (file: string) => (file === pausedFile ? pausedLine : null)
    for (const [file, state] of parked.current) {
      if (pausedLineOf(state) !== lineFor(file)) {
        parked.current.set(file, state.update({ effects: setPausedLine.of(lineFor(file)) }).state)
      }
    }
    if (pausedLineOf(v.state) !== lineFor(shown.current)) {
      v.dispatch({ effects: setPausedLine.of(lineFor(shown.current)) })
      revealPaused(v)
    }
  }, [pausedFile, pausedLine])

  useImperativeHandle(ref, () => ({
    setValue(file, value) {
      const v = view.current
      if (file === shown.current) {
        v?.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
        return
      }
      const state = parked.current.get(file)
      if (!state || state.doc.toString() === value) return
      parked.current.set(file, state.update({ changes: { from: 0, to: state.doc.length, insert: value } }).state)
      callbacks.current.onChange(file, value)
    },
    rename(from, to) {
      if (from === shown.current) {
        shown.current = to
        return
      }
      const state = parked.current.get(from)
      if (!state) return
      parked.current.delete(from)
      parked.current.set(to, state)
    },
    focus() {
      view.current?.focus()
    },
  }))

  return <div ref={parent} className="code-editor h-full min-h-0 overflow-hidden" />
}
