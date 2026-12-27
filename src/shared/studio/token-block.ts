/**
 * Der Token-Block eines verknüpften Prototyps (design-systems/08, D16, D23,
 * D28): genau ein `<style data-design-system="ds-…">` mit den `--ds-*`-
 * Variablen seines Designsystems, derselbe Text wie dessen `tokens.css`
 * (`tokensCss`). Minimap ersetzt nur den Inhalt dieses Blocks, deterministisch
 * und ohne KI; alles außerhalb bleibt Byte für Byte, wie es war. Nennt der
 * Block ein anderes Designsystem (die Verknüpfung wechselte), wird er zum
 * neuen. Fehlt er (eben verknüpft), kommt er vor `</head>`; ohne `head` gleich
 * hinter `<html …>`, ohne beides hinter `<!DOCTYPE …>` oder an den Anfang.
 * Zwei Blöcke oder einer ohne `</style>`: ein Grund, kein neuer Text.
 * Kommentare und Skripte versteht die Suche nicht; sie läuft linear.
 */
import type { Refused } from '../file-problem'
import { TOKENS_HEADER, tokenBlockHeader } from './design-tokens'

/** Das Attribut, das den Block markiert. */
const TOKEN_BLOCK_ATTRIBUTE = 'data-design-system'

/**
 * Warum Minimap den Block nicht schreibt:
 * - `several-blocks`: Die Datei hat mehr als einen markierten Block.
 * - `unclosed-block`: Dem markierten Block fehlt sein `</style>`.
 */
type TokenBlockReason = 'several-blocks' | 'unclosed-block'

/** Der neue Text der Datei; `changed: false`, wenn der Block schon so dasteht. */
type TokenBlockPlacement = { text: string; changed: boolean } | Refused<TokenBlockReason>

