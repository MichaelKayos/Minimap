import type { Token } from 'markdown-it'
import type { FilesMessages } from '../../../shared/i18n/de/files'
import { renderProperties, renderRawYaml, type Frontmatter } from './frontmatter'

type Texts = FilesMessages['markdown']

/** Sichtbarer Text ohne Markdown-Zeichen, Linkziele oder Codeblöcke. */
function prose(token: Token): string {
  let text = ''
  for (const child of token.children ?? []) {
    if (child.type === 'text' || child.type === 'code_inline') text += child.content
    if (child.type === 'softbreak' || child.type === 'hardbreak') text += ' '
  }
  return text
}

/** Näherung für Fließtext mit 200 Wörtern pro Minute. */
function readingStats(tokens: Token[], texts: Texts): string {
  let words = 0
  for (const token of tokens) {
    if (token.type === 'inline') words += prose(token).match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)?.length ?? 0
  }
  return words ? '<p class="reading-stats">' + texts.readingStats(words, Math.ceil(words / 200)) + '</p>' : ''
}

interface HeaderOptions {
  texts: Texts
  escape: (text: string) => string
  isWebAddress: (text: string) => boolean
}

function properties(head: Frontmatter, title: string, options: HeaderOptions): string {
  const { texts, escape } = options
  const raw = { label: texts.rawYaml, yaml: head.yaml }
  if (!head.properties) {
    return '<p class="yaml-notice">' + escape(texts.unsupportedYaml) + '</p>' + renderRawYaml(raw, escape, true)
  }
  const visible = head.properties.filter(
    ({ key, value }) => !(title && /^(title|titel)$/i.test(key) && String(value).trim() === title)
  )
  return renderProperties(visible, { ...options, raw })
}

/** Nur eine H1 auf oberster Ebene ist ein Titel. Eine spätere bleibt an ihrem Platz. */
export function documentTitle(tokens: Token[]) {
  const first = tokens.findIndex((token) => token.type === 'heading_open' && token.tag === 'h1' && token.level === 0)
  return { first, title: first < 0 ? '' : prose(tokens[first + 1]!).trim() }
}

export function documentHeader(tokens: Token[], head: Frontmatter | undefined, options: HeaderOptions) {
  const { first, title } = documentTitle(tokens)
  if (first >= 0) tokens[first]!.attrSet('data-document-title', '')
  const stats = readingStats(tokens, options.texts)
  const html = stats + (head ? properties(head, title, options) : '')
  // Markdown-it liefert für eine Überschrift Öffnung, Inline-Inhalt und Abschluss.
  return { html, titleTokens: first === 0 ? tokens.splice(0, 3) : [] }
}
