/**
 * Zahlenfelder der Seite „Einstellungen“ (app-rahmen/84; Critique Runde 2, F3): Ein Wert gilt beim Verlassen des
 * Feldes, wenn er eine ganze Zahl im Bereich ist; sonst markiert sich das Feld, die Zeile nennt den Bereich als Wort,
 * und geschrieben wird nichts. Reine Logik ohne Vue.
 */
import type { SettingsPageMessages } from '../../../shared/i18n/de/settings-page'

/** Ein gelesener Wert oder der Grund, warum er nicht gilt. */
type SettingNumber = { value: number } | { reason: 'range' }

/** `badInput`: Das Feld hielt etwas Unlesbares wie „5e“ und meldet es leer (`validity.badInput`). */
export function readSettingNumber(text: string, min: number, max: number, badInput = false): SettingNumber {
  if (badInput) return { reason: 'range' }
  const trimmed = text.trim()
  if (!/^-?\d+$/.test(trimmed)) return { reason: 'range' }
  const value = Number(trimmed)
  return value >= min && value <= max ? { value } : { reason: 'range' }
}

/**
 * Ein freies Zahlenfeld (Inbox › Ausführung, app-rahmen/87): leer heißt „Ohne Grenze“ und gilt als `undefined`;
 * sonst wie `readSettingNumber`. Unlesbares (`badInput`) ist nicht leer: Es löscht keine Grenze.
 */
export function readOptionalSettingNumber(
  text: string,
  min: number,
  max: number,
  badInput = false
): { value: number | undefined } | { reason: 'range' } {
  return text.trim() === '' && !badInput ? { value: undefined } : readSettingNumber(text, min, max, badInput)
}

/** Der Bereich als Wort: „1 bis 32“. */
export const rangeWord = (words: SettingsPageMessages, min: number, max: number): string => words.range(min, max)

/** Merkt, welche Felder eines Abschnitts ungültig sind; gibt eine neue Menge zurück. */
export function toggled(set: ReadonlySet<string>, key: string, on: boolean): Set<string> {
  const next = new Set(set)
  if (on) next.add(key)
  else next.delete(key)
  return next
}
