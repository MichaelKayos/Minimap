/**
 * Vertrag für die benannten Client-Tokens fremder Clients in den Einstellungen (agenten-zugriff/15, Q3): auflisten,
 * anlegen mit Name, widerrufen. Die Umgebung ist immer die des rufenden Fensters, nie eine Angabe der Oberfläche.
 * Ohne `clients`: Nur ein Fenster ruft diese Einträge, nie der Erweiterungs-Host oder ein lokaler Client, also nie
 * still aus der CLI. Den Klartext gibt nur `create` zurück, genau einmal; die Liste kennt nur die gekürzte Form.
 */
import * as v from 'valibot'
import { clientIdSchema } from '../agent-api/caller'
import { event, none, request } from './define'

/** Ein Client-Token, wie die Liste es zeigt: ohne Hash, ohne Token, ohne Umgebung (die des Fensters). */
const clientTokenRowSchema = v.object({
  clientId: clientIdSchema,
  name: v.string(),
  /** Vorsilbe und vier Zeichen (`shortToken`). */
  hint: v.string(),
  /** Millisekunden seit 1970. */
  createdAt: v.number()
})
export type ClientTokenRow = v.InferOutput<typeof clientTokenRowSchema>

/** Warum Anlegen nicht ging; eine geschlossene Menge. */
const CREATE_CLIENT_TOKEN_REASONS = ['invalid-name', 'not-loaded', 'write-failed', 'no-environment'] as const
export type CreateClientTokenReason = (typeof CREATE_CLIENT_TOKEN_REASONS)[number]

/** Warum Widerrufen nicht ging; `unknown-client` auch für ein Token einer anderen Umgebung. */
const REVOKE_CLIENT_TOKEN_REASONS = ['unknown-client', 'not-loaded', 'write-failed', 'no-environment'] as const
export type RevokeClientTokenReason = (typeof REVOKE_CLIENT_TOKEN_REASONS)[number]

export const clientTokens = {
  /** Die Client-Tokens der Umgebung dieses Fensters, älteste zuerst. */
  list: request('client-tokens.list', { in: none, out: v.array(clientTokenRowSchema), reads: true }),
  /** „Anlegen“: nur auf Klick des Nutzers; der Klartext kommt nur hier. Den Namen prüft der Hauptprozess. */
  create: request('client-tokens.create', {
    in: v.object({ name: v.pipe(v.string(), v.maxLength(200)) }),
    out: v.union([
      v.object({ token: v.string(), entry: clientTokenRowSchema }),
      v.object({ reason: v.picklist(CREATE_CLIENT_TOKEN_REASONS) })
    ])
  }),
  /** „Widerrufen“: ab sofort ungültig, jeder Zugriff des Clients endet. */
  revoke: request('client-tokens.revoke', {
    in: v.object({ clientId: clientIdSchema }),
    out: v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(REVOKE_CLIENT_TOKEN_REASONS) })])
  }),
  /**
   * Ein Token kam dazu oder ist widerrufen, auch aus einem anderen Fenster: die Liste der Umgebung dieses Fensters,
   * wie `list` sie gibt (Zustand, architecture/135).
   */
  changed: event('client-tokens.changed', v.array(clientTokenRowSchema), { role: 'state' })
}
