import MarkdownIt, { type Token } from 'markdown-it'
import type { DiffSpan, DocumentChange, DocumentDiff } from './document-diff'
import { lineChanges } from './markdown-changes'

const markdown = new MarkdownIt({ html: false, maxNesting: 12 })
const tags = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'th',
  'td',
  'tr',
  'strong',
  'em',
  's'
])
const maxLines = 80
const maxChars = 8192

/** Nur die betroffene Stelle auswerten. Bei Tabellen auch die Kopfzeilen mitnehmen. */
function excerpt(lines: string[], range: DiffSpan) {
  let first = range.start
  if (first < range.end && lines[first]?.includes('|')) {
    while (first > 0 && range.start - first < maxLines / 2 && lines[first - 1]!.includes('|')) first--
  }
  const end = Math.min(range.end, first + maxLines)
  const content = lines.slice(first, end).join('\n')
  return { text: content.slice(0, maxChars), limited: end < range.end || content.length > maxChars }
}

interface TextRun {
  start: number
  end: number
}
interface Paragraph {
  tag: string
  children: Piece[]
}
export type Piece = Paragraph | TextRun

/** Es werden nur bekannte Strukturelemente und Text übertragen. Keine Attribute, URLs oder rohes HTML. */
function structure(source: string) {
  const root: Piece[] = []
  const stack = [root]
  const words: string[] = []
  function append(text: string) {
    const start = words.length
    words.push(...(text.match(/[\p{L}\p{M}\p{N}_]+|\s+|./gu) ?? []))
    stack.at(-1)!.push({ start, end: words.length })
  }
  function visit(token: Token): void {
    if (token.type === 'inline') return token.children?.forEach(visit)
    if (token.type === 'softbreak' || token.type === 'hardbreak') return append('\n')
    if (!token.nesting) return append(token.content)
    if (!tags.has(token.tag)) return
    if (token.nesting === -1) {
      stack.pop()
      return
    }
    const children: Piece[] = []
    stack.at(-1)!.push({ tag: token.tag, children })
    stack.push(children)
  }
  markdown.parse(source, {}).forEach(visit)
  return { root, words, marked: new Uint8Array(words.length) }
}

export type WordSide = ReturnType<typeof structure>
export function proseDiff(diff: DocumentDiff, change: DocumentChange) {
  const before = excerpt(diff.left, change.left)
  const after = excerpt(diff.right, change.right)
  const left = structure(before.text)
  const right = structure(after.text)
  const edits = lineChanges(left.words, right.words)
  for (const edit of edits) {
    left.marked.fill(1, edit.start, edit.end)
    right.marked.fill(1, edit.from, edit.to)
  }
  return { left, right, limited: before.limited || after.limited, markupOnly: !edits.length && change.kind !== 'moved' }
}
