/**
 * Stellt Markdown dar. Der Inhalt ist nicht vertrauenswürdig: HTML darin
 * erscheint als Text, Bilder bleiben inaktive Platzhalter, und nur Adressen aus dem Netz
 * bleiben Ziel eines Links. Mermaid-Blöcke werden zu Diagrammen.
 */
import type MarkdownIt from 'markdown-it'
import type { Token } from 'markdown-it'
import { files as de } from '../../../shared/i18n/de/files'
import { files as en } from '../../../shared/i18n/en/files'
import type { Language } from '../../../shared/i18n/language'
import { isDiagram, renderDiagram } from './diagram'
import { documentHeader } from './document-header'
import { renderProperties, splitFrontmatter } from './frontmatter'
import { highlighterFor } from './highlight'
import { languageOfAlias } from './language'
import { lineDigits } from './line-count'
import { typesetter } from './markdown-math'
import { isWebAddress, markdown, type RenderEnv } from './markdown-base'
import { markBlocks } from './markdown-blocks'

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

/** Nur diese Texte statt des ganzen Katalogs: Der Arbeits-Thread lädt sonst alles mit (performance/09). */
const markdownTexts: Record<Language, RenderEnv['texts']> = { de: de.markdown, en: en.markdown }

export function renderMarkdownFile(source: string, language: Language, deferDiagrams = false) {
  return renderDocument(source, { frontmatter: true, language, deferDiagrams }, true)
}

export async function renderMarkdown(source: string, options: MarkdownOptions = {}): Promise<string> {
  return (await renderDocument(source, options, false)).html
}

async function renderDocument(source: string, options: MarkdownOptions, withBlocks: boolean) {
  const texts = markdownTexts[options.language ?? 'de']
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
