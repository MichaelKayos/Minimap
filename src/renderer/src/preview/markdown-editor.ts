import { EditorState } from '@codemirror/state'
import {
  EditorView,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  rectangularSelection,
  drawSelection
} from '@codemirror/view'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
  HighlightStyle,
  defaultHighlightStyle
} from '@codemirror/language'
import { defaultKeymap, history, historyKeymap, toggleComment } from '@codemirror/commands'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import type { LineTarget } from './line-target'

// Die Zuordnung von Markdown-Elementen und die Typografie bleiben bei CodeMirror.
// Seine Standardfarben sind für einen hellen Hintergrund gedacht.
const sourceHighlight = HighlightStyle.define(
  defaultHighlightStyle.specs.map((style) => ('color' in style ? { ...style, color: 'var(--source-syntax)' } : style))
)
const sourceTheme = EditorView.theme(
  {
    '&': { backgroundColor: 'var(--base)', color: 'var(--text)' },
    '& .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
      backgroundColor: 'var(--source-selection)'
    },
    '.cm-selectionMatch': { backgroundColor: 'var(--selected)' },
    '.cm-searchMatch': { backgroundColor: 'var(--find-match)', color: 'var(--find-match-text)' },
    '.cm-searchMatch.cm-searchMatch-selected': {
      backgroundColor: 'var(--find-current)',
      color: 'var(--find-current-text)'
    }
  },
  { dark: true }
)

/**
 * Cmd+/ öffnet unter macOS die Übersicht der Tastenkürzel (hotkeys-anzeigen/04); der Editor
 * nimmt sich die Taste dort nicht. Unter Windows und Linux bleibt Strg+/ „Kommentar umschalten“.
 */
const editorKeymap = [
  ...defaultKeymap.filter((binding) => binding.key !== 'Mod-/'),
  { win: 'Mod-/', linux: 'Mod-/', run: toggleComment }
]

/** Auch in der geteilten Ansicht verwendbar, ohne Zugriff auf Dateien oder Fenster. */
export function markdownExtensions() {
  return [
    markdown({ base: markdownLanguage, addKeymap: false, pasteURLAsLink: false }),
    lineNumbers(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    EditorView.lineWrapping,
    EditorState.allowMultipleSelections.of(true),
    drawSelection(),
    rectangularSelection(),
    bracketMatching(),
    foldGutter(),
    history(),
    highlightSelectionMatches(),
    sourceTheme,
    syntaxHighlighting(sourceHighlight),
    keymap.of([...editorKeymap, ...historyKeymap, ...searchKeymap, ...foldKeymap])
  ]
}

export function placeSelection(view: EditorView, target: LineTarget): void {
  const doc = view.state.doc
  const at = (line: number) => doc.line(Math.max(1, Math.min(doc.lines, line)))
  const line = at(target.line)
  const anchor = target.offsets
    ? Math.min(doc.length, target.offsets.start)
    : Math.min(line.to, line.from + Math.max(0, (target.column ?? 1) - 1))
  const head = target.offsets
    ? Math.min(doc.length, target.offsets.end)
    : target.endLine
      ? at(target.endLine).to
      : anchor
  view.dispatch({ selection: { anchor, head }, effects: EditorView.scrollIntoView(anchor, { y: 'center' }) })
  if (!target.background) view.focus()
}
