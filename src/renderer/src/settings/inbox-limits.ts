/**
 * Die Grenzen der Inbox als Zahlenfelder (app-rahmen/87, Plan Entscheidungen 4 und 6): Bereiche wie im Schema
 * `deliverySettingsSchema`, die freien Grenzen dürfen leer bleiben („Ohne Grenze“). Reine Logik ohne Vue.
 */
import type { DeliverySettings } from '../../../shared/agent-inbox/delivery'

/** Die Grenzen in der Reihenfolge der Zeilen; `optional` sind die freien, bei denen leer und 0 unbegrenzt heißen. */
export const INBOX_LIMITS = [
  { key: 'concurrent', min: 1, max: 32 },
  { key: 'activations', min: 1, max: 100 },
  { key: 'delegations', min: 0, max: 100 },
  { key: 'turnMinutes', min: 1, max: 1440 },
  { key: 'chainMinutes', min: 1, max: 1440 },
  { key: 'stuckMinutes', min: 1, max: 1440 },
  { key: 'hourly', min: 1, max: 10000, optional: true },
  { key: 'perAgent', min: 1, max: 10000, optional: true },
  { key: 'activeChains', min: 1, max: 10000, optional: true },
  { key: 'queue', min: 1, max: 10000, optional: true }
] as const

export type InboxLimitKey = (typeof INBOX_LIMITS)[number]['key']

/** Die Kennung der Zeile, zu der ein Treffer des Filters springt (`settings/setting-entries.ts`). */
export const limitSetting = (key: InboxLimitKey): string => `limit-${key.toLowerCase()}`

type FreeKey = Extract<(typeof INBOX_LIMITS)[number], { optional: true }>['key']
const FREE: ReadonlySet<InboxLimitKey> = new Set(INBOX_LIMITS.filter((limit) => 'optional' in limit).map((l) => l.key))
const isFree = (key: InboxLimitKey): key is FreeKey => FREE.has(key)

/** Der Wert im Feld: Eine freie Grenze ohne Wert oder mit 0 ist leer. */
export const shownLimit = (settings: DeliverySettings, key: InboxLimitKey): number | undefined =>
  isFree(key) ? settings[key] || undefined : settings[key]

/** Die Einstellungen mit einer geänderten Grenze; `undefined` löscht den Schlüssel einer freien Grenze. */
export function withLimit(settings: DeliverySettings, key: InboxLimitKey, value: number | undefined): DeliverySettings {
  const next: DeliverySettings = { ...settings }
  if (value !== undefined) next[key] = value
  else if (isFree(key)) delete next[key]
  return next
}
