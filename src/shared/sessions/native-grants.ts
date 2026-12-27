import * as v from 'valibot'
import type { NativeEvent, NativeSnapshot } from './native-session'
import { identifier } from './native-values'

/**
 * Eine Erlaubnis „Für diese Session erlauben“ (G15): gilt bis zum Schließen der Session und wird nie gespeichert.
 * `file` für alle Dateiänderungen; `tool` je Werkzeug über seinen Namen (ollama-integration/11, G13), für jede
 * Anfrage der Art `tool`, ob fremdes MCP-Werkzeug oder Minimaps eigenes mit Freigabe. Ein fremdes hängt zudem am
 * Eintrag seines Servers (`serverEntry`, G35): Ändern sich Befehl, Argumente, Umgebung oder Adresse, erlischt sie.
 * Befehle und Fragen bleiben einmalig (G2, G3).
 */
export const nativeGrant = v.variant('kind', [
  v.strictObject({ kind: v.literal('file') }),
  v.strictObject({ kind: v.literal('tool'), name: identifier, serverEntry: v.optional(identifier) })
])
export type NativeGrant = v.InferOutput<typeof nativeGrant>

type Request = Pick<Extract<NativeSnapshot, { phase: 'active' }>['pending'][number], 'kind' | 'tool' | 'serverEntry'>

/** Die Erlaubnis, die eine Anfrage für die Session erteilen kann, oder keine; ein Werkzeug nur mit Namen. */
export function grantFor(request: Request): NativeGrant | undefined {
  if (request.kind === 'file') return { kind: 'file' }
  if (request.kind !== 'tool' || !request.tool) return undefined
  const { tool: name, serverEntry } = request
  return { kind: 'tool', name, ...(serverEntry !== undefined && { serverEntry }) }
}

function sameGrant(one: NativeGrant, other: NativeGrant) {
  if (one.kind === 'tool')
    return other.kind === 'tool' && one.name === other.name && one.serverEntry === other.serverEntry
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
  // Eine Erlaubnis desselben Werkzeugs für einen früheren Servereintrag ist erloschen (G35); die neue ersetzt sie.
  const name = grant.kind === 'tool' ? grant.name : undefined
  return [...grants.filter((item) => item.kind !== 'tool' || item.name !== name), grant]
}
