/**
 * Ob ein Wert zu seinem Eintrag passt (cli-aufrufe/08, 29): dieselbe Prüfung für Abweichungen der Einträge und der
 * Profilabbildung, beim Speichern, Lesen und Zusammensetzen.
 */
import type { CallEntry, CallValue, CliCallReason } from './types'

export const hasNul = (value: CallValue): boolean =>
  typeof value === 'object' && [value.value].flat().some((part) => part.includes('\0'))

const isSwitch = (value: CallValue) => value === 'present' || value === 'absent'

/**
 * `value-invalid`, wenn der Wert nicht zur Vorgabe passt (Schalter bleibt Schalter, Text bleibt Text, Liste bleibt
 * Liste; entfernen geht immer), NUL enthält oder in `--settings` oder `-c` kein JSON ist.
 */
export function valueProblem(
  kind: CallEntry['kind'] | undefined,
  fallback: CallValue,
  value: CallValue
): CliCallReason | undefined {
  if (hasNul(value)) return 'value-invalid'
  if (value === 'absent') return undefined
  if (isSwitch(fallback) || isSwitch(value)) return isSwitch(fallback) && isSwitch(value) ? undefined : 'value-invalid'
  if (typeof fallback.value !== typeof value.value) return 'value-invalid'
  const json = kind === 'settings-key' || kind === 'config'
  if (!json || typeof value.value !== 'string') return undefined
  try {
    JSON.parse(value.value)
    return undefined
  } catch {
    return 'value-invalid'
  }
}
