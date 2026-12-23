/**
 * Vertrag für den Zugriff der Agenten-API im Fenster (agenten-zugriff/17, Q9, Q10): die erteilten Zugriffe und offenen
 * Anfragen der Umgebung des Fensters, „Erteilen“ mit Stufe und Frist, „Ablehnen“, „Beenden“, „Alle beenden“ und
 * „Vorab erteilt“ der Einstellungen. Die Umgebung ist immer die des rufenden Fensters; entschieden wird im
 * Hauptprozess (`src/main/agent-api/`). Jede Änderung kommt über `changed` mit dem neuen Stand.
 */
import * as v from 'valibot'
import { ACCESS_LEVELS } from '../agent-api/access'
import {
  accessHolderSchema,
  grantInputSchema,
  GRANT_REASONS,
  preGrantRowsSchema,
  windowAccessSchema
} from '../agent-api/access-overview'
import { event, none, nothing, request } from './define'

const holderInput = v.object({ holder: accessHolderSchema })

export const agentAccess = {
  /** Der Stand der Umgebung dieses Fensters; danach kommt jede Änderung über `changed`. */
  list: request('agent-access.list', { in: none, out: windowAccessSchema, reads: true }),
  changed: event('agent-access.changed', windowAccessSchema, { role: 'state' }),
  /** „Erteilen“: höchstens die erbetene Stufe; Ansicht gilt ohne Frist. */
  grant: request('agent-access.grant', {
    in: grantInputSchema,
    out: v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(GRANT_REASONS) })])
  }),
  /** „Ablehnen“: Die Anfrage geht; der Aufrufer fragt nicht von selbst neu an. */
  decline: request('agent-access.decline', { in: holderInput, out: nothing }),
  /** „Beenden“: Der Zugriff endet sofort, ein vorab erteilter auch in den Einstellungen. */
  revoke: request('agent-access.revoke', { in: holderInput, out: nothing }),
  /** „Alle beenden“: jeder Zugriff der Umgebung dieses Fensters. */
  revokeAll: request('agent-access.revoke-all', { in: none, out: nothing }),
  /** Die Zeilen „Vorab erteilt“: Agenten der Umgebung und bekannte Clients mit gespeicherter Stufe. */
  preGrants: request('agent-access.pre-grants', { in: none, out: preGrantRowsSchema, reads: true }),
  /** Vorab erteilen: gilt ohne Frist, bis der Nutzer sie ändert oder beendet. */
  setPreGrant: request('agent-access.set-pre-grant', {
    in: v.object({ holder: accessHolderSchema, level: v.picklist(ACCESS_LEVELS) }),
    out: nothing
  })
}
