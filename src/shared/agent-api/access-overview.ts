/**
 * Was die Oberfläche vom Zugriff der Agenten-API sieht (agenten-zugriff/17, Spec „Sichtbar und widerrufbar“): je
 * Umgebung die laufenden Zugriffe und die offenen Anfragen, dazu die vorab erteilten Zugriffe der Einstellungen. Die Formen
 * entstehen im Register (`src/main/agent-api/access-register.ts`); der Name, den die Oberfläche zeigt, kommt erst
 * im Hauptprozess dazu (`name`, für Clients der Name des Client-Tokens aus Ticket 15, bis dahin seine Kennung).
 */
import * as v from 'valibot'
import { ACCESS_DURATIONS, ACCESS_LEVELS, GRANT_LEVELS, type AccessDuration, type GrantLevel } from './access'
import { agentIdSchema, clientIdSchema, type AccessHolder } from './caller'

/** Ein laufender Zugriff; `preGranted`: aus der Einstellung, gilt ohne Frist, bis der Nutzer ihn widerruft. */
interface AccessGrantView {
  holder: AccessHolder
  level: GrantLevel
  until: number | 'app'
  preGranted: boolean
}

/** Eine offene Anfrage; `since`: seit wann sie offen ist (Zeit der Anfrage, nicht des Verbindens). */
interface AccessRequestView {
  holder: AccessHolder
  level: GrantLevel
  since: number
}

/** Was das Register je Umgebung liefert. */
export interface AccessOverview {
  grants: AccessGrantView[]
  requests: AccessRequestView[]
}

/**
 * Die Frist eines Zugriffs aus einer Anfrage: Sie gilt nur für Sehen und Steuern; Ansicht gilt, bis die Identität
 * endet (Spec „Läuft ab“, Abnahme des Clickdummys).
 */
export function durationFor(level: GrantLevel, chosen: AccessDuration): AccessDuration {
  return level === 'view' ? 'app' : chosen
}

export const accessHolderSchema = v.variant('kind', [
  v.object({ kind: v.literal('agent'), agentId: agentIdSchema }),
  v.object({ kind: v.literal('client'), clientId: clientIdSchema })
])

/** Der Name, den die Oberfläche zeigt. */
const name = v.pipe(v.string(), v.maxLength(200))
const time = v.pipe(v.number(), v.minValue(0))
const grantLevel = v.picklist(GRANT_LEVELS)

export const windowAccessSchema = v.object({
  grants: v.array(
    v.object({
      holder: accessHolderSchema,
      name,
      level: grantLevel,
      until: v.union([time, v.literal('app')]),
      preGranted: v.boolean()
    })
  ),
  requests: v.array(v.object({ holder: accessHolderSchema, name, level: grantLevel, since: time }))
})
export type WindowAccess = v.InferOutput<typeof windowAccessSchema>
export type WindowGrant = WindowAccess['grants'][number]
export type WindowRequest = WindowAccess['requests'][number]

/** Eine Zeile „Vorab erteilt“ der Einstellungen: ein Agent oder Client mit der gespeicherten Stufe. */
export const preGrantRowsSchema = v.array(
  v.object({ holder: accessHolderSchema, name, level: v.picklist(ACCESS_LEVELS) })
)
export type PreGrantRow = v.InferOutput<typeof preGrantRowsSchema>[number]

/** Warum „Erteilen“ nicht ging; eine geschlossene Menge. */
export const GRANT_REASONS = ['no-environment', 'no-request', 'above-request'] as const
export type GrantReason = (typeof GRANT_REASONS)[number]

export const grantInputSchema = v.object({
  holder: accessHolderSchema,
  level: grantLevel,
  duration: v.picklist(ACCESS_DURATIONS)
})
