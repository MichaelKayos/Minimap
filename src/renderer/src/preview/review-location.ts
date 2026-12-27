import { toLf } from '../../../shared/text-shape'
import { reviewVersion, headingPaths, type ReviewAnchor, type ReviewTarget } from './review-anchor'

export type ReviewLocation =
  | { kind: 'exact' | 'moved'; target: ReviewTarget }
  | { kind: 'ambiguous' | 'similar'; candidates: ReviewTarget[] }
  | { kind: 'removed' | 'document' }

const MAX_CHOICES = 24

/** Die Fassung wird mit LF gesucht. Die Treffer zeigen auf UTF-16-Stellen der Eingabe. */
function coordinates(source: string) {
  const starts = [0]
  const raw = [0]
  let extra = 0
  for (const match of source.matchAll(/\r\n?|\n/g)) {
    extra += match[0].length - 1
    const next = match.index + match[0].length
    starts.push(next - extra)
    raw.push(next)
  }
  function lineAt(index: number) {
    let low = 0
    let high = starts.length
    while (low + 1 < high) {
      const mid = Math.floor((high + low) / 2)
      if (starts[mid]! <= index) low = mid
      else high = mid
    }
    return low
  }
  function offset(index: number) {
    const line = lineAt(index)
    return raw[line]! + index - starts[line]!
  }
  function target(start: number, end: number): ReviewTarget {
    const first = offset(start)
    const last = offset(end)
    return {
      start: first,
      end: last,
      quote: source.slice(first, last),
      startLine: lineAt(start) + 1,
      endLine: lineAt(end - 1) + 1
    }
  }
  return { target, starts }
}

function occurrences(text: string, quote: string) {
  const found: number[] = []
  if (!quote) return found
  for (let i = text.indexOf(quote); i >= 0 && found.length < MAX_CHOICES; i = text.indexOf(quote, i + 1)) found.push(i)
  return found
}

/** Zwei noch vorhandene, unmittelbare Nachbarn begrenzen einen möglichen Ersatz. */
function between(text: string, anchor: ReviewAnchor) {
  const left = toLf(anchor.before).slice(-80)
  const right = toLf(anchor.after).slice(0, 80)
  if (!left || !right) return []
  return occurrences(text, left).flatMap((at) => {
    const start = at + left.length
    const end = text.indexOf(right, start)
    if (end <= start || end - start > 32000 || !text.slice(start, end).trim()) return []
    return [{ start, end }]
  })
}

const terms = (value: string) => new Set(value.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])

/** Ohne beide Nachbarn nur Vorschläge mit deutlicher Wortüberlappung. */
function similar(text: string, starts: number[], anchor: ReviewAnchor) {
  const wanted = terms(anchor.quote)
  const span = anchor.endLine - anchor.startLine + 1
  const candidates: { start: number; end: number }[] = []
  if (wanted.size < 2 || span > 32) return candidates
  for (let i = 0; i + span <= starts.length && candidates.length < MAX_CHOICES; i++) {
    const start = starts[i]!
    const end = (starts[i + span] ?? text.length + 1) - 1
    if (end - start > 32000) continue
    const words = terms(text.slice(start, end))
    let common = 0
    for (const word of words) if (wanted.has(word)) common++
    if (common >= 2 && (2 * common) / (wanted.size + words.size) >= 0.65) candidates.push({ start, end })
  }
  return candidates
}

/** Ein Index je Dokumentfassung. Kontext sortiert die Vorschläge und entscheidet nie selbst bei Duplikaten. */
export async function reviewLocations(source: string) {
  const text = toLf(source)
  const { target, starts } = coordinates(source)
  const [version, path] = await Promise.all([reviewVersion(text), headingPaths(text)])
  function find(anchor: ReviewAnchor | undefined): ReviewLocation {
    if (!anchor) return { kind: 'document' }
    const quote = toLf(anchor.quote)
    const { offset } = anchor
    if (anchor.version === version && offset !== undefined && text.startsWith(quote, offset))
      return { kind: 'exact', target: target(offset, offset + quote.length) }
    const hits = occurrences(text, quote)
    if (hits.length === 1) {
      const match = target(hits[0]!, hits[0]! + quote.length)
      return { kind: match.startLine === anchor.startLine ? 'exact' : 'moved', target: match }
    }
    const exact = hits.map((start) => ({ start, end: start + quote.length }))
    const spans = exact.length ? exact : between(text, anchor)
    const choices = spans.length ? spans : similar(text, starts, anchor)
    if (!choices.length) return { kind: 'removed' }
    const candidates = choices.map(({ start, end }) => target(start, end))
    candidates.sort((a, b) => score(b, anchor, path) - score(a, anchor, path))
    return { kind: exact.length ? 'ambiguous' : 'similar', candidates }
  }
  return { find, version, headingsAt: path }
}

function score(item: ReviewTarget, anchor: ReviewAnchor, path: (line: number) => string[]) {
  const section = path(item.startLine)
  const matches = section.filter((name, index) => name === anchor.headings[index]).length
  return matches + 1 / (1 + Math.abs(item.startLine - anchor.startLine))
}
