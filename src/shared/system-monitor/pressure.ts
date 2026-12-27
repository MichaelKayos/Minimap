/**
 * Die Stufe der Last (architecture/127, `system-monitor.pressure-changed`): wie voll der Arbeitsspeicher des Systems
 * ist, als Wort einer kleinen Menge, nie als Zahl. Nur für das Ereignis; die Seite des Monitors zeigt weiter keine
 * Schwelle und keine Farbe für „hoch“ (systemmonitor Q27).
 *
 * Belegt ist, was das System nicht frei machen kann (`usedBytes / totalBytes` aus `SystemMemory`, systemmonitor/04);
 * Speicher für Dateien, den es bei Bedarf freigibt, zählt als verfügbar (Adapter `adapters/electron/process-metrics.ts`).
 * Ab `HIGH` ist die Stufe `high`, ab `CRITICAL` `critical`. Zurück geht es erst `RELIEF` darunter: So springt die
 * Stufe an einer Schwelle nicht je Messung hin und her (Q34).
 */
import type { SystemMemory } from './snapshot'

export const PRESSURE_LEVELS = ['normal', 'high', 'critical'] as const
export type PressureLevel = (typeof PRESSURE_LEVELS)[number]

const HIGH = 0.85
const CRITICAL = 0.95
/** So weit unter einer Schwelle muss die Belegung fallen, bevor die Stufe sinkt. */
const RELIEF = 0.05

/** Die Stufe zu `used` mit den Schwellen, um `lowered` gesenkt. */
function rank(used: number, lowered = 0): number {
  if (used >= CRITICAL - lowered) return 2
  return used >= HIGH - lowered ? 1 : 0
}

/** Die Stufe zur Messung `memory`, nach der vorigen Stufe `previous`; ohne brauchbare Messung keine. */
export function pressureLevel(memory: SystemMemory | undefined, previous?: PressureLevel): PressureLevel | undefined {
  if (!memory || !(memory.totalBytes > 0) || !(memory.usedBytes >= 0)) return undefined
  const used = Math.min(1, memory.usedBytes / memory.totalBytes)
  const now = rank(used)
  const before = previous === undefined ? now : PRESSURE_LEVELS.indexOf(previous)
  // Steigen sofort, sinken erst mit Abstand zur Schwelle.
  return PRESSURE_LEVELS[now >= before ? now : Math.min(before, rank(used, RELIEF))]
}
