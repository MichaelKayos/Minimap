import type { NativeBlock } from '../../../shared/sessions/native-blocks'
import type { NativeRow } from './native-timeline'

/** Ein Zaun, der länger ist als jede Folge desselben Zeichens im Inhalt. */
function fenced(content: string, info: string) {
  const longest = Math.max(0, ...(content.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}${info}\n${content}${content.endsWith('\n') ? '' : '\n'}${fence}\n`
}

/**
 * Der Markdown-Quelltext, den die geprüfte Dokumentdarstellung zeichnet (Code mit Farben, Formel mit KaTeX,
 * Diagramm mit Pele). Ohne Ergebnis bleibt der Quelltext stehen; ein Rückfall wird nie dargestellt.
 */
function blockSource(block: NativeBlock): string | undefined {
  switch (block.type) {
    case 'markdown':
      return block.text
    case 'code':
      return fenced(block.code, block.language ?? '')
    case 'math':
      return `$$\n${block.tex}\n$$\n`
    case 'diagram':
      return fenced(block.source, block.syntax)
    case 'interaction':
    case 'data':
    case 'media':
    case 'unsupported':
      return undefined
  }
}

/** Was ohne Darstellung lesbar bleibt: der Quelltext oder beim Rückfall die Textalternative. */
export function blockText(block: NativeBlock): string {
  switch (block.type) {
    case 'markdown':
      return block.text
    case 'code':
      return block.code
    case 'math':
      return block.tex
    case 'diagram':
      return block.source
    case 'interaction':
    case 'data':
    case 'media':
    case 'unsupported':
      return block.alt
  }
}

export const blockKey = (block: NativeBlock) => `${block.blockId}:${block.version}`

/** Nur fertige Blöcke gehen zur Darstellung; ein laufender bleibt Klartext, wie eine laufende Antwort. */
export function blockSources(rows: readonly NativeRow[]): [string, string][] {
  const result: [string, string][] = []
  for (const row of rows) {
    if (row.kind !== 'block' || row.block.status === 'streaming') continue
    const source = blockSource(row.block)
    if (source !== undefined) result.push([blockKey(row.block), source])
  }
  return result
}

/**
 * Weblinks und Bildquellen aus Agentenausgaben bleiben im Chat inaktiv, auch in Diagrammen. Verweise
 * innerhalb des Dokuments (`#…`, etwa Marker eines Diagramms) bleiben stehen.
 */
export function inertHtml(html: string) {
  return html
    .replace(/ (?:xlink:)?href="(?!#)/g, ' data-href="')
    .replaceAll(' data-image-source="', ' data-inert-image="')
}
