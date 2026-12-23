/**
 * Stellt Markdown dar. Der Inhalt ist nicht vertrauenswürdig: HTML darin
 * erscheint als Text, Bilder bleiben inaktive Platzhalter, und nur Adressen aus dem Netz
 * bleiben Ziel eines Links. Mermaid-Blöcke werden zu Diagrammen.
 */
import MarkdownIt, { type Env, type Token } from 'markdown-it'
import { messagesFor, type Language } from '../../../shared/i18n'
import type { FilesMessages } from '../../../shared/i18n/de/files'
import { type Diagram, isDiagram, renderDiagram } from './diagram'
import { oversized } from './document-image'
import { documentHeader } from './document-header'
import { renderProperties, splitFrontmatter } from './frontmatter'
import { highlighterFor } from './highlight'
import { languageOfAlias } from './language'
import { lineDigits } from './line-count'
import { addWikiSyntax } from './wiki-syntax'
import { codeBlock } from './code-block'
import { typesetter } from './markdown-math'
import { markBlocks } from './markdown-blocks'

const isWebAddress = (address: string): boolean => /^https?:\/\//i.test(address)

const markdown = new MarkdownIt({ html: false })
addWikiSyntax(markdown)

/** Was die Regeln beim Darstellen brauchen: die Texte der Oberfläche. */
type RenderEnv = {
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

/** Die Sprache eines Code-Blocks: das erste Wort hinter dem Zaun. */
const fenceLanguage = (info: string): string | undefined => languageOfAlias(info.trim().split(/\s+/)[0] ?? '')

interface MarkdownOptions {
  /** Ein Kopf aus YAML am Anfang zeigt die Eigenschaften der Datei. */
  frontmatter?: boolean
  deferDiagrams?: boolean
  /** Für Text, den die Darstellung selbst einfügt. Ohne Angabe Deutsch. */
  language?: Language
}

/** Der erste reguläre Auftrag lädt die Erweiterungen. Gleichzeitige Aufträge teilen einen Parser. */
function lazyDocumentParser() {
  let loaded: Promise<InstanceType<typeof MarkdownIt>> | undefined
  return () => (loaded ??= import('./markdown-extensions').then((module) => module.documentParser(markdown)))
}

const loadParser = lazyDocumentParser()

/** Linkdefinitionen (`[name]: ziel`) einer Nachricht, wie markdown-it sie in `env.references` sammelt. */
export type LinkReferences = Readonly<NonNullable<Env['references']>>

/**
 * Die Agent-Inbox bleibt ohne Callouts, Diagramme und nachladende Syntaxhervorhebung. `references` sind
 * Linkdefinitionen aus anderen Teilen derselben Nachricht (native-agent-sessions/55); eigene gehen vor.
 */
export function renderMessageMarkdown(source: string, language: Language, references?: LinkReferences): string {
  const env: RenderEnv & Env = { texts: messagesFor(language).files.markdown }
  // Eine Kopie: markdown-it trägt die Definitionen des Blocks in `env.references` nach.
  if (references) env.references = { ...references }
  return markdown.render(source, env)
}

/** Die Linkdefinitionen einer Nachricht, ohne sie darzustellen. */
export function messageReferences(source: string): LinkReferences {
  const env: Env = {}
  markdown.parse(source, env)
  return env.references ?? {}
}

/** Nur Überschriften auf erster Dokumentebene zählen, nie Zitate oder Codeblöcke. */
export function handoffSections(source: string) {
  const lines = source.split(/\r?\n/)
  const tokens = markdown.parse(source, {})
  const sections: { title: string; body: string }[] = []
  let title = ''
  let start = 0
  function finish(end: number) {
    const body = lines.slice(start, end).join('\n')
    if (title || body.trim()) sections.push({ title, body })
  }
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open' || token.tag !== 'h2' || token.level !== 0 || !token.map) continue
    finish(token.map[0])
    title = tokens[index + 1]?.content ?? ''
    start = token.map[1]
  }
  finish(lines.length)
  return sections
}

