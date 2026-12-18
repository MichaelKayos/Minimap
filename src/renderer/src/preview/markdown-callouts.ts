import type { MarkdownIt, Token } from 'markdown-it'
import type { callouts } from '../../../shared/i18n/de/callouts'

type Kind = keyof typeof callouts
const icons: Record<Kind, string> = {
  NOTE: 'M3 2h10v9l-3 3H3z M6 6h4 M6 9h3 M10 14v-3h3',
  TIP: 'M6 11C6 9 3 8 3 6a5 5 0 0 1 10 0c0 2-3 3-3 5z M6 14h4',
  IMPORTANT: 'M2 2h12v10H8l-4 3v-3H2z M8 4v3 M8 9v.4',
  WARNING: 'M8 1 15 14H1z M8 6v3 M8 11v.4',
  CAUTION: 'M5 1h6l4 4v6l-4 4H5l-4-4V5z M8 4v5 M8 11v.4',
  INFO: 'M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1 M8 5v.4 M8 8v3',
  SUCCESS: 'M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1 M4 8l3 3 5-6',
  QUESTION: 'M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1 M6 6a2 2 0 1 1 3 2l-1 1 M8 11v.4',
  BUG: 'M4 6h8v4a4 4 0 1 1-8 0z M6 6V4a2 2 0 1 1 4 0v2 M8 8v6 M2 4l2 3 M1 9h3 M2 14l2-3 M14 4l-2 3 M15 9h-3 M14 14l-2-3',
  EXAMPLE: 'M3 2h10v12H3z M6 6h4 M6 9h4 M6 12h2'
}

function known(value: string): value is Kind {
  return Object.hasOwn(icons, value)
}

function marker(line: string) {
  const match = /^\[!([a-z]+)\]([+-]?)(?:[ \t]+(.*))?$/i.exec(line.trimEnd())
  const kind = match?.[1]?.toUpperCase()
  if (!match || !kind || !known(kind)) return undefined
  return { kind, fold: match[2], title: match[3] ?? '' }
}

function closingQuote(tokens: Token[], index: number) {
  const level = tokens[index]!.level
  for (let at = index + 1; at < tokens.length; at++) {
    const token = tokens[at]!
    if (token.type === 'blockquote_close' && token.level === level) return token
  }
  return undefined
}

/** Nur der erste Absatz im Zitat kann einen Hinweis einleiten. Den Rest
 * einschließlich Listen und Code verarbeitet Markdown-it wie gewohnt. */
function convert(tokens: Token[], index: number, labels: typeof callouts, escape: (title: string) => string) {
  const open = tokens[index]!
  const inline = tokens[index + 2]
  if (tokens[index + 1]?.type !== 'paragraph_open' || inline?.type !== 'inline') return
  const [first, ...rest] = inline.content.split('\n')
  const hint = marker(first!)
  if (!hint) return
  const close = closingQuote(tokens, index)
  if (!close) return
  const { kind, fold, title } = hint
  const heading = fold ? 'summary' : 'div'
  const icon =
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[kind] +
    '"/></svg>'
  open.type = 'callout_open'
  open.tag = close.tag = fold ? 'details' : 'aside'
  open.attrSet('class', 'callout')
  open.attrSet('data-kind', kind)
  if (fold) open.attrSet('data-initial', fold)
  else open.attrSet('role', 'note')
  if (fold === '+') open.attrSet('open', '')
  open.content =
    '<' +
    heading +
    ' class="callout-title">' +
    icon +
    '<strong>' +
    escape(labels[kind]) +
    '</strong>' +
    (title ? ' · ' + escape(title) : '') +
    '</' +
    heading +
    '>\n'
  if (!rest.length) {
    tokens.splice(index + 1, 3)
    return
  }
  inline.content = rest.join('\n')
  // Die Markierung verbraucht eine Quellzeile. Beide Bereiche zählen ab null.
  for (const token of [tokens[index + 1]!, inline]) if (token.map) token.map = [token.map[0] + 1, token.map[1]]
}

export function addCallouts(parser: MarkdownIt) {
  parser.core.ruler.before('inline', 'document-callouts', (state) => {
    const { callouts: labels } = state.env['texts'] as { callouts: typeof callouts }
    for (const [index, token] of state.tokens.entries()) {
      if (token.type === 'blockquote_open') convert(state.tokens, index, labels, parser.utils.escapeHtml)
    }
  })
  parser.renderer.rules['callout_open'] = (tokens, index, options, _env, renderer) =>
    renderer.renderToken(tokens, index, options) + tokens[index]!.content
}
