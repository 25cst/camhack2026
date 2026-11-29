import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'

// LeetCode's editor is Monaco with VS Code's dark theme on the #262626 panel.

const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      color: '#d4d4d4',
      backgroundColor: '#262626',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono)',
      lineHeight: '1.5',
    },
    '.cm-content': { padding: '4px 0', caretColor: '#aeafad' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#aeafad', borderLeftWidth: '2px' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
      { backgroundColor: '#264f78' },
    '.cm-activeLine': { backgroundColor: 'rgb(255 255 255 / 0.04)' },
    '.cm-selectionMatch': { backgroundColor: 'rgb(173 214 255 / 0.15)' },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgb(255 255 255 / 0.1)',
      outline: '1px solid #888',
    },
    '.cm-gutters': {
      backgroundColor: '#262626',
      color: '#6e7681',
      border: 'none',
    },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 12px 0 16px', minWidth: '44px' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#c6c6c6' },
    '.cm-foldGutter .cm-gutterElement': { color: '#6e7681', padding: '0 4px' },
    '.cm-foldPlaceholder': { backgroundColor: 'rgb(255 255 255 / 0.1)', border: 'none', color: '#d4d4d4' },
    '.cm-lint-marker': { width: '0.8em', height: '0.8em' },

    // Breakpoints and the paused line, in VS Code's colours.
    '.cm-breakpoint-gutter .cm-gutterElement': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '18px',
      paddingLeft: '6px',
    },
    // Only lines with a statement can take a breakpoint; they show a faint dot on hover.
    '.cm-breakpoint-gutter .cm-gutterElement:has(.cm-breakable, .cm-breakpoint)': { cursor: 'pointer' },
    '.cm-breakpoint, .cm-breakable': { display: 'block', width: '10px', height: '10px', borderRadius: '50%' },
    '.cm-breakpoint': { position: 'relative', backgroundColor: '#e51400' },
    '.cm-gutterElement:hover > .cm-breakable': { backgroundColor: 'rgb(229 20 0 / 0.4)' },
    '.cm-pausedArrow': {
      display: 'block',
      width: '11px',
      height: '11px',
      backgroundColor: '#ffcc00',
      clipPath: 'polygon(0 25%, 50% 25%, 50% 0, 100% 50%, 50% 100%, 50% 75%, 0 75%)',
    },
    // Paused on a breakpoint: a smaller arrow inside the dot, with the dot as a ring.
    '.cm-breakpoint > .cm-pausedArrow': {
      position: 'absolute',
      inset: '2px',
      width: 'auto',
      height: 'auto',
    },
    '.cm-line.cm-pausedLine, .cm-line.cm-pausedLine.cm-activeLine': { backgroundColor: 'rgb(255 204 0 / 0.15)' },

    '.cm-tooltip': {
      backgroundColor: '#252526',
      border: '1px solid #454545',
      borderRadius: '5px',
      color: '#cccccc',
      boxShadow: '0 4px 12px rgb(0 0 0 / 0.4)',
      overflow: 'hidden',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--font-mono)', maxHeight: '14em' },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '2px 8px', lineHeight: '1.6' },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#04395e', color: '#fff' },
    '.cm-completionMatchedText': { textDecoration: 'none', color: '#18a3ff', fontWeight: '600' },
    '.cm-completionDetail': { color: '#8b8b8b', fontStyle: 'normal', marginLeft: '1em' },
    '.cm-completionInfo': { padding: '6px 10px', whiteSpace: 'pre-wrap', fontFamily: 'var(--font-sans)', maxWidth: '320px' },
    '.cm-tooltip.cm-completionInfo': { marginLeft: '4px' },
    '.cm-tooltip-lint': { padding: '0' },
    '.cm-diagnostic': { padding: '6px 10px', borderLeftWidth: '3px' },
    '.cm-diagnostic-error': { borderLeftColor: '#f14c4c' },
    '.cm-diagnostic-warning': { borderLeftColor: '#cca700' },
    '.cm-panels': { backgroundColor: '#262626', color: '#d4d4d4' },
    '.cm-panels.cm-panels-top': { borderBottom: '1px solid rgb(255 255 255 / 0.1)' },
    '.cm-panels.cm-panels-bottom': { borderTop: '1px solid rgb(255 255 255 / 0.1)' },
    '.cm-searchMatch': { backgroundColor: 'rgb(234 92 0 / 0.33)' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgb(81 92 106 / 0.8)' },
    '.cm-textfield': {
      backgroundColor: 'rgb(255 255 255 / 0.08)',
      border: '1px solid transparent',
      borderRadius: '4px',
      color: 'inherit',
    },
    '.cm-button': {
      backgroundImage: 'none',
      backgroundColor: 'rgb(255 255 255 / 0.1)',
      border: 'none',
      borderRadius: '4px',
      color: 'inherit',
    },
  },
  { dark: true },
)

const highlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: '#569cd6' },
  { tag: t.controlKeyword, color: '#c586c0' },
  { tag: t.special(t.variableName), color: '#4fc1ff' },
  { tag: [t.function(t.variableName), t.definition(t.variableName)], color: '#dcdcaa' },
  { tag: t.variableName, color: '#9cdcfe' },
  { tag: t.number, color: '#b5cea8' },
  { tag: t.string, color: '#ce9178' },
  { tag: t.comment, color: '#6a9955' },
  { tag: t.operator, color: '#d4d4d4' },
  { tag: t.brace, color: '#ffd700' },
  { tag: t.paren, color: '#da70d6' },
  { tag: t.invalid, color: '#f44747' },
])

export const darkTheme = [editorTheme, syntaxHighlighting(highlightStyle)]
