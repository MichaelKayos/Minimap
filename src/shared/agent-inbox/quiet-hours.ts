/**
 * Die Ruhezeit der Desktop-Hinweise der Inbox (agent-inbox/57): Von und Bis als Uhrzeit dieses Rechners. Darin kommen
 * nur dringende Hinweise; „Braucht dich“ zeigt weiter alles. Zuerst aus.
 */
import * as v from 'valibot'

const clockTime = v.pipe(v.string(), v.regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/))
export const quietHours = v.strictObject({ enabled: v.boolean(), from: clockTime, to: clockTime })
export type QuietHours = v.InferOutput<typeof quietHours>

export const defaultQuietHours: QuietHours = { enabled: false, from: '22:00', to: '07:00' }

const pad = (value: number) => String(value).padStart(2, '0')

/** Liegt `now` in der Ruhezeit? „Bis“ zählt nicht mehr dazu; ein früheres „Bis“ gilt am nächsten Tag; gleiche Zeiten ergeben keine. */
export function inQuietHours(quiet: QuietHours | undefined, now: number): boolean {
  if (!quiet?.enabled) return false
  const date = new Date(now)
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  const { from, to } = quiet
  return from <= to ? time >= from && time < to : time >= from || time < to
}
