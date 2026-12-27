import type { MarkdownIt, StateBlock, StateInline } from 'markdown-it'

/** Nur diese Schreibweisen erzeugen feste Tokens. Quellattribute und beliebiges HTML bleiben Text. */
const opening = /^<details(?:[ \t]+(open)(?:[ \t]*=[ \t]*(?:"(?:open)?"|'(?:open)?'|open))?)?[ \t]*>[ \t]*/i
const closing = /^<\/details[ \t]*>[ \t]*$/i
const summary = /^<summary[ \t]*>(.*?)<\/summary[ \t]*>[ \t]*(.*)$/i
const structure = /<\/?(?:details|summary)\b/i

function keyboard(state: StateInline, silent: boolean) {
  if (state.src[state.pos] !== '<') return false
  const match = /^<kbd[ \t]*>([^<>\n]+)<\/kbd[ \t]*>/i.exec(state.src.slice(state.pos, state.posMax))
  if (!match) return false
  if (!silent) state.push('keycap', 'kbd', 0).content = state.md.utils.unescapeAll(match[1]!)
  state.pos += match[0].length
  return true
}

function line(state: StateBlock, n: number) {
  return state.src.slice(state.bMarks[n]! + state.tShift[n]!, state.eMarks[n]!)
}

function header(state: StateBlock, start: number, end: number) {
  if (state.sCount[start]! - state.blkIndent >= 4) return
  const first = line(state, start)
  const open = opening.exec(first)
  if (!open) return
  const rest = first.slice(open[0].length)
  const row = rest ? start : state.skipEmptyLines(start + 1)
  if (row >= end || state.sCount[row]! < state.blkIndent) return
  const caption = summary.exec(rest || line(state, row))
  if (!caption || !caption[1]!.trim() || structure.test(caption[1]!)) return
  const tail = caption[2]!.trimEnd()
  const body = tail ? /^(.*?)<\/details[ \t]*>$/i.exec(tail)?.[1] : undefined
  if (tail && (body === undefined || structure.test(body))) return
  return { open: !!open[1], row, title: caption[1]!, body }
}

function fenceAt(text: string, fence: string) {
  const mark = /^(\x60{3,}|~{3,})/.exec(text)?.[1]
  if (!mark) return fence
  if (!fence) return mark
  return mark.startsWith(fence) && !text.slice(mark.length).trim() ? '' : fence
}

/** Endmarken in eingerücktem und eingezäuntem Code gehören zum Beispiel. */
function* structuralLines(state: StateBlock, start: number, end: number) {
  let fence = ''
  for (let n = start; n < end; n++) {
    if (state.isEmpty(n)) continue
    const indent = state.sCount[n]! - state.blkIndent
    if (indent < 0) return
    if (indent >= 4) continue
    const text = line(state, n)
    fence = fenceAt(text, fence)
    if (!fence) yield { text, n }
  }
}

/** Auch nicht geschlossene Paare nur einmal durchlaufen. */
function findClosing(state: StateBlock, start: number, end: number, known: Map<number, number>) {
  const cached = known.get(start)
  if (cached !== undefined) return cached
  const stack: number[] = []
  for (const { text, n } of structuralLines(state, start, end)) {
    if (opening.test(text) && !/<\/details\s*>$/i.test(text)) stack.push(n)
    if (!closing.test(text)) continue
    const from = stack.pop()
    if (from === undefined) break
    known.set(from, n)
    if (from === start) return n
  }
  for (const from of stack) known.set(from, -1)
  return -1
}

function inline(state: StateBlock, text: string, row: number) {
  const token = state.push('inline', '', 0)
  token.map = [row, row + 1]
  token.content = text
  token.children = []
}

function renderDetails(state: StateBlock, start: number, stop: number, data: NonNullable<ReturnType<typeof header>>) {
  const details = state.push('details_open', 'details', 1)
  details.map = [start, stop + 1]
  details.attrSet('class', 'markdown-details')
  if (data.open) details.attrSet('open', '')
  state.push('summary_open', 'summary', 1)
  inline(state, data.title, data.row)
  state.push('summary_close', 'summary', -1)
  if (data.body !== undefined) inline(state, data.body, data.row)
  else {
    const limit = state.lineMax
    state.lineMax = stop
    state.md.block.tokenize(state, data.row + 1, stop)
    state.lineMax = limit
  }
  state.push('details_close', 'details', -1)
  state.line = stop + 1
}

export function addSafeElements(parser: MarkdownIt) {
  parser.inline.ruler.before('autolink', 'keycap', keyboard)
  parser.renderer.rules['keycap'] = (tokens, index) =>
    '<kbd>' + parser.utils.escapeHtml(tokens[index]!.content) + '</kbd>'
  const closings = new WeakMap<StateBlock, Map<number, number>>()
  parser.block.ruler.before(
    'html_block',
    'details',
    (state, start, end, silent) => {
      const data = header(state, start, end)
      if (!data) return false
      const known = closings.get(state) ?? new Map<number, number>()
      closings.set(state, known)
      const stop = data.body !== undefined ? data.row : findClosing(state, start, end, known)
      if (stop < data.row || stop >= end) return false
      if (!silent) renderDetails(state, start, stop, data)
      return true
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] }
  )
}
