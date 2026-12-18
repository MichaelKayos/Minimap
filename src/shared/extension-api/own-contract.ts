/**
 * Der eigene Vertrag einer Nutzer-Erweiterung, `ext.<id>.*` (erweiterungen/12, Q20): Ihr Renderer-Teil ruft ihren
 * Haupt-Teil im Erweiterungs-Host, über den Kern (Fenster → Kern → Host, ADR 0024 Q14). Ein Eintrag ist ein Name mit
 * einem Schema für Eingabe und Ausgabe. Beide Bündel importieren dieselben Einträge (ein Modul der Erweiterung, in
 * beide gebaut): Der Renderer-Teil prüft die Eingabe vor dem Senden und die Antwort danach (`client.ts`), der Host
 * prüft die Eingabe vor dem Handler und dessen Ausgabe (`lazy.ts`). Der Kern reicht nur weiter.
 *
 * Die Schemas sind Valibot (empfohlen) oder jede Bibliothek nach Standard Schema (`~standard`): Eine Erweiterung
 * baut ihre eigene Valibot ein, darum prüft der Host über diese Schnittstelle statt über seine Valibot.
 */
import { CLI_NAME } from '../plugins/define'

/** Was eine Prüfung nach Standard Schema liefert. */
type StandardResult<T> = { readonly value: T; readonly issues?: undefined } | { readonly issues: readonly unknown[] }

/** Ein Schema nach Standard Schema (https://standardschema.dev), wie Valibot es ab 1.0 anbietet. */
export interface StandardSchema<T = unknown> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    validate(value: unknown): StandardResult<T> | Promise<StandardResult<T>>
  }
}

/** Ein Eintrag des eigenen Vertrags: `name` (wie ein Befehl, für die CLI), Schemas für Eingabe und Ausgabe. */
export interface ExtensionEntry<I = unknown, O = unknown> {
  readonly name: string
  readonly input: StandardSchema<I>
  readonly output: StandardSchema<O>
}

/**
 * Warum ein Aufruf nicht ging: Eingabe oder Ausgabe passten nicht zum Schema, den Eintrag gibt es nicht, der
 * Haupt-Teil läuft nicht (aus, abgesicherter Start, kein Host, im Haupt-Teil selbst), lädt nicht, sein Handler warf,
 * oder er antwortete nicht in der Frist.
 */
export const CALL_REASONS = [
  'invalid-input',
  'invalid-output',
  'unknown-entry',
  'not-running',
  'load-failed',
  'failed',
  'timeout'
] as const
export type CallReason = (typeof CALL_REASONS)[number]

/** Der Wert, wenn er zum Schema passt; sonst `undefined`, auch wenn das Schema selbst scheitert. */
export async function checked<T>(schema: StandardSchema<T>, value: unknown): Promise<{ value: T } | undefined> {
  try {
    const result = await schema['~standard'].validate(value)
    return result.issues === undefined ? { value: result.value } : undefined
  } catch {
    return undefined
  }
}

/** Der Kanal eines Eintrags: `ext.<id>.<name>`. */
export const extChannel = (id: string, name: string): string => `ext.${id}.${name}`

/** Kennung und Name aus einem Kanal `ext.<id>.<name>`; für alles andere `undefined`. */
export function channelOf(channel: string): { id: string; name: string } | undefined {
  const [prefix, id = '', name = '', ...rest] = channel.split('.')
  if (prefix !== 'ext' || rest.length > 0 || !CLI_NAME.test(id) || !CLI_NAME.test(name)) return undefined
  return { id, name }
}