const STYLE_START = /<style(?=[\s>/])/giu
const STYLE_CLOSE = /<\/style\s*>/giu
const HEAD_CLOSE = /<\/head\s*>/iu
const HTML_START = /<html(?=[\s>/])/iu
const DOCTYPE = /^\uFEFF?\s*<!doctype[^>]*>/iu
const ATTRIBUTE = /\s+([^\s=/>"']+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/u

interface Span {
  start: number
  end: number
}

interface FoundBlock {
  /** Das Attribut samt Wert, bezogen auf die Datei. */
  mark: Span
  /** Der Text zwischen den Tags. */
  inner: Span
}

/** Wo im öffnenden Tag `tag` (ab `at` in der Datei) das Attribut steht. */
function markIn(tag: string, at: number): Span | undefined {
  const attributes = new RegExp(ATTRIBUTE.source, 'gu')
  attributes.lastIndex = '<style'.length
  for (let found = attributes.exec(tag); found; found = attributes.exec(tag)) {
    if (found[1]!.toLowerCase() === TOKEN_BLOCK_ATTRIBUTE)
      return { start: at + found.index, end: at + attributes.lastIndex }
  }
  return undefined
}

/**
 * Das Ende des Tags, das bei `from` beginnt: hinter seinem `>`; Werte in
 * Anführungszeichen dürfen `>` enthalten. `-1`: Es endet nie. Ein Durchlauf,
 * ohne Rücksprung.
 */
function tagEnd(html: string, from: number): number {
  let quote = ''
  for (let at = from; at < html.length; at += 1) {
    const char = html[at]
    if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === '>') return at + 1
  }
  return -1
}

/** Die markierten Blöcke der Datei, oder warum sie sich nicht ersetzen lassen. */
function findBlocks(html: string): FoundBlock[] | Refused<TokenBlockReason> {
  const blocks: FoundBlock[] = []
  const starts = new RegExp(STYLE_START.source, 'giu')
  for (let open = starts.exec(html); open; open = starts.exec(html)) {
    const openEnd = tagEnd(html, open.index)
    // Ohne `>` endet auch kein späteres Tag: nicht weitersuchen.
    if (openEnd < 0) return markIn(html.slice(open.index), open.index) ? { reason: 'unclosed-block' } : blocks
    const mark = markIn(html.slice(open.index, openEnd), open.index)
    if (!mark) continue
    const close = new RegExp(STYLE_CLOSE.source, 'giu')
    close.lastIndex = openEnd
    const end = close.exec(html)
    if (!end) return { reason: 'unclosed-block' }
    blocks.push({ mark, inner: { start: openEnd, end: end.index } })
    if (blocks.length > 1) return { reason: 'several-blocks' }
    starts.lastIndex = end.index + end[0].length
  }
  return blocks
}

/** Das Zeilenende der Datei: das ihres ersten Zeilenumbruchs, ohne einen LF. */
function lineEnding(html: string): string {
  const first = html.indexOf('\n')
  return first > 0 && html[first - 1] === '\r' ? '\r\n' : '\n'
}

/**
 * Der Inhalt des Blocks: der Text der `tokens.css` in eigenen Zeilen, mit dem
 * Zeilenende der Datei. Ihre Kopfzeile („diese Datei“) wird durch die des
 * Blocks ersetzt.
 */
export function tokenBlockInner(css: string, designSystem: string, eol = '\n'): string {
  const own = css.startsWith(`${TOKENS_HEADER}\n`)
    ? tokenBlockHeader(designSystem) + css.slice(TOKENS_HEADER.length)
    : css
  const body = own.endsWith('\n') ? own : `${own}\n`
  return `\n${body}`.replace(/\r?\n/gu, eol)
}

/** Der ganze Block für `designSystem`. */
export function tokenBlock(designSystem: string, css: string, eol = '\n'): string {
  return `<style ${TOKEN_BLOCK_ATTRIBUTE}="${designSystem}">${tokenBlockInner(css, designSystem, eol)}</style>`
}

/** Fügt einen neuen Block ein: vor `</head>`, sonst hinter `<html …>`, sonst hinter `<!DOCTYPE …>` oder vorn. */
function insertBlock(html: string, block: string, eol: string): string {
  const head = HEAD_CLOSE.exec(html)
  if (head) return `${html.slice(0, head.index)}${block}${eol}${html.slice(head.index)}`
  const tag = HTML_START.exec(html)
  const htmlEnd = tag ? tagEnd(html, tag.index) : -1
  const doctype = DOCTYPE.exec(html)
  const at = htmlEnd >= 0 ? htmlEnd : doctype ? doctype.index + doctype[0].length : -1
  if (at >= 0) return `${html.slice(0, at)}${eol}${block}${html.slice(at)}`
  const bom = html.startsWith('\uFEFF') ? 1 : 0
  return `${html.slice(0, bom)}${block}${eol}${html.slice(bom)}`
}

/**
 * Setzt den Token-Block von `designSystem` mit dem Text seiner `tokens.css`
 * in die Datei. Nur der Inhalt des Blocks und, wenn es nicht passt, der Wert
 * seines Attributs ändern sich.
 */
export function placeTokenBlock(html: string, designSystem: string, css: string): TokenBlockPlacement {
  const found = findBlocks(html)
  if ('reason' in found) return found
  const eol = lineEnding(html)
  const inner = tokenBlockInner(css, designSystem, eol)
  const block = found[0]
  if (!block) return { text: insertBlock(html, tokenBlock(designSystem, css, eol), eol), changed: true }
  const mark = ` ${TOKEN_BLOCK_ATTRIBUTE}="${designSystem}"`
  const markNow = html.slice(block.mark.start, block.mark.end)
  const markOk = markNow.replace(/^\s+/u, ' ') === mark
  const innerOk = html.slice(block.inner.start, block.inner.end) === inner
  if (markOk && innerOk) return { text: html, changed: false }
  const keptMark = markOk ? markNow : `${markNow.match(/^\s+/u)![0]}${mark.slice(1)}`
  const text =
    html.slice(0, block.mark.start) +
    keptMark +
    html.slice(block.mark.end, block.inner.start) +
    inner +
    html.slice(block.inner.end)
  return { text, changed: true }
}

/**
 * Die Datei ohne ihren Token-Block und das eine Zeilenende, das Minimap beim
 * Einfügen mitschrieb (dahinter, sonst davor). Zwei Fassungen, die sich nur
 * in dem unterscheiden, was Minimap am Block schreibt, ergeben denselben
 * Text (Prüfsumme gespeicherter Ideen-Stände, design-systems/11). Lässt sich
 * kein einzelner Block finden, bleibt der Text, wie er ist.
 */
export function withoutTokenBlock(html: string): string {
  const found = findBlocks(html)
  if ('reason' in found || !found[0]) return html
  const { mark, inner } = found[0]
  const start = html.lastIndexOf('<', mark.start)
  const close = new RegExp(STYLE_CLOSE.source, 'iuy')
  close.lastIndex = inner.end
  const end = inner.end + close.exec(html)![0].length
  const eol = lineEnding(html)
  if (html.startsWith(eol, end)) return html.slice(0, start) + html.slice(end + eol.length)
  if (html.slice(0, start).endsWith(eol)) return html.slice(0, start - eol.length) + html.slice(end)
  return html.slice(0, start) + html.slice(end)
}
