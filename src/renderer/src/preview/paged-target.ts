import { splitHead } from '../../../shared/frontmatter'
import { headingIds, slug } from '../../../shared/markdown-address'
import type { LineTarget } from './line-target'

// Kein Zeilenarray und kein vollständiger Markdown-Baum für bis zu 20 MiB.
function lineRange(text: string, line: number, endLine: number) {
  let start = 0
  for (let n = 1; n < line; n++) {
    const next = text.indexOf('\n', start)
    if (next < 0) return undefined
    start = next + 1
  }
  let end = start
  for (let n = line; n <= endLine; n++) {
    const next = text.indexOf('\n', end)
    if (next < 0) return { start, end: text.length }
    end = next + 1
  }
  return { start, end: end - (text[end - 2] === '\r' ? 2 : 1) }
}

function headingText(value: string) {
  return value
    .slice(0, 8192)
    .trimEnd()
    .replace(/[ \t]+#+$/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*~\x60]/g, '')
}

function* plainLines(text: string) {
  const body = splitHead(text)?.body ?? text
  let fence = ''
  let start = text.length - body.length
  while (start < text.length) {
    const lf = text.indexOf('\n', start)
    const end = lf < 0 ? text.length : lf - Number(text[lf - 1] === '\r')
    const range = { start, end }
    const line = text.slice(start, end)
    start = lf < 0 ? text.length : lf + 1
    if (fence) {
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
      if (close?.[1]?.startsWith(fence)) fence = ''
      continue
    }
    fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1] ?? ''
    yield { line: fence ? '' : line, range }
  }
}

function headingRange(text: string, fragment: string) {
  const wanted = slug(fragment)
  if (!wanted) return undefined
  const next = headingIds()
  let previous: { start: number; end: number } | undefined
  for (const { line, range } of plainLines(text)) {
    const title = /^ {0,3}#{1,6}(?:[ \t]+(.*)|$)/.exec(line)
    if (title && next(headingText(title[1] ?? '')) === wanted) return range
    const underline = /^ {0,3}(?:=+|-+)[ \t]*$/.test(line)
    if (underline && previous && next(headingText(text.slice(previous.start, previous.end))) === wanted) return previous
    previous = title || underline || !line.trim() ? undefined : range
  }
  return undefined
}

export function pagedTarget(text: string, target: LineTarget) {
  return target.heading
    ? headingRange(text, target.heading)
    : lineRange(text, target.line, target.endLine ?? target.line)
}
