import * as v from 'valibot'
import type { NativeEvent, NativeSnapshot } from './native-session'
import { identifier, requestSubject } from './native-values'

/** Das gekoppelte Gerät, das sie gab (remote-control/368); am Rechner keines. */
const by = v.optional(identifier)

/**
 * Eine Erlaubnis „Für diese Session erlauben“ (G15): gilt bis zum Schließen der Session und wird nie gespeichert, außer `all`.
 * `file` für alle Dateiänderungen; `tool` je Werkzeug über seinen Namen (ollama-integration/11, G13), für jede
 * Anfrage der Art `tool`, ob fremdes MCP-Werkzeug oder Minimaps eigenes mit Freigabe. Ein fremdes hängt zudem am
 * Eintrag seines Servers (`serverEntry`, G35): Ändern sich Befehl, Argumente, Umgebung oder Adresse, erlischt sie.
 * `command` gilt für genau denselben Befehl, Zeichen für Zeichen (remote-control, Entscheidung 12). Fragen bleiben
 * einmalig (G3).
 * Keine davon gilt für eine Datei mit Zugangsdaten: Danach fragt Minimap jedes Mal (`native-allowance.ts`, remote-control/370).
 * `all` erteilt der Nutzer mit „Alles erlauben“ (remote-control/27) und nimmt es mit „Wieder fragen“ zurück: Der Lauf
 * fragt dann vor Befehlen, Dateien und Werkzeugen nicht mehr, stellt aber weiter seine Fragen. Auch ob Ereignisse den
 * Chat wecken dürfen, fragt er einmal (remote-control/138). Allein gehalten und am Chat gespeichert (remote-control/57).
 */
export const nativeGrant = v.variant('kind', [
  v.strictObject({ kind: v.literal('all'), by }),
  v.strictObject({ kind: v.literal('file'), by }),
  v.strictObject({ kind: v.literal('command'), command: requestSubject, by }),
  v.strictObject({ kind: v.literal('tool'), name: identifier, serverEntry: v.optional(identifier), by })
])
export type NativeGrant = v.InferOutput<typeof nativeGrant>

type Request = Pick<
  Extract<NativeSnapshot, { phase: 'active' }>['pending'][number],
  'kind' | 'subject' | 'tool' | 'serverEntry'
>

/** Die Erlaubnis, die eine Anfrage für die Session erteilen kann, oder keine; ein Werkzeug nur mit Namen. */
export function grantFor(request: Request): NativeGrant | undefined {
  if (request.kind === 'file') return { kind: 'file' }
  if (request.kind === 'command') return { kind: 'command', command: request.subject }
  if (request.kind !== 'tool' || !request.tool) return undefined
  const { tool: name, serverEntry } = request
  return { kind: 'tool', name, ...(serverEntry !== undefined && { serverEntry }) }
}

export const givenBy = (grant: NativeGrant, by: string | undefined): NativeGrant =>
  by === undefined ? grant : { ...grant, by }

export const allowsAll = (grants: readonly NativeGrant[]): boolean => grants.some(({ kind }) => kind === 'all')

function sameGrant(one: NativeGrant, other: NativeGrant) {
  if (one.kind === 'tool')
    return other.kind === 'tool' && one.name === other.name && one.serverEntry === other.serverEntry
  if (one.kind === 'command') return other.kind === 'command' && one.command === other.command
  return one.kind === other.kind
}

/**
 * Was über den Lauf hinaus gilt: `events` weckt diesen Chat ohne den Menschen, `pages` gilt für alle Chats des Projekts,
 * `links` löst, was der Mensch verknüpfte.
 */
export const lastingAsk = (kind: Request['kind']): boolean => kind === 'events' || kind === 'pages' || kind === 'links'

/** Was immer der Mensch beantwortet: Fragen des Laufs und was über diesen Lauf hinaus gilt (`lastingAsk`). */
const asksHuman = ({ kind }: Pick<Request, 'kind'>): boolean => kind === 'question' || lastingAsk(kind)

export function granted(grants: readonly NativeGrant[], request: Request): boolean {
  if (allowsAll(grants)) return !asksHuman(request)
  const grant = grantFor(request)
  return !!grant && grants.some((item) => sameGrant(item, grant))
}

/**
 * Der Stand der Erlaubnisse nach einem bestätigten Ereignis: Erst das bestätigte Ende einer Anfrage mit der neuen
 * Entscheidung erteilt sie, nur das Schließen der Session nimmt sie zurück; „Alles erlauben“ schaltet der Nutzer selbst. `state` ist der Stand vor dem Ereignis,
 * `by` das Gerät, das entschied.
 */
export function nextGrants(
  grants: readonly NativeGrant[],
  state: NativeSnapshot,
  event: NativeEvent,
  by?: string
): readonly NativeGrant[] {
  if (event.kind === 'closed') return grants.length ? [] : grants
  if (event.kind !== 'resolved' || event.decision !== 'approve-session' || state.phase !== 'active') return grants
  if (allowsAll(grants)) return grants
  const request = state.pending.find((item) => item.requestId === event.requestId && item.actionId === event.actionId)
  const grant = request && grantFor(request)
  if (!grant || grants.some((item) => sameGrant(item, grant))) return grants
  // Eine Erlaubnis desselben Werkzeugs für einen früheren Servereintrag ist erloschen (G35); die neue ersetzt sie.
  const name = grant.kind === 'tool' ? grant.name : undefined
  return [...grants.filter((item) => item.kind !== 'tool' || item.name !== name), givenBy(grant, by)]
}
