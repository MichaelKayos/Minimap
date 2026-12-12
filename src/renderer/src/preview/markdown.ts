/**
 * Stellt Markdown dar. Der Inhalt ist nicht vertrauenswürdig: HTML darin
 * erscheint als Text, Bilder lädt die App nicht, und nur Adressen aus dem Netz
 * bleiben Ziel eines Links. Mermaid-Blöcke werden zu Diagrammen.
 */
import MarkdownIt from 'markdown-it'
import { messagesFor, type Language } from '../../../shared/i18n'
import type { FilesMessages } from '../../../shared/i18n/de/files'
import { type Diagram, isDiagram, renderDiagram } from './diagram'
import { renderProperties, splitFrontmatter } from './frontmatter'
import { highlighterFor } from './highlight'
import { languageOfAlias } from './language'
import { lineDigits } from './line-count'

const isWebAddress = (address: string): boolean => /^https?:\/\//i.test(address)

const markdown = new MarkdownIt({ html: false })

/** Was die Regeln beim Darstellen brauchen: die Texte der Oberfläche. */
type RenderEnv = {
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
  const shown = source.startsWith('data:') ? texts.embedded : source
  return `<span class="image-note" title="${markdown.utils.escapeHtml(shown)}">${texts.image(markdown.utils.escapeHtml(alt || shown))}</span>`
}

const defaultFence = markdown.renderer.rules['fence']!

// Ein Diagramm erscheint als Bild. Kann Pele es nicht zeichnen, bleibt der Code
// stehen, darunter der Grund.
markdown.renderer.rules['fence'] = (tokens, index, options, env, renderer) => {
  const diagram = (tokens[index]!.meta as { diagram?: Diagram } | null)?.diagram
  if (diagram && 'svg' in diagram) return `<figure class="diagram">${diagram.svg}</figure>\n`
  const code = defaultFence(tokens, index, options, env, renderer)
  if (!diagram) return code
  return `${code}<p class="diagram-error">${(env as RenderEnv).texts.diagramFailed(markdown.utils.escapeHtml(diagram.error))}</p>\n`
}

/** Die Sprache eines Code-Blocks: das erste Wort hinter dem Zaun. */
const fenceLanguage = (info: string): string | undefined => languageOfAlias(info.trim().split(/\s+/)[0] ?? '')

interface MarkdownOptions {
  /** Ein Kopf aus YAML am Anfang zeigt die Eigenschaften der Datei. */
  frontmatter?: boolean
  /** Für Text, den die Darstellung selbst einfügt. Ohne Angabe Deutsch. */
  language?: Language
}

/** Nachrichten werden ohne Diagramme oder nachladende Syntaxhervorhebung dargestellt. */
export function renderMessageMarkdown(source: string, language: Language): string {
  return markdown.render(source, { texts: messagesFor(language).files.markdown } satisfies RenderEnv)
}

export async function renderMarkdown(source: string, options: MarkdownOptions = {}): Promise<string> {
  const texts = messagesFor(options.language ?? 'de').files.markdown
  const head = options.frontmatter ? splitFrontmatter(source) : undefined
  if (!head) return renderBody(source, texts)
  // Was die App nicht versteht, zeigt sie als YAML, statt es zu verlieren.
  const properties = head.properties
    ? head.properties.length
      ? renderProperties(head.properties, { escape: markdown.utils.escapeHtml, isWebAddress, texts })
      : ''
    : await renderBody(yamlFence(head.yaml), texts)
  return properties + (await renderBody(head.body, texts))
}

/** Ein Code-Block, dessen Zaun länger ist als jede Folge von Backticks im Text. */
function yamlFence(yaml: string): string {
  const longest = Math.max(0, ...(yaml.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}yaml\n${yaml}\n${fence}\n`
}

async function renderBody(source: string, texts: RenderEnv['texts']): Promise<string> {
  const env: RenderEnv = { texts }
  const tokens = markdown.parse(source, env)
  // Die Sprachen laden nach, darstellen muss markdown-it in einem Zug. Ohne
  // bekannte Sprache bleibt der Code ohne Farben, ist aber in Zeilen geteilt.
  const highlighters = new Map<string, Awaited<ReturnType<typeof highlighterFor>>>()
  for (const token of tokens) {
    if (token.type !== 'fence') continue
    if (isDiagram(token.info)) {
      const diagram = await renderDiagram(token.content)
      token.meta = { ...token.meta, diagram }
      if ('svg' in diagram) continue
    }
    const language = fenceLanguage(token.info) ?? ''
    if (!highlighters.has(language)) {
      highlighters.set(language, await highlighterFor(language || undefined))
    }
  }
  return markdown.renderer.render(
    tokens,
    {
      ...markdown.options,
      highlight: (code, info) => {
        // Leer heißt: markdown-it maskiert den Text selbst.
        if (!code) return ''
        // Nach dem letzten Zeilenumbruch beginnt keine Zeile mehr.
        const lines = code.endsWith('\n') ? code.slice(0, -1) : code
        return highlighters.get(fenceLanguage(info) ?? '')?.(lines, lineDigits(code)) ?? ''
      }
    },
    env
  )
}