/** Ein Block oberster Ebene einer Nachricht: Art ohne `_open`, Zeilen `[start, end)` und Zeichen (Zaun, Überschrift). */
export interface MessageBlock {
  type: string
  start: number
  end: number
  markup: string
}

/** Die Blöcke oberster Ebene, so wie `renderMessageMarkdown` sie sieht (native-agent-sessions/55). */
export function messageBlocks(source: string): MessageBlock[] {
  return markdown.parse(source, {}).flatMap((token) => {
    if (token.level !== 0 || token.nesting === -1 || !token.map) return []
    return [{ type: token.type.replace(/_open$/, ''), start: token.map[0], end: token.map[1], markup: token.markup }]
  })
}

export function renderMarkdownFile(source: string, language: Language, deferDiagrams = false) {
  return renderDocument(source, { frontmatter: true, language, deferDiagrams }, true)
}

export async function renderMarkdown(source: string, options: MarkdownOptions = {}): Promise<string> {
  return (await renderDocument(source, options, false)).html
}

async function renderDocument(source: string, options: MarkdownOptions, withBlocks: boolean) {
  const texts = messagesFor(options.language ?? 'de').files.markdown
  const head = options.frontmatter ? splitFrontmatter(source) : undefined
  const body = head?.body ?? source
  const parser = await loadParser()
  const tokens = parser.parse(body, { texts } satisfies RenderEnv)
  const blocks = withBlocks ? markBlocks(tokens, source, body, parser.utils.unescapeAll) : []
  if (withBlocks) {
    if (!source.trim()) {
      return {
        html: `<p class="empty-document">${texts.emptyDocument} <span class="empty-hint">${texts.emptyHint}</span></p>`,
        blocks
      }
    }
    const header = documentHeader(tokens, head, { escape: markdown.utils.escapeHtml, isWebAddress, texts })
    const title = header.titleTokens.length ? await renderBody(header.titleTokens, texts) : ''
    return { html: title + header.html + (await renderBody(tokens, texts, options.deferDiagrams)), blocks }
  }
  const html = await renderBody(tokens, texts)
  if (!head) return { html, blocks }
  // Was die App nicht versteht, zeigt sie als YAML, statt es zu verlieren.
  const properties = head.properties
    ? head.properties.length
      ? renderProperties(head.properties, { escape: markdown.utils.escapeHtml, isWebAddress, texts })
      : ''
    : await renderBody(markdown.parse(yamlFence(head.yaml), { texts }), texts)
  return { html: properties + html, blocks }
}

/** Ein Code-Block, dessen Zaun länger ist als jede Folge von Backticks im Text. */
function yamlFence(yaml: string): string {
  const longest = Math.max(0, ...(yaml.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}yaml\n${yaml}\n${fence}\n`
}

async function renderBody(tokens: Token[], texts: RenderEnv['texts'], deferDiagrams = false): Promise<string> {
  const env: RenderEnv = { texts, math: await typesetter(tokens) }
  // Die Sprachen laden nach, darstellen muss markdown-it in einem Zug. Ohne
  // bekannte Sprache bleibt der Code ohne Farben, ist aber in Zeilen geteilt.
  const highlighters = new Map<string, Awaited<ReturnType<typeof highlighterFor>>>()
  for (const token of tokens) {
    if (token.type !== 'fence' && token.type !== 'code_block') continue
    if (!deferDiagrams && isDiagram(token.info)) {
      const diagram = await renderDiagram(token.content, token.meta?.['blockId'] !== undefined)
      token.meta = { ...token.meta, diagram }
      if ('svg' in diagram) continue
    }
    const language = fenceLanguage(token.info) ?? ''
    if (!highlighters.has(language)) {
      highlighters.set(language, await highlighterFor(language || undefined))
    }
  }
  const parser = await loadParser()
  return parser.renderer.render(
    tokens,
    {
      ...parser.options,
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
