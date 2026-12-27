import { EditorSelection, type EditorState, type SelectionRange } from '@codemirror/state'
import { isolateHistory } from '@codemirror/commands'
import type { EditorView } from '@codemirror/view'
import { matchesKeys, type KeyPress } from '../../../shared/command-keys'
import type { HostInfo } from '../../../shared/host'

const prefixes = {
  h1: '# ',
  h2: '## ',
  h3: '### ',
  h4: '#### ',
  h5: '##### ',
  h6: '###### ',
  bullet: '- ',
  ordered: '1. ',
  task: '- [ ] ',
  quote: '> '
}
const pairs = {
  bold: ['**', '**'],
  italic: ['*', '*'],
  strike: ['~~', '~~'],
  link: ['[', ']()'],
  image: ['![', ']()'],
  code: ['`', '`']
} as const

export type FormatAction = keyof typeof prefixes | keyof typeof pairs | 'fence' | 'table'
export const shortcuts: Partial<Record<FormatAction, string>> = {
  bold: 'Mod+B',
  italic: 'Mod+I',
  link: 'Mod+Alt+K',
  code: 'Mod+E',
  h1: 'Mod+Alt+1',
  h2: 'Mod+Alt+2',
  h3: 'Mod+Alt+3',
  h4: 'Mod+Alt+4',
  h5: 'Mod+Alt+5',
  h6: 'Mod+Alt+6'
}

export function formatShortcut(event: KeyPress, host: HostInfo['id']) {
  if (!event.ctrlKey && !event.metaKey) return undefined
  return (Object.keys(shortcuts) as FormatAction[]).find((action) => matchesKeys(event, shortcuts[action]!, host))
}

function shift(range: SelectionRange, offset: number) {
  return EditorSelection.range(range.anchor + offset, range.head + offset)
}

function wrap(state: EditorState, left: string, right: string, toggle: boolean) {
  return state.changeByRange((range) => {
    const { from, to } = range
    const remove =
      toggle &&
      from >= left.length &&
      state.sliceDoc(from - left.length, from) === left &&
      state.sliceDoc(to, to + right.length) === right
    const changes = remove
      ? [
          { from: from - left.length, to: from },
          { from: to, to: to + right.length }
        ]
      : [
          { from, insert: left },
          { from: to, insert: right }
        ]
    return { changes, range: shift(range, remove ? -left.length : left.length) }
  })
}

export function surround(view: EditorView, left: string, right: string, toggle = false) {
  if (view.state.readOnly) return false
  view.dispatch({
    ...wrap(view.state, left, right, toggle),
    annotations: isolateHistory.of('full'),
    userEvent: 'input.format'
  })
  return true
}

/** Bei mehreren Markierungen in derselben Zeile wird der Einzug nur einmal bearbeitet. */
function markLines(state: EditorState, action: keyof typeof prefixes) {
  const { doc } = state
  const lines = new Set<number>()
  for (const range of state.selection.ranges) {
    const first = doc.lineAt(range.from).number
    const last = doc.lineAt(Math.max(range.from, range.to - 1)).number
    for (let n = first; n <= last; n++) lines.add(n)
  }
  const changes = state.changes(
    Array.from(lines, (n, index) => {
      const line = doc.line(n)
      const indent = /^\s*/.exec(line.text)![0].length
      const from = line.from + indent
      const body = line.text.slice(indent)
      const marker = action === 'ordered' ? index + 1 + '. ' : prefixes[action]
      const existing = action.startsWith('h') ? /^#{1,6}\s+/.exec(body)?.[0] : undefined
      const remove = body.startsWith(marker)
      return { from, to: from + (remove ? marker.length : (existing?.length ?? 0)), insert: remove ? '' : marker }
    })
  )
  return { changes, selection: state.selection.map(changes, 1) }
}

/** Vorlagen beginnen und enden auf einer eigenen Zeile, auch mitten im Absatz. */
function insertBlock(state: EditorState, table: boolean) {
  return state.changeByRange((range) => {
    const line = state.doc.lineAt(range.from)
    const indent = /^\s*/.exec(line.text)![0]
    const before = line.text.slice(0, range.from - line.from)
    const after = range.to < state.doc.lineAt(range.to).to ? '\n' + indent : ''
    const selected = state.sliceDoc(range.from, range.to)
    let size = 3
    for (const run of selected.matchAll(/`+/g)) size = Math.max(size, run[0].length + 1)
    const fence = '`'.repeat(size)
    const prefix = (before.trim() ? '\n' + indent : '') + (table ? '| ' : fence + '\n' + indent)
    const suffix = table ? ' |  |\n' + indent + '| --- | --- |\n' + indent + '|  |  |' : '\n' + indent + fence
    return {
      changes: { from: range.from, to: range.to, insert: prefix + selected + suffix + after },
      range: shift(range, prefix.length)
    }
  })
}

export function applyFormat(view: EditorView, action: FormatAction) {
  if (view.state.readOnly) return false
  if (action in pairs) {
    const [left, right] = pairs[action as keyof typeof pairs]
    return surround(view, left, right, true)
  }
  const changes =
    action === 'table' || action === 'fence'
      ? insertBlock(view.state, action === 'table')
      : markLines(view.state, action as keyof typeof prefixes)
  view.dispatch({ ...changes, annotations: isolateHistory.of('full'), userEvent: 'input.format' })
  return true
}
