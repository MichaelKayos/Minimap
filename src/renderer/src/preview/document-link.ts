import { headingIds, slug } from '../../../shared/markdown-address'
export { documentLink, headingIds } from '../../../shared/markdown-address'
export type LinkMode = 'here' | 'beside' | 'background'
export function linkMode(event: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey'>): LinkMode {
  if (event.button === 1) return 'background'
  return event.ctrlKey || event.metaKey ? 'beside' : 'here'
}

/** Auch Leerzeichen, Klammern und ein # gehören beim Einfügen zum Dateinamen. */
export function markdownAddress(path: string) {
  return path
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')
    .replaceAll('(', '%28')
    .replaceAll(')', '%29')
}

export function headingAnchors(container: Element): Map<Element, string> {
  const result = new Map<Element, string>()
  const nextId = headingIds()
  for (const heading of container.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    result.set(heading, nextId(heading.textContent ?? ''))
  }
  return result
}

export function headingFor(container: Element, fragment: string): Element | undefined {
  const wanted = slug(fragment)
  if (wanted) for (const [heading, id] of headingAnchors(container)) if (wanted === id) return heading
  return undefined
}
