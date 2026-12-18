import type { MarkdownBlock } from './markdown-blocks'
import type { OutlineEntry } from './document-outline'
import { headingAnchors } from './document-link'

export interface Section {
  heading: OutlineEntry
  anchor: string
  line: number
  start: number
  end: number
  descendants: number
}

/** Die nächste gleich- oder höherrangige Überschrift beendet den Abschnitt mitsamt seinen Kindern. */
export function sectionsOf(entries: OutlineEntry[], blocks: MarkdownBlock[], length: number): Section[] {
  const article = entries[0]?.element.closest('article')
  if (!article) return []
  const anchors = headingAnchors(article)
  const sections: Section[] = []
  const stack: number[] = []
  for (const heading of entries) {
    const block = blocks[Number(heading.id)]
    if (!block || block.kind !== 'heading') return []
    while (stack.length && sections[stack.at(-1)!]!.heading.level >= heading.level) {
      const index = stack.pop()!
      sections[index]!.end = block.start
      sections[index]!.descendants = sections.length - index - 1
    }
    stack.push(sections.length)
    sections.push({
      heading,
      anchor: anchors.get(heading.element) || '#' + heading.id,
      line: block.startLine,
      start: block.start,
      end: length,
      descendants: 0
    })
  }
  for (const index of stack) sections[index]!.descendants = sections.length - index - 1
  return sections
}

/** Auch in Zitaten endet die Faltung spätestens am Ende des umgebenden Blocks. */
export function applyFolds(sections: Section[], folded: ReadonlySet<string>): void {
  const headings = new Map(sections.map((section) => [section.heading.element, section]))
  const containers = new Set(sections.map((section) => section.heading.element.parentElement!))
  for (const parent of containers) foldChildren(parent, headings, folded)
}

function foldChildren(parent: HTMLElement, headings: Map<HTMLElement, Section>, folded: ReadonlySet<string>): void {
  let hiddenBelow: number | undefined
  for (const element of parent.children) {
    const section = element instanceof HTMLElement ? headings.get(element) : undefined
    if (section && hiddenBelow !== undefined && section.heading.level <= hiddenBelow) hiddenBelow = undefined
    if (hiddenBelow !== undefined || element.hasAttribute('data-section-hidden')) {
      element.toggleAttribute('data-section-hidden', hiddenBelow !== undefined)
      element.toggleAttribute('hidden', hiddenBelow !== undefined)
    }
    if (hiddenBelow === undefined && section && folded.has(section.anchor)) hiddenBelow = section.heading.level
  }
}

/** Gemeinsames Ziel für Gliederung, Verweise und Suchtreffer, auch innerhalb eines Absatzes. */
export function containingSections(sections: Section[], target: Element): Section[] {
  const section = sections.findLast(
    ({ heading }) =>
      heading.element.contains(target) ||
      !!(heading.element.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)
  )
  return section ? [...section.heading.parents.map((i) => sections[i]!), section] : []
}
