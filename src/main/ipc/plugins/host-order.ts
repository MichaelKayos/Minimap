/**
 * Die Startfolge der Haupt-Teile im Erweiterungs-Host (erweiterungen/12, Q22), mit derselben Regel wie im Fenster
 * (`startOrder`, `src/renderer/src/extensions/user-entries.ts`): Wer eine andere nutzt (`uses`), startet nach ihr;
 * fehlt eine, ist sie aus oder schlug sie fehl, startet nicht, wer sie braucht („braucht X“ in der Liste). Was eine
 * Instanz nutzen kann: die laufenden Kern-Erweiterungen, die Nutzerdaten und Erweiterungen desselben Ordners
 * (`<id>.<scope>`), nie die eines anderen Ordners.
 *
 * Hierher kommen nur die eingetragenen: Wer nicht im Register steht (`registerUserExtensions`, `name-conflict`), hat
 * die Aufsicht vorher mit Grund abgeschaltet (erweiterungen/19).
 */
import { startOrder } from '../../../shared/plugins/order'
import type { MainPart } from './user-extensions'

const scopeOf = ({ key, id }: MainPart): string => key.slice(id.length + 1)

/** Die Teile der Gruppe, die starten dürfen, in Startfolge; `present` zählt als da, startet aber nicht hier. */
function ordered(group: readonly MainPart[], present: readonly string[]): MainPart[] {
  const nodes = [...present.map((id) => ({ id })), ...group.map(({ id, manifest }) => ({ id, uses: manifest.uses }))]
  return startOrder(nodes).start.flatMap((id) => group.filter((one) => one.id === id))
}

/** Die Haupt-Teile, die starten dürfen, in Startfolge: erst die der Nutzerdaten, dann je Ordner. */
export function hostOrder(parts: readonly MainPart[], core: readonly string[]): MainPart[] {
  const own = ordered(
    parts.filter((one) => !scopeOf(one)),
    core
  )
  const present = [...core, ...own.map(({ id }) => id)]
  const scopes = [...new Set(parts.map(scopeOf).filter(Boolean))]
  return [
    ...own,
    ...scopes.flatMap((scope) =>
      ordered(
        parts.filter((one) => scopeOf(one) === scope),
        present
      )
    )
  ]
}
