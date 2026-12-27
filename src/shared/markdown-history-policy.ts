/**
 * Wie lange der Verlauf der Markdown-Dateien Stände aufbewahrt. Eigenes Modul ohne die Schemas der Stände in
 * `./markdown-history.ts`: Die Einstellungen lädt die Oberfläche vor dem ersten Bild (`npm run budget`).
 */
import * as v from 'valibot'

export const integer = (min: number, max: number) =>
  v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))
/** Die Obergrenzen der Aufbewahrung; die Untergrenze ist je 1. */
export const HISTORY_LIMITS = { days: 3650, perFile: 500, mib: 4096 } as const
export const historyPolicy = v.object({
  enabled: v.boolean(),
  days: integer(1, HISTORY_LIMITS.days),
  perFile: integer(1, HISTORY_LIMITS.perFile),
  mib: integer(1, HISTORY_LIMITS.mib)
})
