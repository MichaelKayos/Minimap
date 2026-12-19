import * as v from 'valibot'
import type { NativeEvent, NativeSnapshot } from './native-session'
import { identifier } from './native-values'

/**
 * Eine Erlaubnis „Für diese Session erlauben“ (G15): gilt bis zum Schließen der Session und wird nie gespeichert.
 * `file` für alle Dateiänderungen; `tool` je Werkzeug über seinen Namen (ollama-integration/11, G13), für jede
 * Anfrage der Art `tool`, ob fremdes MCP-Werkzeug oder Minimaps eigenes mit Freigabe. Befehle und Fragen bleiben
 * einmalig (G2, G3).
 */
export const nativeGrant = v.variant('kind', [
  v.strictObject({ kind: v.literal('file') }),
  v.strictObject({ kind: v.literal('tool'), name: identifier })
])
export type NativeGrant = v.InferOutput<typeof nativeGrant>

type Request = Pick<Extract<NativeSnapshot, { phase: 'active' }>['pending'][number], 'kind' | 'tool'>

/** Die Erlaubnis, die eine Anfrage für die Session erteilen kann, oder keine; ein Werkzeug nur mit Namen. */
export function grantFor(request: Request): NativeGrant | undefined {
  if (request.kind === 'file') return { kind: 'file' }
  return request.kind === 'tool' && request.tool ? { kind: 'tool', name: request.tool } : undefined
}

function sameGrant(one: NativeGrant, other: NativeGrant) {
  if (one.kind === 'tool') return other.kind === 'tool' && one.name === other.name
  return one.kind === other.kind
}

export function granted(grants: readonly NativeGrant[], request: Request): boolean {
  const grant = grantFor(request)
  return !!grant && grants.some((item) => sameGrant(item, grant))
}

/**
 * Der Stand der Erlaubnisse nach einem bestätigten Ereignis: Erst das bestätigte Ende einer Anfrage mit der neuen
 * Entscheidung erteilt sie, nur das Schließen der Session nimmt sie zurück. `state` ist der Stand vor dem Ereignis.
 */
export function nextGrants(
  grants: readonly NativeGrant[],
  state: NativeSnapshot,
  event: NativeEvent
): readonly NativeGrant[] {
  if (event.kind === 'closed') return grants.length ? [] : grants
  if (event.kind !== 'resolved' || event.decision !== 'approve-session' || state.phase !== 'active') return grants
  const request = state.pending.find((item) => item.requestId === event.requestId && item.actionId === event.actionId)
  const grant = request && grantFor(request)
  if (!grant || grants.some((item) => sameGrant(item, grant))) return grants
  return [...grants, grant]
}
