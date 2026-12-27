/**
 * Die Textalternative einer C4-Sicht und ihre Belege (agent-driven-interactions/50). Sie liest dieselbe aufgelöste
 * Sicht wie die Zeichnung (`resolveC4View`, Ticket 49): Elemente nach Grenze in der Reihenfolge der Sicht und jede
 * Verbindung gerichtet mit Aktion und Protokoll, im Ablauf mit ihrem Schritt. So nennen Zeichnung und Text immer
 * dieselben Namen und Richtungen.
 */
import * as v from 'valibot'
import type { EntryPath } from '../../../shared/brands'
import { filledEntry } from '../../../shared/contract/values'
import type { C4Element, C4Model } from '../../../shared/interactions/c4/model'
import type { C4ResolvedElement, C4ResolvedView } from '../../../shared/interactions/c4/resolve'

/** Elemente derselben Grenze; ohne Grenze stehen sie für sich. */
interface C4TextGroup {
  boundary?: C4Element
  elements: C4ResolvedElement[]
}

/** Eine gerichtete Verbindung der Sicht, an der Stelle `index` ihrer Liste. */
export interface C4TextLink {
  index: number
  relationId: string
  from: C4Element
  to: C4Element
  label: string
  protocol: string
  source?: string
  step?: number
}

export interface C4TextAlternative {
  groups: C4TextGroup[]
  links: C4TextLink[]
}

/** Die Gruppen in der Reihenfolge, in der ihr erstes Element in der Sicht steht. */
function groupsOf(elements: readonly C4ResolvedElement[]): C4TextGroup[] {
  const groups = new Map<string | undefined, C4TextGroup>()
  for (const item of elements) {
    const key = item.boundary?.id
    const group = groups.get(key) ?? { ...(item.boundary && { boundary: item.boundary }), elements: [] }
    group.elements.push(item)
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** Die Textalternative der aufgelösten Sicht. */
export function textAlternativeOf(model: C4Model, shown: C4ResolvedView): C4TextAlternative {
  const elements = new Map(model.elements.map((element) => [element.id, element]))
  const links = shown.links.flatMap(({ relation, step }, index) => {
    const from = elements.get(relation.from)
    const to = elements.get(relation.to)
    if (!from || !to) return []
    const { id: relationId, label, protocol, source } = relation
    const link = { index, relationId, from, to, label, protocol, ...(source !== undefined && { source }) }
    return [{ ...link, ...(step !== undefined && { step }) }]
  })
  return { groups: groupsOf(shown.elements), links }
}

/** Die Stelle eines Belegs `pfad:zeile` (geprüft in Ticket 49); ohne Beleg bleibt die Angabe eine Annahme. */
export function sourceOf(part: Pick<C4Element, 'source'>): { path: EntryPath; line: number } | undefined {
  const source = part.source
  const at = source?.lastIndexOf(':') ?? -1
  if (!source || at < 0) return undefined
  const line = Number(source.slice(at + 1))
  const path = v.safeParse(filledEntry, source.slice(0, at))
  return path.success && Number.isSafeInteger(line) && line > 0 ? { path: path.output, line } : undefined
}
