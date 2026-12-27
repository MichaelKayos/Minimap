import type { Token } from 'markdown-it'
import { lineCount } from './line-count'

export interface MarkdownBlock {
  /** Verbindet den Block mit data-source-block innerhalb derselben Darstellung. */
  id: number
  kind: 'heading' | 'paragraph' | 'code' | 'cell'
  replacements?: { start: number; end: number; text: string }[]
  /** Zeilen der Datei ab eins, beide einschließlich. */
  startLine: number
  endLine: number
  /** UTF-16-Positionen für source.slice(start, end), ohne abschließenden Zeilenumbruch. */
  start: number
  end: number
}

function blockKind(type: string): MarkdownBlock['kind'] | undefined {
  switch (type) {
    case 'heading_open':
      return 'heading'
    case 'paragraph_open':
      return 'paragraph'
    case 'code_block':
    case 'fence':
      return 'code'
    default:
      return undefined
  }
}

/** markdown-it liefert nur für die Tabellenzeile Zeilennummern. Der Bezug
 * gehört an die Zelle, damit die Sortierung ihn zusammen mit ihr verschiebt. */
function markCells(tokens: Token[], index: number, row: string, start: number, line: number, blocks: MarkdownBlock[]) {
  const separators = Array.from(row.matchAll(/(?<!\\)\|/g), (match) => match.index)
  const first = separators[0]
  let from = first !== undefined && /^[>\s]*$/.test(row.slice(0, first)) ? separators.shift()! + 1 : 0
  separators.push(row.length)
  let column = 0
  for (let i = index + 1; i < tokens.length; i++) {
    const cell = tokens[i]!
    if (cell.type === 'tr_close') break
    if (cell.type !== 'th_open' && cell.type !== 'td_open') continue
    const to = separators[column++]
    if (to === undefined) break
    const id = blocks.length
    cell.attrSet('data-source-block', String(id))
    blocks.push({ id, kind: 'cell', startLine: line, endLine: line, start: start + from, end: start + to })
    from = to + 1
  }
}

/** Nur Abweichungen übertragen. Welche Entität gültig ist, entscheidet derselbe Parser wie beim Rendern. */
function replacements(block: MarkdownBlock, raw: string, decode: (text: string) => string) {
  const pattern =
    block.kind === 'code' ? /\r\n?/g : /\r\n?|\\[^\s\w]|\\_|&(?:#(?:x[\da-f]{1,6}|\d{1,7})|[a-z][a-z\d]{1,31});/gi
  for (const match of raw.matchAll(pattern)) {
    const text = match[0].startsWith('\r') ? '\n' : decode(match[0])
    if (text === match[0]) continue
    block.replacements ??= []
    block.replacements.push({ start: match.index, end: match.index + match[0].length, text })
  }
}

function markToken(tokens: Token[], index: number, id: number) {
  const token = tokens[index]!
  if (token.type === 'fence') {
    token.meta = { ...token.meta, blockId: id }
    return
  }
  // Enge Listen haben kein <p>. Der Listeneintrag trägt dann den Bezug.
  const element = token.hidden ? tokens[index - 1]! : token
  element.attrSet('data-source-block', String(id))
}

/** Markdown-it zählt ab dem Rumpf und vereinheitlicht die Zeilenenden vor dem Parsen. */
export function markBlocks(
  tokens: Token[],
  source: string,
  body: string,
  decode: (text: string) => string
): MarkdownBlock[] {
  const offset = source.length - body.length
  const linesBefore = lineCount(source.slice(0, offset))
  const starts = [offset]
  const ends = []
  for (const match of body.matchAll(/\r\n?|\n/g)) {
    ends.push(offset + match.index)
    starts.push(offset + match.index + match[0].length)
  }
  ends.push(source.length)

  const blocks: MarkdownBlock[] = []
  for (const [index, token] of tokens.entries()) {
    if (token.type === 'table_open' || token.type === 'table_close') token.meta = { ...token.meta, documentTable: true }
    if (token.type === 'tr_open' && token.map) {
      const first = token.map[0]
      const start = starts[first]!
      markCells(tokens, index, source.slice(start, ends[first]), start, linesBefore + first + 1, blocks)
      continue
    }
    const kind = blockKind(token.type)
    if (!kind || !token.map) continue
    const [first, after] = token.map
    const id = blocks.length
    blocks.push({
      id,
      kind,
      startLine: linesBefore + first + 1,
      endLine: linesBefore + after,
      start: starts[first]!,
      end: ends[after - 1]!
    })
    markToken(tokens, index, id)
  }
  for (const block of blocks) replacements(block, source.slice(block.start, block.end), decode)
  return blocks
}
