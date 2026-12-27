import type { DocumentHit } from './document-search'

/** Pro Fenster gehört die Markierung der aktiven Suche. Es werden weder
 * Textknoten geteilt noch Elemente in den Artikel eingefügt. */
export function highlightMatches(hits: DocumentHit[], selected: DocumentHit | undefined) {
  if (typeof Highlight === 'undefined' || !globalThis.CSS?.highlights) return () => {}
  const registry = CSS.highlights
  const all = new Highlight(...hits.map((hit) => hit.range))
  const current = new Highlight(...(selected ? [selected.range] : []))
  current.priority = 1
  registry.set('document-matches', all)
  registry.set('document-current', current)
  return () => {
    if (registry.get('document-matches') === all) registry.delete('document-matches')
    if (registry.get('document-current') === current) registry.delete('document-current')
  }
}
