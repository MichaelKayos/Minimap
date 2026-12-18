import type { ReviewNote } from '../../../shared/review-notes'
import { splitHead } from '../../../shared/frontmatter'
import { toLf } from '../../../shared/text-shape'

export type ReviewAnchor = NonNullable<ReviewNote['anchor']>
export interface ReviewTarget {
  start: number
  end: number
  startLine: number
  endLine: number
  quote: string
}

export async function reviewVersion(source: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source))
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}

/** Derselbe Parser wie in der Vorschau. Die Quellzeilen zählen den YAML-Kopf mit. */
export async function headingPaths(source: string) {
  const { default: MarkdownIt } = await import('markdown-it')
  const body = splitHead(source)?.body ?? source
  const offset = source.slice(0, source.length - body.length).split('\n').length - 1
  const tokens = new MarkdownIt({ html: false }).parse(body, {})
  const paths: { line: number; headings: string[] }[] = []
  const headings: string[] = []
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open' || !token.map) continue
    const level = Number(token.tag.slice(1))
    headings.length = level - 1
    headings.push((tokens[index + 1]?.content ?? '').slice(0, 1000))
    paths.push({ line: offset + token.map[0] + 1, headings: headings.filter(Boolean) })
  }
  return (line: number) => paths.findLast((entry) => entry.line <= line)?.headings ?? []
}

/** Die Auswahl liegt im unveränderten Quelltext. Für Speicherung und Vergleich gilt LF,
 * damit dieselbe Stelle unter Windows und macOS dieselbe Kennung erhält. */
export async function createReviewAnchor(source: string, selection: ReviewTarget): Promise<ReviewAnchor> {
  const normalized = toLf(source)
  const offset = toLf(source.slice(0, selection.start)).length
  const quote = toLf(source.slice(selection.start, selection.end))
  const startLine = normalized.slice(0, offset).split('\n').length
  const endLine = startLine + quote.replace(/\n$/, '').split('\n').length - 1
  const [version, path] = await Promise.all([reviewVersion(normalized), headingPaths(normalized)])
  return {
    offset,
    version,
    quote,
    startLine,
    endLine,
    headings: path(startLine),
    before: normalized.slice(Math.max(0, offset - 320), offset),
    after: normalized.slice(offset + quote.length, offset + quote.length + 320)
  }
}
