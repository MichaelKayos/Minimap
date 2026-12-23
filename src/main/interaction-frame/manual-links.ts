/**
 * Verknüpfungen von Hand einer Interaktion mit Feature und Ticket (agent-driven-interactions/19, Q44) in den
 * App-Daten (`interaction-links.json`, je Interaktion ihre Ziele). Nichts davon schreibt ins Projekt: Ticket und
 * `spec.md` bleiben unverändert. Die automatischen Verknüpfungen über die Session rechnet die Oberfläche aus dem
 * Board (`linksOf`); hier stehen nur die von Hand. Gelesen wird geprüft (`readManualLinks`), ein unlesbarer
 * Speicher gilt als leer und nimmt keine neue an (`unavailable`).
 */
import { readManualLinks, sameTarget, MAX_MANUAL_LINKS, type LinkTarget } from '../../shared/interactions/links'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { isRecord } from '../../shared/util/as-object'
import type { ProfileDocument } from '../ports/interaction-profile'

export function createManualLinks(saved: ProfileDocument) {
  function stored(): Record<string, unknown> {
    try {
      const raw = saved.read()
      return isRecord(raw) ? raw : {}
    } catch {
      return {}
    }
  }

  /** Die Verknüpfungen von Hand je Interaktion, nur für die genannten IDs. */
  function list(ids: readonly string[]): Record<string, LinkTarget[]> {
    const all = stored()
    return Object.fromEntries(ids.map((id) => [id, Object.hasOwn(all, id) ? readManualLinks(all[id]) : []]))
  }

  /**
   * Verknüpft (`linked`) oder löst eine Interaktion mit einem Ziel; ein schon verknüpftes Ziel bleibt einmal. Über
   * `MAX_MANUAL_LINKS` `limit_exceeded`, ein nicht schreibbarer Speicher `unavailable`.
   */
  function set(
    id: string,
    target: LinkTarget,
    linked: boolean
  ): LinkTarget[] | Refusal<'limit_exceeded' | 'unavailable'> {
    let result: LinkTarget[] | Refusal<'limit_exceeded'> = []
    try {
      saved.update((current) => {
        const all = isRecord(current) ? current : {}
        const own = Object.hasOwn(all, id) ? readManualLinks(all[id]) : []
        const rest = own.filter((one) => !sameTarget(one, target))
        const next = linked ? [...rest, target] : rest
        if (next.length > MAX_MANUAL_LINKS) {
          result = refuse('limit_exceeded')
          return undefined
        }
        result = next
        const { [id]: _old, ...others } = all
        return next.length > 0 ? { ...others, [id]: next } : others
      })
    } catch {
      return refuse('unavailable')
    }
    return result
  }

  return { list, set }
}

export type ManualLinks = ReturnType<typeof createManualLinks>
