import { EditorSelection, Prec, type EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { insertNewline, insertNewlineKeepIndent, indentWithTab } from '@codemirror/commands'
import { indentOnInput, syntaxTree } from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { deleteMarkupBackward, insertNewlineContinueMarkup, pasteURLAsLink } from '@codemirror/lang-markdown'
import type { HostInfo } from '../../../shared/host'
import { applyFormat, formatShortcut, surround } from './markdown-format'

export function writingDefaults() {
  return {
    slash: true,
    lists: true,
    numbers: true,
    tasks: true,
    quotes: true,
    fences: true,
    indent: true,
    tables: true,
    urls: true,
    wrap: true
  }
}
export type WritingOptions = ReturnType<typeof writingDefaults>

function continuation(line: string, options: WritingOptions) {
  const marker = line.trimStart().replace(/^(?:>\s*)+/, '')
  if (/^[-+*]\s+\[[ xX]\]/.test(marker)) return options.tasks
  if (/^[-+*]\s/.test(marker)) return options.lists
  if (/^\d+[.)]\s/.test(marker)) return options.numbers
  return options.quotes && line.trimStart().startsWith('>')
}

function closeFence(view: EditorView) {
  const { state } = view
  const { main, ranges } = state.selection
  const line = state.doc.lineAt(main.head)
  if (ranges.length > 1 || !main.empty || line.to !== main.head) return false
  const match = /^(\s*)(`{3,}|~{3,})[^`~]*$/.exec(line.text)
  if (!match) return false
  const opening = syntaxTree(state).resolveInner(line.from + match[1]!.length, 1).parent
  if (
    opening?.name !== 'FencedCode' ||
    opening.from !== line.from + match[1]!.length ||
    opening.getChildren('CodeMark').length !== 1
  )
    return false
  const next = '\n' + match[1]
  view.dispatch({
    changes: { from: main.head, insert: next + next + match[2] },
    selection: { anchor: main.head + next.length },
    userEvent: 'input'
  })
  return true
}

function enter(view: EditorView, options: WritingOptions) {
  if (view.state.readOnly) return false
  if (options.fences && closeFence(view)) return true
  if (
    view.state.selection.ranges.every((r) => continuation(view.state.doc.lineAt(r.head).text, options)) &&
    insertNewlineContinueMarkup(view)
  )
    return true
  return options.indent ? insertNewlineKeepIndent(view) : insertNewline(view)
}

function appendRow(state: EditorState, bars: number[], cells: { from: number; to: number }[]) {
  for (let index = 1; index < bars.length; index++) {
    const start = bars[index - 1]! + 1
    const value = state.sliceDoc(start, bars[index]!)
    const from = start + value.length - value.trimStart().length
    cells.push({ from, to: from + value.trim().length })
  }
}

/** Trennzeichen aus dem Markdown-Baum: ein maskiertes Rohr bleibt Teil des Zelltexts. */
function tableCells(state: EditorState) {
  const { head } = state.selection.main
  let node = syntaxTree(state).resolveInner(head, -1)
  while (node.name !== 'Table' && node.parent) node = node.parent
  if (node.name !== 'Table') return []
  const cells: { from: number; to: number }[] = []
  for (let row = node.firstChild; row; row = row.nextSibling) {
    if (row.name !== 'TableHeader' && row.name !== 'TableRow') continue
    const bars = row.getChildren('TableDelimiter').map((mark) => mark.from)
    if (bars[0] !== row.from) bars.unshift(row.from - 1)
    if (bars.at(-1) !== row.to - 1) bars.push(row.to)
    appendRow(state, bars, cells)
  }
  return cells
}

function moveCell(view: EditorView, direction: number) {
  if (view.state.selection.ranges.length !== 1) return false
  const cells = tableCells(view.state)
  const { head } = view.state.selection.main
  if (!cells.length) return false
  const index = cells.findLastIndex((cell) => cell.from <= head)
  const next = cells[(Math.max(0, index) + direction + cells.length) % cells.length]!
  view.dispatch({ selection: EditorSelection.range(next.from, next.to), scrollIntoView: true })
  return true
}

const closers = new Map(
  Object.entries({ '*': '*', _: '_', '~': '~', '`': '`', '[': ']', '(': ')', '{': '}', '"': '"', "'": "'" })
)

function wrapInput(view: EditorView, _from: number, _to: number, text: string) {
  const closing = closers.get(text)
  if (!closing || view.composing || view.state.selection.ranges.some((range) => range.empty)) return false
  return surround(view, text, closing)
}

export function writingExtensions(options: WritingOptions, host: HostInfo['id']) {
  return [
    Prec.highest(
      EditorView.domEventHandlers({
        keydown(event, view) {
          const action = formatShortcut(event, host)
          return action ? applyFormat(view, action) : false
        }
      })
    ),
    Prec.high(
      keymap.of([
        { key: 'Enter', run: (view) => enter(view, options) },
        {
          key: 'Backspace',
          run: (view) =>
            continuation(view.state.doc.lineAt(view.state.selection.main.head).text, options) &&
            deleteMarkupBackward(view)
        },
        ...(options.tables
          ? [
              {
                key: 'Tab',
                run: (view: EditorView) => moveCell(view, 1),
                shift: (view: EditorView) => moveCell(view, -1)
              }
            ]
          : []),
        ...(options.indent ? [indentWithTab] : [])
      ])
    ),
    options.indent ? indentOnInput() : [],
    options.urls ? pasteURLAsLink : [],
    options.wrap
      ? [Prec.highest(EditorView.inputHandler.of(wrapInput)), closeBrackets(), keymap.of(closeBracketsKeymap)]
      : []
  ]
}
