import {
  StateEffect,
  StateField,
  type ChangeDesc,
  type EditorState,
  type Extension,
  type Text,
  type Transaction,
} from '@codemirror/state'
import { Decoration, EditorView, gutter, GutterMarker, keymap } from '@codemirror/view'

// Breakpoints: a gutter left of the line numbers where a click toggles a red
// dot, and the line the program is paused on, highlighted with an arrow.
// Both live in each file's EditorState, so they follow edits and file swaps.
//
// Breakpoints only go on lines where a statement starts, as the runtime's
// parser reports them (`setBreakableLines`, fed by the editor's syntax check).

/** Toggle the breakpoint on the line at `pos`. */
const toggle = StateEffect.define<number>({ map: (pos, mapping) => mapping.mapPos(pos) })
/** The 1-based lines a breakpoint can go on, from the last time the source parsed. */
export const setBreakableLines = StateEffect.define<number[]>()
/** The 1-based line the program is paused before, or null. */
export const setPausedLine = StateEffect.define<number | null>()

/** Was the whole of `line` deleted, line break and all? */
function lineDeleted(changes: ChangeDesc, line: { from: number; to: number }): boolean {
  let deleted = false
  changes.iterChangedRanges((fromA, toA) => {
    if (fromA <= line.from && toA >= line.to && (fromA < line.from || toA > line.to)) deleted = true
  })
  return deleted
}

/**
 * Where the lines starting at `starts` (offsets in the old doc) start after
 * `tr`. A line follows its text: typing or pressing Enter at its start moves
 * it along with the text. Lines that were deleted are dropped.
 */
function mapLines(starts: number[], tr: Transaction): number[] {
  const out = new Set<number>()
  for (const start of starts) {
    const line = tr.startState.doc.lineAt(start)
    if (lineDeleted(tr.changes, line)) continue
    out.add(tr.state.doc.lineAt(tr.changes.mapPos(line.from, 1)).from)
  }
  return [...out].sort((a, b) => a - b)
}

const lineStarts = (doc: Text, lines: number[]) =>
  lines.filter((n) => n >= 1 && n <= doc.lines).map((n) => doc.line(n).from)

interface BreakpointState {
  /** Starts of the lines with a breakpoint, ascending. */
  on: number[]
  /** Starts of the lines that can have one; null until the source first parses. */
  breakable: number[] | null
  /** Start of the line the program is paused before. */
  paused: number | null
}

const field = StateField.define<BreakpointState>({
  create: () => ({ on: [], breakable: null, paused: null }),
  update(value, tr) {
    let { on, breakable, paused } = value
    if (tr.docChanged) {
      on = mapLines(on, tr)
      // New lines can't take a breakpoint until the source parses again.
      breakable = breakable && mapLines(breakable, tr)
      paused = paused === null ? null : (mapLines([paused], tr)[0] ?? null)
    }
    const doc = tr.state.doc
    for (const effect of tr.effects) {
      if (effect.is(setBreakableLines)) {
        breakable = lineStarts(doc, effect.value)
        const allowed = new Set(breakable)
        on = on.filter((start) => allowed.has(start))
      } else if (effect.is(setPausedLine)) {
        paused = effect.value === null ? null : (lineStarts(doc, [effect.value])[0] ?? null)
      } else if (effect.is(toggle)) {
        const start = doc.lineAt(effect.value).from
        if (on.includes(start)) on = on.filter((s) => s !== start)
        else if (!breakable || breakable.includes(start)) on = [...on, start].sort((a, b) => a - b)
      }
    }
    if (on === value.on && breakable === value.breakable && paused === value.paused) return value
    return { on, breakable, paused }
  },
  provide: (f) =>
    EditorView.decorations.from(f, ({ paused }) =>
      paused === null ? Decoration.none : Decoration.set(pausedLine.range(paused)),
    ),
})

const pausedLine = Decoration.line({ class: 'cm-pausedLine' })

type MarkerKind = 'breakable' | 'on' | 'paused' | 'pausedOn'

class Marker extends GutterMarker {
  readonly kind: MarkerKind
  constructor(kind: MarkerKind) {
    super()
    this.kind = kind
  }
  eq(other: Marker) {
    return other.kind === this.kind
  }
  toDOM() {
    const el = document.createElement('span')
    if (this.kind === 'breakable') {
      // Empty; theme.ts shows a faint dot on hover.
      el.className = 'cm-breakable'
    } else if (this.kind === 'paused') {
      el.className = 'cm-pausedArrow'
    } else {
      el.className = 'cm-breakpoint'
      // On a breakpoint, the arrow sits on the dot so both show.
      if (this.kind === 'pausedOn') {
        const arrow = document.createElement('span')
        arrow.className = 'cm-pausedArrow'
        el.append(arrow)
      }
    }
    return el
  }
}
const markers: Record<MarkerKind, Marker> = {
  breakable: new Marker('breakable'),
  on: new Marker('on'),
  paused: new Marker('paused'),
  pausedOn: new Marker('pausedOn'),
}

/** 1-based lines with a breakpoint, in order. */
export function breakpointLines(state: EditorState): number[] {
  return (state.field(field, false)?.on ?? []).map((start) => state.doc.lineAt(start).number)
}

/** The 1-based line `state` shows as paused, if any. */
export function pausedLineOf(state: EditorState): number | null {
  const start = state.field(field, false)?.paused ?? null
  return start === null ? null : state.doc.lineAt(start).number
}

/** Did this update add, remove or move breakpoints? */
export function breakpointsChanged(startState: EditorState, state: EditorState): boolean {
  return startState.field(field, false)?.on !== state.field(field, false)?.on
}

function toggleAtCursor(view: EditorView) {
  view.dispatch({ effects: toggle.of(view.state.selection.main.head) })
  return true
}

export function breakpoints(): Extension {
  return [
    field,
    gutter({
      class: 'cm-breakpoint-gutter',
      lineMarker(view, line) {
        const { on, breakable, paused } = view.state.field(field)
        const isOn = on.includes(line.from)
        if (paused === line.from) return markers[isOn ? 'pausedOn' : 'paused']
        if (isOn) return markers.on
        return !breakable || breakable.includes(line.from) ? markers.breakable : null
      },
      lineMarkerChange: (update) => update.startState.field(field) !== update.state.field(field),
      initialSpacer: () => markers.on,
      domEventHandlers: {
        mousedown(view, line) {
          view.dispatch({ effects: toggle.of(line.from) })
          return true
        },
      },
    }),
    keymap.of([{ key: 'F9', run: toggleAtCursor }]),
  ]
}
