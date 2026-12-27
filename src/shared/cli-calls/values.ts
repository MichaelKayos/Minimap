/**
 * Ob ein Wert zu seinem Eintrag passt (cli-aufrufe/08, 29): dieselbe Prüfung für Abweichungen der Einträge und der
 * Profilabbildung, beim Speichern, Lesen und Zusammensetzen. `textValue` und `listValue` lesen einen Wert aus
 * (cli-aufrufe/56), überall dieselben.
 */
import type { CallConsequence, CallEntry, CallValue, CliCallReason, ProfileSource } from './types'

/** Der Text eines Werts; `undefined` für Schalter, Listen, eine Quelle oder ohne Wert. */
export const textValue = (value: CallValue | ProfileSource | undefined): string | undefined =>
  typeof value === 'object' && 'value' in value && typeof value.value === 'string' ? value.value : undefined

/** Die Liste eines Werts; `undefined` für alles andere. */
export const listValue = (value: CallValue | ProfileSource | undefined): readonly string[] | undefined =>
  typeof value === 'object' && 'value' in value && typeof value.value !== 'string' ? value.value : undefined

/** Ein Wert als JSON-Text, wie `-c` und `--settings` ihn nehmen. */
export const jsonValue = (value: unknown): CallValue => ({ value: JSON.stringify(value) })

/** Ein Platzhalter für den Wert je Aufruf mit dieser Kennung. */
export const placeholder = (id: string) => '<' + id + '>'

/** Eine Variable, die Minimap selbst setzt, wo ein Aufruf sie braucht; `secret`: ihr Wert wird nie gezeigt. */
export const variable = (id: CallEntry['label'], name: string, secret?: true): CallEntry => ({
  id,
  kind: 'env',
  role: 'protocol',
  name,
  label: id,
  default: 'absent',
  ...(secret && { secret })
})

/** Gleich geschrieben: derselbe Schalter, derselbe Text, dieselbe Liste in derselben Folge. */
export const sameValue = (a: CallValue | ProfileSource, b: CallValue | ProfileSource): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

/** Die Folge, wenn die Abweichung `value` die Isolation lockert (cli-aufrufe/55); welche, steht am Eintrag (`loosens`). */
export const callLoosening = (entry: CallEntry, value: CallValue | undefined): CallConsequence | undefined =>
  entry.loosens && value !== undefined && !sameValue(value, entry.default) ? entry.loosens : undefined

/** Einträge, deren Wert JSON ist: Schlüssel in `--settings` und Codex `-c`. */
export const jsonKind = (kind: CallEntry['kind'] | undefined): boolean => kind === 'settings-key' || kind === 'config'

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
  if (!jsonKind(kind) || typeof value.value !== 'string') return undefined
  try {
    JSON.parse(value.value)
    return undefined
  } catch {
    return 'value-invalid'
  }
}
