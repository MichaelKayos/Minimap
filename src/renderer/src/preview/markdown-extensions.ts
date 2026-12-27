import MarkdownIt, { type MarkdownIt as Parser, type Token } from 'markdown-it'
import { dl } from '@mdit/plugin-dl'
import { fullEmoji } from '@mdit/plugin-emoji'
import { footnote } from '@mdit/plugin-footnote'
import { mark } from '@mdit/plugin-mark'
import { sub } from '@mdit/plugin-sub'
import { sup } from '@mdit/plugin-sup'
import { tex } from '@mdit/plugin-tex'
import type { typesetter } from './markdown-math'
import { tasklist } from '@mdit/plugin-tasklist'
import type { FilesMessages } from '../../../shared/i18n/de/files'
import { addSafeElements } from './markdown-safe-elements'
import { addCallouts } from './markdown-callouts'
import { addWikiSyntax } from './wiki-syntax'

type Labels = FilesMessages['markdown']

function appendPreview(text: Map<number, string>, id: number, token: Token) {
  const previous = text.get(id) ?? ''
  if (previous.length >= 240) return
  const content = token.children?.map((child) => child.content).join('') ?? ''
  text.set(id, (previous + ' ' + content).trim().slice(0, 240))
}

/** Vorschau nur aus Text, auch wenn die Fußnote selbst Links oder Auszeichnungen enthält. */
function footnoteTexts(tokens: Token[]) {
  const text = new Map<number, string>()
  let id: number | undefined
  for (const token of tokens) {
    if (token.type === 'footnote_open') id = Number(token.meta?.['id'])
    if (token.type === 'footnote_close') id = undefined
    if (id === undefined || token.type !== 'inline') continue
    appendPreview(text, id, token)
  }
  return text
}

function previews(tokens: Token[]) {
  const text = footnoteTexts(tokens)
  for (const token of tokens) {
    for (const ref of token.children ?? []) {
      if (ref.type === 'footnote_ref') ref.meta = { ...ref.meta, preview: text.get(Number(ref.meta?.['id'])) ?? '' }
    }
  }
}

function reference(token: Token) {
  const number = Number(token.meta?.['id']) + 1
  const key = number + '-' + Number(token.meta?.['subId'] ?? 0)
  return { number, key }
}

function localFootnotes(parser: Parser) {
  const escape = parser.utils.escapeHtml
  parser.core.ruler.push('note_previews', (state) => previews(state.tokens))
  parser.renderer.rules['footnote_ref'] = (tokens, index, _options, env) => {
    const token = tokens[index]!
    const { number, key } = reference(token)
    const preview = escape(String(token.meta?.['preview'] ?? ''))
    const label = escape((env as { texts: Labels }).texts.footnote(number))
    return `<sup class="footnote-ref"><button type="button" data-note="${number}" data-ref="${key}" aria-label="${label} · ${preview}">[${number}]</button><span class="footnote-preview" aria-hidden="true" data-preview="${preview}"></span></sup>`
  }
  parser.renderer.rules['footnote_open'] = (tokens, index) =>
    `<li class="footnote-item" data-footnote="${reference(tokens[index]!).number}" tabindex="-1">`
  parser.renderer.rules['footnote_anchor'] = (tokens, index, _options, env) => {
    const { number, key } = reference(tokens[index]!)
    const label = escape((env as { texts: Labels }).texts.backToNote(number))
    return ` <button type="button" class="footnote-backref" data-back="${key}" aria-label="${label}">↩</button>`
  }
}

/** Eigener Parser für den Arbeits-Thread. Die kompakte Inbox bleibt unverändert. */
export function documentParser(base: Parser) {
  const parser = new MarkdownIt({ html: false, linkify: true })
  addWikiSyntax(parser)
  Object.assign(parser.renderer.rules, base.renderer.rules)
  addCallouts(parser)
  addSafeElements(parser)
  // Ein Dateiname wie README.md ist keine Webadresse.
  parser.linkify.set({ fuzzyLink: false, fuzzyEmail: false })
  parser.use(tex, {
    delimiters: 'dollars',
    allowInlineWithSpace: false,
    mathFence: false,
    render: (source: string, display: boolean, env: unknown) => {
      const { math, texts } = env as { math: Awaited<ReturnType<typeof typesetter>>; texts: Labels }
      const html = math?.(source, display)
      if (html) return html
      const raw = display ? '$$\n' + source + '$$' : '$' + source + '$'
      const tag = display ? 'pre' : 'code'
      const escape = parser.utils.escapeHtml
      return `<${tag} class="math-source" title="${escape(texts.formulaFailed)}">${escape(raw)}</${tag}>`
    }
  })
  parser
    .use(dl)
    .use(mark)
    .use(sub)
    .use(sup)
    .use(footnote)
    .use(tasklist, { disabled: true, label: false })
    .use(fullEmoji, { shortcuts: {} })
  localFootnotes(parser)
  return parser
}
