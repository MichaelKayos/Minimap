/**
 * Ein mehrzeiliges Feld aus Azure DevOps als einfaches Markdown (azure-devops/03): Absätze, Überschriften, Listen, Links
 * mit `http(s)`, Code, fett und kursiv; alles andere als Text, Bilder als Links. Markdown geht denselben Weg: `markdown-it`
 * macht ohne rohes HTML erst HTML daraus.
 */
import MarkdownIt from 'markdown-it'
import type { WorkItemText } from '../ports/azure-devops'
import { attribute, htmlTokens, type HtmlToken } from './html-tokens'
import { fenceFor, inlineMarkdown, type InlineRun, type RunLink } from './inline-markdown'
import { cleaned, safeLineStart, webAddress } from './outside-text'

/** Überschriften eines Felds stehen unter der seines Abschnitts (`##`). */
const HEADING_OFFSET = 2
const LIST_DEPTH = 10

const BLOCKS =
  /^(?:p|div|section|article|header|footer|main|aside|nav|figure|figcaption|address|blockquote|table|thead|tbody|tfoot|tr|caption|dl|dt|dd|hr|form|fieldset|details|summary|h[1-6])$/
const FORMATS: Readonly<Record<string, 'bold' | 'italic' | 'code'>> = {
  b: 'bold',
  strong: 'bold',
  i: 'italic',
  em: 'italic',
  code: 'code',
  tt: 'code',
  kbd: 'code',
  samp: 'code'
}

interface ListLevel {
  ordered: boolean
  count: number
  /** Das Zeichen des Punkts, solange er noch keinen Text hat. */
  marker?: string | undefined
  /** So breit wie das Zeichen des letzten Punkts. */
  indent: string
}

/** Setzt Blöcke untereinander, in Listen eingerückt und ohne Leerzeile zwischen den Punkten. */
function createBlocks() {
  const levels: ListLevel[] = []
  let deeper = 0
  let text = ''
  let lastInList = false

  function firstPrefix(): string {
    return levels
      .map((level) => {
        const { marker } = level
        if (!marker) return level.indent
        level.marker = undefined
        level.indent = ' '.repeat(marker.length)
        return marker
      })
      .join('')
  }

  return {
    add(lines: readonly string[]): void {
      const item = levels.some(({ marker }) => marker)
      const first = firstPrefix()
      const rest = levels.map(({ indent }) => indent).join('')
      if (text) text += item && lastInList ? '\n' : '\n\n'
      text += lines.map((line, index) => (line ? (index ? rest : first) + line : line)).join('\n')
      lastInList = levels.length > 0
    },
    openList(ordered: boolean): void {
      if (levels.length < LIST_DEPTH) levels.push({ ordered, count: 0, indent: '' })
      else deeper++
    },
    closeList(): void {
      if (deeper) deeper--
      else levels.pop()
    },
    item(open: boolean): void {
      const level = levels.at(-1)
      if (level) level.marker = open ? (level.ordered ? `${++level.count}. ` : '- ') : undefined
    },
    text: () => text
  }
}

function fenced(code: string): string[] {
  const fence = fenceFor(code, 3)
  return [fence, ...code.replace(/^\n/, '').trimEnd().split('\n'), fence]
}

function createWriter() {
  const blocks = createBlocks()
  const used = new Set<RunLink>()
  const depth = { bold: 0, italic: 0, code: 0 }
  let runs: InlineRun[] = []
  let heading = 0
  /** Der Text eines `pre`, solange es offen ist. */
  let code: string | undefined
  let link: RunLink | undefined

  function flush(): void {
    const paragraphs = inlineMarkdown(runs, used)
    runs = []
    for (const lines of paragraphs) {
      if (heading) blocks.add([`${'#'.repeat(Math.min(6, heading + HEADING_OFFSET))} ${lines.join(' ')}`])
      // Ein `\` am Ende der Zeile ist der Umbruch, ohne Leerzeichen am Zeilenende.
      else blocks.add(lines.map((line, index) => safeLineStart(line) + (index < lines.length - 1 ? '\\' : '')))
    }
  }
  function endCode(): void {
    if (code?.trim()) blocks.add(fenced(code))
    code = undefined
  }
  function write(text: string): void {
    const clean = cleaned(text)
    if (code !== undefined) code += clean
    else
      runs.push({
        text: clean,
        bold: depth.bold > 0,
        italic: depth.italic > 0,
        code: depth.code > 0,
        ...(link && { link })
      })
  }
  function lineBreak(): void {
    if (code !== undefined) code += '\n'
    else runs.push('break')
  }
  function image(source: string): void {
    const href = webAddress(attribute(source, 'src') ?? '')
    const text = attribute(source, 'alt')?.trim() || href
    if (!text) return
    const outer = link
    link = href ? { href } : outer
    write(text)
    link = outer
  }
  function block(name: string, open: boolean): void {
    // In einem `pre` trennt ein Block nur Zeilen.
    if (code !== undefined) return void (open && code && !code.endsWith('\n') && lineBreak())
    flush()
    const level = /^h([1-6])$/.exec(name)?.[1]
    heading = level && open ? Number(level) : 0
  }
  function list(name: string, open: boolean): void {
    endCode()
    flush()
    if (name === 'li') blocks.item(open)
    else if (open) blocks.openList(name === 'ol')
    else blocks.closeList()
  }

  /** Tags ohne eigenen Inhalt oder mit eigenem Zustand; `true`, wenn `name` eines davon war. */
  const special: Readonly<Record<string, (open: boolean, source: string) => void>> = {
    br: lineBreak,
    img: (_, source) => image(source),
    td: () => write(' '),
    th: () => write(' '),
    a: (open, source) => {
      const href = open ? webAddress(attribute(source, 'href') ?? '') : undefined
      link = href ? { href } : undefined
    },
    pre: (open) => {
      flush()
      endCode()
      if (open) code = ''
    }
  }

  function tag(name: string, open: boolean, source: string): void {
    const own = Object.hasOwn(special, name) ? special[name] : undefined
    const format = Object.hasOwn(FORMATS, name) ? FORMATS[name] : undefined
    if (own) own(open, source)
    else if (format) depth[format] = Math.max(0, depth[format] + (open ? 1 : -1))
    else if (/^(?:ul|ol|li)$/.test(name)) list(name, open)
    else if (BLOCKS.test(name)) block(name, open)
  }

  return {
    take(token: HtmlToken): void {
      if ('text' in token) write(token.text)
      else if ('open' in token) tag(token.open, true, token.source)
      else tag(token.close, false, '')
    },
    end(): string {
      flush()
      endCode()
      return blocks.text()
    }
  }
}

function fromHtml(html: string): string {
  const writer = createWriter()
  for (const token of htmlTokens(html)) writer.take(token)
  return writer.end()
}

/** Tags, an denen ein Feld ohne genanntes Format als HTML gilt. */
const TAGS =
  /<\/?(?:p|div|span|br|b|i|u|em|strong|a|img|ul|ol|li|h[1-6]|table|thead|tbody|tr|td|th|pre|code|blockquote|font|hr|script|style)\b/i

export function createFieldMarkdown() {
  const parser = new MarkdownIt('commonmark', { html: false })
  return ({ text, format }: WorkItemText): string => {
    const html = format ? format === 'html' : TAGS.test(text)
    return fromHtml(html ? text : parser.render(text))
  }
}
