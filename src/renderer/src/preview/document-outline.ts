export interface OutlineEntry {
  id: string
  title: string
  level: number
  /** Indizes der übergeordneten Überschriften in Dokumentreihenfolge. */
  parents: number[]
  hasChildren: boolean
  element: HTMLElement
}

/** Die Überschrift stammt aus dem bereits maskierten Dokument. IDs bleiben auch bei gleichem Wortlaut eindeutig. */
export function outlineOf(article: Element): OutlineEntry[] {
  const entries: OutlineEntry[] = []
  const parents: number[] = []
  for (const element of article.querySelectorAll<HTMLElement>(':is(h1,h2,h3,h4,h5,h6)[data-source-block]')) {
    const title = element.textContent?.trim()
    if (!title) continue
    const level = Number(element.tagName.slice(1))
    while (parents.length && entries[parents.at(-1)!]!.level >= level) parents.pop()
    const previous = parents.at(-1)
    if (previous !== undefined) entries[previous]!.hasChildren = true
    entries.push({
      id: element.dataset['sourceBlock']!,
      title,
      level,
      parents: [...parents],
      hasChildren: false,
      element
    })
    parents.push(entries.length - 1)
  }
  return entries
}

/** Bei langen Dokumenten beim Scrollen nur logarithmisch viele Positionen abfragen. */
export function sectionAt(entries: OutlineEntry[], top: number): number {
  let low = 0
  let high = entries.length
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (entries[middle]!.element.getBoundingClientRect().top <= top) low = middle + 1
    else high = middle
  }
  return Math.max(0, low - 1)
}
