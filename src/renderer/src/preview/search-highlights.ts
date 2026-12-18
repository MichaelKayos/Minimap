import type { DocumentHit } from './document-search'

/** Dateivorschau und Handbuch haben je eigene Markierungen. Es werden weder
 * Textknoten geteilt noch Elemente in den Artikel eingefügt. */
export function highlightMatches(
  hits: DocumentHit[],
  selected: DocumentHit | undefined,
  scope: 'document' | 'manual' = 'document'
) {
  if (typeof Highlight === 'undefined' || !globalThis.CSS?.highlights) return () => {}
  const registry = CSS.highlights
  const matchesKey = scope + '-matches'
  const currentKey = scope + '-current'
  const all = new Highlight()
  for (const hit of hits) all.add(hit.range)
  const current = new Highlight(...(selected ? [selected.range] : []))
  current.priority = 1
  registry.set(matchesKey, all)
  registry.set(currentKey, current)
  return () => {
    if (registry.get(matchesKey) === all) registry.delete(matchesKey)
    if (registry.get(currentKey) === current) registry.delete(currentKey)
  }
}
