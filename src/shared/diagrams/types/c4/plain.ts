/**
 * Dasselbe Modell für Leser ohne Vorwissen (agent-driven-interactions/81): ohne Arten, Technik und Protokoll. Das Modell
 * selbst behält alles; hier fällt nur weg, was das Bild sonst zeigte.
 */
import type { C4Element, C4ElementKind } from '../../../interactions/c4/model'
import type { C4ResolvedView } from '../../../interactions/c4/resolve'
import type { DiagramWords } from '../../diagram-type'

const NO_KINDS: Record<C4ElementKind, string> = {
  person: '',
  system: '',
  container: '',
  component: '',
  code: '',
  node: '',
  infra: '',
  instance: ''
}

export const plainWords = (words: DiagramWords): DiagramWords => ({
  ...words,
  elementKind: NO_KINDS,
  link: (from, to, label) => `${from} → ${to}: ${label}`
})

function plainElement({ technology: _technology, ...element }: C4Element): C4Element {
  // Den Leser selbst belegt keine Zeile im Code; ihn als Annahme zu zeigen, verwirrt nur.
  return element.kind === 'person' ? { ...element, source: element.source ?? '' } : element
}

export const plainView = (shown: C4ResolvedView): C4ResolvedView => ({
  ...shown,
  ...(shown.scope && { scope: plainElement(shown.scope) }),
  elements: shown.elements.map(({ element, boundary }) => ({
    element: plainElement(element),
    ...(boundary && { boundary })
  })),
  links: shown.links.map((link) => ({ ...link, relation: { ...link.relation, protocol: '' } }))
})
