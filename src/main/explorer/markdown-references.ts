import MarkdownIt, { type Token } from 'markdown-it'
import type { EntryPath } from '../../shared/brands'

interface Reference {
  kind: 'link' | 'wiki'
  context: string
  target: string
  line: number
}

interface Heading {
  text: string
  level: number
  line: number
}

/** Nur Verweise erfassen. Mehrdeutige Namen und Fragmente löst erst die Navigation auf. */
export function referencesOf(parser: ReturnType<typeof createParser>, path: EntryPath, text: string) {
  const tokens = parser.parse(text, {})
  const headings: Heading[] = []
  const links: Reference[] = []
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'inline' || !token.children) continue
    const line = (token.map?.[0] ?? 0) + 1
    const previous = tokens[index - 1]
    if (previous?.type === 'heading_open') {
      const title = token.children.map((child) => child.content).join('')
      headings.push({ text: title, line, level: Number(previous.tag.slice(1)) })
    }
    collectLinks(token.children, line, links, token.content.slice(0, 160).replace(/\s+/g, ' '))
  }
  return { path, headings, links }
}

function collectLinks(children: Token[], line: number, links: Reference[], context: string) {
  let current = line
  for (const child of children) {
    if (child.type === 'softbreak' || child.type === 'hardbreak') current++
    if (child.type === 'link_open') {
      links.push({ context, kind: 'link', target: String(child.attrGet('href') ?? ''), line: current })
    }
    if (child.type === 'text') {
      for (const match of child.content.matchAll(/\[\[([^[\]|\n]+)(?:\|[^[\]\n]*)?\]\]/g)) {
        links.push({ context, kind: 'wiki', target: match[1]!.trim(), line: current })
      }
    }
  }
}

export function createParser() {
  return new MarkdownIt()
}
