/**
 * Stellt Markdown dar. Der Inhalt ist nicht vertrauenswürdig: HTML darin
 * erscheint als Text, Bilder lädt die App nicht, und nur Adressen aus dem Netz
 * bleiben Ziel eines Links.
 */
import MarkdownIt from 'markdown-it'
import { highlighterFor } from './highlight'
import { languageOfAlias } from './language'

export const isWebAddress = (address: string): boolean => /^https?:\/\//i.test(address)

const markdown = new MarkdownIt({ html: false })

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
  const token = tokens[index]!
  const alt = renderer.renderInlineAsText(token.children ?? [], options, env)
  const source = String(token.attrGet('src') ?? '')
  // Eingebettete Daten sind als Text nur lang.
  const shown = source.startsWith('data:') ? 'eingebettet' : source
  return `<span class="image-note" title="${markdown.utils.escapeHtml(shown)}">Bild: ${markdown.utils.escapeHtml(alt || shown)}</span>`
}

/** Die Sprache eines Code-Blocks: das erste Wort hinter dem Zaun. */
const fenceLanguage = (info: string): string | undefined =>
  languageOfAlias(info.trim().split(/\s+/)[0] ?? '')

export async function renderMarkdown(source: string): Promise<string> {
  const env = {}
  const tokens = markdown.parse(source, env)
  // Die Sprachen laden nach, darstellen muss markdown-it in einem Zug.
  const highlighters = new Map<string, (code: string) => string>()
  for (const token of tokens) {
    if (token.type !== 'fence') continue
    const language = fenceLanguage(token.info)
    if (language && !highlighters.has(language)) {
      highlighters.set(language, await highlighterFor(language))
    }
  }
  return markdown.renderer.render(
    tokens,
    {
      ...markdown.options,
      // Leer heißt: markdown-it maskiert den Text selbst.
      highlight: (code, info) => highlighters.get(fenceLanguage(info) ?? '')?.(code) ?? ''
    },
    env
  )
}
