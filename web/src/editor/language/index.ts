import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete'
import { LanguageSupport, StreamLanguage, syntaxTree, type StringStream } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { language as def, type Word } from './definition'

interface TokenState {
  depth: number
  /** The previous token was `invoke`, so the next identifier is a procedure. */
  expectProcedure: boolean
}

const statementWords = new Set(def.statements.map((w) => w.label))
const controlWords = new Set(def.control.map((w) => w.label))
const builtinWords = new Set(def.builtins.map((w) => w.label))

// Token names map to @lezer/highlight tags; see theme.ts for the colours.
const streamLanguage = StreamLanguage.define<TokenState>({
  name: def.name,
  startState: () => ({ depth: 0, expectProcedure: false }),
  copyState: (s) => ({ ...s }),

  token(stream: StringStream, state: TokenState): string | null {
    if (stream.eatSpace()) return null
    if (stream.match(def.lineComment)) {
      stream.skipToEnd()
      return 'comment'
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return 'string'
    if (stream.match(/^\d+/)) return 'number'

    if (stream.match(/^[A-Za-z_]\w*/)) {
      const word = stream.current()
      const expectProcedure = state.expectProcedure
      state.expectProcedure = word === 'invoke'
      if (statementWords.has(word)) return 'keyword'
      if (controlWords.has(word)) return 'controlKeyword'
      if (builtinWords.has(word)) return 'variableName.special'
      if (expectProcedure) return 'variableName.function'
      if (stream.string.slice(stream.pos).match(/^\s*\{/)) return 'variableName.definition'
      return 'variableName'
    }

    state.expectProcedure = false
    if (stream.eat('{')) {
      state.depth++
      return 'brace'
    }
    if (stream.eat('}')) {
      state.depth = Math.max(0, state.depth - 1)
      return 'brace'
    }
    if (stream.match(/^[()]/)) return 'paren'
    if (stream.match(def.operators)) return 'operator'
    stream.next()
    return null
  },

  indent(state, textAfter, cx) {
    const closing = /^\s*\}/.test(textAfter) ? 1 : 0
    return Math.max(0, state.depth - closing) * cx.unit
  },

  languageData: {
    commentTokens: { line: def.lineComment },
    closeBrackets: { brackets: ['(', '{', '"'] },
    indentOnInput: /^\s*\}$/,
  },
})

function toCompletion(word: Word, type: string, boost = 0): Completion {
  const base: Completion = { label: word.label, detail: word.detail, info: word.info, type, boost }
  return word.snippet ? snippetCompletion(word.snippet, base) : base
}

function definedProcedures(state: EditorState): string[] {
  const names = new Set<string>()
  for (const line of state.doc.iterLines()) {
    const m = def.procedureDefinition.exec(line)
    if (m) names.add(m[1])
  }
  return [...names]
}

/** Constants declared in the file, except on line `skip`; the first declaration of each wins. */
function definedConstants(state: EditorState, skip: number): Completion[] {
  const constants = new Map<string, Completion>()
  for (let n = 1; n <= state.doc.lines; n++) {
    const m = def.constantDefinition.exec(state.doc.line(n).text)
    if (m && n !== skip && !constants.has(m[1])) {
      constants.set(m[1], { label: m[1], detail: m[2] ? `= ${m[2]}` : 'constant', type: 'constant', boost: 1 })
    }
  }
  return [...constants.values()]
}

/**
 * Grammar-position-aware suggestions:
 *   after invoke         → procedure names
 *   start of a line      → statements, control flow, `reg =`, procedure definitions
 *   anywhere else        → expression values (recv, reg, constants)
 */
function complete(ctx: CompletionContext): CompletionResult | null {
  const node = syntaxTree(ctx.state).resolveInner(ctx.pos, -1)
  if (/comment|string/i.test(node.name)) return null

  const word = ctx.matchBefore(/[A-Za-z_]\w*/)
  if (!word && !ctx.explicit) return null
  const from = word ? word.from : ctx.pos

  const line = ctx.state.doc.lineAt(ctx.pos)
  const before = line.text.slice(0, from - line.from)

  let options: Completion[]
  if (def.procedureReference.test(before + (word?.text ?? ''))) {
    options = definedProcedures(ctx.state).map((name) => ({ label: name, type: 'function' }))
  } else if (/^\s*$/.test(before)) {
    const defined = new Set(definedProcedures(ctx.state))
    options = [
      ...def.statements.map((w) => toCompletion(w, 'keyword', 2)),
      ...def.control.map((w) => toCompletion(w, 'keyword', 1)),
      ...def.assignments.map((w) => toCompletion(w, 'keyword', 2)),
      ...def.specialProcedures.filter((w) => !defined.has(w.label)).map((w) => toCompletion(w, 'function')),
    ]
  } else {
    options = [...def.builtins.map((w) => toCompletion(w, 'variable')), ...definedConstants(ctx.state, line.number)]
  }

  return { from, options, validFor: /^\w*$/ }
}

export function languageSupport(): LanguageSupport {
  return new LanguageSupport(streamLanguage, [streamLanguage.data.of({ autocomplete: complete })])
}
