/**
 * Ein bestätigtes Ziel ohne Projektschlüssel wiederfinden (design-studio/19,
 * S3): Hat der Nutzer einen Vorschlag übernommen oder zugeordnet, steht das Ziel
 * mit `confirmed` in der Datei. Es gilt dann als gefunden, wenn genau ein
 * Element der Seite seinen Abdruck trägt: Rolle, Name, Tag, Klassen, `id`,
 * Pfad und Vorfahren gleich, die Lage egal. Sonst bleibt es bei Vorschlag,
 * „mehrdeutig“ oder „Ziel fehlt“ wie ohne Bestätigung.
 */
import type { AnchorAncestor } from '../browser-marking'
import type { AnchorFacts, PageElement, PageFacts } from './reanchor'

const normal = (text: string): string => text.replace(/\s+/gu, ' ').trim().toLowerCase()

const sameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((item, index) => item === b[index])

const sameClasses = (a: readonly string[], b: readonly string[]): boolean =>
  sameList([...new Set(a)].sort(), [...new Set(b)].sort())

const sameAncestors = (a: readonly AnchorAncestor[], b: readonly AnchorAncestor[]): boolean =>
  a.length === b.length &&
  a.every(
    (item, index) =>
      item.role === b[index]?.role && normal(item.name) === normal(b[index].name) && item.key === b[index].key
  )

function sameFingerprint(anchor: AnchorFacts, element: PageElement): boolean {
  return (
    anchor.role === element.role &&
    normal(anchor.name) === normal(element.name) &&
    anchor.tag === element.tag &&
    anchor.htmlId === element.htmlId &&
    element.testId === undefined &&
    sameClasses(anchor.classes, element.classes) &&
    sameList(anchor.path, element.path) &&
    sameAncestors(anchor.ancestors, element.ancestors)
  )
}

/** Das eine Element mit dem Abdruck eines bestätigten Ziels ohne Schlüssel; sonst keins. */
export function confirmedElement(anchor: AnchorFacts, page: PageFacts): PageElement | undefined {
  if (!anchor.confirmed || anchor.testId !== undefined) return undefined
  const hits = page.elements.filter((element) => sameFingerprint(anchor, element))
  return hits.length === 1 ? hits[0] : undefined
}
