/**
 * Der gemeinsame Parser für Markdown mit seinen Regeln: HTML erscheint als Text, Bilder bleiben inaktive Platzhalter, nur
 * Adressen aus dem Netz bleiben Ziel eines Links. Ohne Syntaxfarben, Diagramme und Formeln, damit die Handyseite
 * (remote-control/03) und die Nachrichten ihn ohne diese Pakete nutzen; Dokumente ergänzt `markdown.ts`.
 */
import MarkdownIt from 'markdown-it'
import type { FilesMessages } from '../../../shared/i18n/de/files'
import type { Diagram } from './diagram'
import { oversized } from './document-image'
import { addWikiSyntax } from './wiki-syntax'
import { codeBlock } from './code-block'
import type { typesetter } from './markdown-math'

export const isWebAddress = (address: string): boolean => /^https?:\/\//i.test(address)

export const markdown = new MarkdownIt({ html: false })
addWikiSyntax(markdown)

/** Was die Regeln beim Darstellen brauchen: die Texte der Oberfläche. */
export type RenderEnv = {
  math?: Awaited<ReturnType<typeof typesetter>>
  texts: FilesMessages['markdown']
}

markdown.renderer.rules['link_open'] = (tokens, index, options, _env, renderer) => {
  const token = tokens[index]!
  const target = String(token.attrGet('href') ?? '')
  token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'href' && name !== 'title')
  if (isWebAddress(target)) token.attrPush(['href', target])
  // Das wirkliche Ziel, nicht ein Titel aus der Datei.
  token.attrPush(['title', target])
  return renderer.renderToken(tokens, index, options)
}

markdown.renderer.rules['image'] = (tokens, index, options, env, renderer) => {
  const { texts } = env as RenderEnv
  const token = tokens[index]!
  const alt = renderer.renderInlineAsText(token.children ?? [], options, env)
  const source = String(token.attrGet('src') ?? '')
  // Eingebettete Daten sind als Text nur lang.
  const escape = markdown.utils.escapeHtml
  const shown = /^data:/i.test(source) ? texts.embedded : source
  const caption = String(token.attrGet('title') ?? '')
  const address = oversized(source) ? 'data-image-source="" data-oversize' : `data-image-source="${escape(source)}"`
  return `<span class="image-note" title="${escape(shown)}" ${address} data-alt="${escape(alt)}" data-caption="${escape(caption)}">${texts.image(escape(alt || shown))}</span>`
}

// Nur die Dokumentansicht bekommt einen Platz für lokale Tabellenaktionen.
for (const type of ['table_open', 'table_close']) {
  markdown.renderer.rules[type] = (tokens, index, options, _env, renderer) => {
    const html = renderer.renderToken(tokens, index, options)
    if (!tokens[index]!.meta?.['documentTable']) return html
    return type === 'table_open'
      ? '<div class="markdown-table"><div class="table-tools"></div>' + html
      : html + '</div>\n'
  }
}

const defaultFence = markdown.renderer.rules['fence']!

// Ein Diagramm erscheint als Bild. Kann Pele es nicht zeichnen, bleibt der Code
// stehen, darunter der Grund.
markdown.renderer.rules['fence'] = (tokens, index, options, env, renderer) => {
  const meta = tokens[index]!.meta as { diagram?: Diagram; blockId?: number } | null
  const diagram = meta?.diagram
  const reference = meta?.blockId === undefined ? '' : ` data-source-block="${meta.blockId}"`
  if (diagram && 'svg' in diagram) {
    const tools = reference ? '<div class="diagram-tools"></div>' : ''
    const source = reference
      ? '<pre hidden><code>' + markdown.utils.escapeHtml(tokens[index]!.content) + '</code></pre>'
      : ''
    return `<figure class="diagram"${reference}>${tools}${diagram.svg}${source}</figure>\n`
  }
  const pre = defaultFence(tokens, index, options, env, renderer)
  const code =
    meta?.blockId === undefined ? pre : codeBlock(tokens[index]!, meta.blockId, pre, markdown.utils.escapeHtml)
  if (!diagram) return code
  const texts = (env as RenderEnv).texts
  const position = diagram.line > 0 ? texts.diagramPosition(diagram.line, diagram.column) : ''
  return (
    code +
    '<p class="diagram-error">' +
    texts.diagramFailed(markdown.utils.escapeHtml(position + diagram.error)) +
    '</p>\n'
  )
}

const defaultIndented = markdown.renderer.rules['code_block']!
markdown.renderer.rules['code_block'] = (tokens, index, options, env, renderer) => {
  const token = tokens[index]!
  const id = token.attrGet('data-source-block')
  if (id === null) return defaultIndented(tokens, index, options, env, renderer)
  const pre = options.highlight?.(token.content, '', '') ?? ''
  return codeBlock(token, Number(id), pre, markdown.utils.escapeHtml)
}
