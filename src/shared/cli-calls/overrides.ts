/**
 * Die Datei `userData/cli-calls.json` (cli-aufrufe/07, ADR 0045), rein: lesen, je Anbieter einen gewählten Pfad setzen
 * und entfernen, und wann die Version eines gewählten Programms passt.
 *
 * Form: `{ programs: { claude?, codex?, antigravity? }, paths }`, `version` setzt der Port; die Abweichungen je Weg
 * (`paths`, cli-aufrufe/08) liest und schreibt `stored.ts`. Jeder Pfad wird für sich gelesen (Valibot); ein ungültiger fällt weg, der Anbieter
 * sucht dann automatisch, die übrigen wirken. Geschrieben wird nur der eine Schlüssel, der Rest der Datei bleibt.
 */
import * as v from 'valibot'
import { executableFile } from '../provider-settings'
import { stripVTControlCharacters } from '../terminal/vt-control'
import { asObject, isRecord } from '../util/as-object'
import { CLI_PROVIDERS, type CliProviderId, type ProgramProvider } from './providers'

/** Die Anbieter mit eigenem Programm, in der Folge der Tabelle. */
export const isProgramProvider = (id: string): id is ProgramProvider =>
  Object.hasOwn(CLI_PROVIDERS, id) && CLI_PROVIDERS[id as CliProviderId].program !== undefined
export const PROGRAM_PROVIDERS: readonly ProgramProvider[] = Object.keys(CLI_PROVIDERS).filter(isProgramProvider)
export type ChosenPrograms = Partial<Record<ProgramProvider, string>>

/** Ein Eintrag, der nicht wirkt; ohne Pfad, das Protokoll nennt nur Anbieter und Grund. */
interface InvalidProgram {
  provider?: ProgramProvider
  reason: 'shape' | 'unknown-program'
}

/** Liest den Inhalt der Datei (ohne `version`); `undefined` heißt: keine Datei. */
export function readCliCallFile(value: unknown): { programs: ChosenPrograms; invalid: InvalidProgram[] } {
  const programs: ChosenPrograms = {}
  const invalid: InvalidProgram[] = []
  const stored = asObject(value)['programs']
  if (stored === undefined) return { programs, invalid }
  if (!isRecord(stored)) return { programs, invalid: [{ reason: 'shape' }] }
  for (const [key, file] of Object.entries(stored)) {
    if (!isProgramProvider(key)) invalid.push({ reason: 'unknown-program' })
    else if (v.is(executableFile, file)) programs[key] = file
    else invalid.push({ provider: key, reason: 'shape' })
  }
  return { programs, invalid }
}

/** Der Inhalt mit gewähltem Pfad für `provider`; `undefined` kehrt zur automatischen Suche zurück. */
export function withProgram(
  content: unknown,
  provider: ProgramProvider,
  file: string | undefined
): Record<string, unknown> {
  const { programs, ...rest } = asObject(content)
  const { [provider]: _old, ...others } = asObject(programs)
  const next = file === undefined ? others : { ...others, [provider]: file }
  return Object.keys(next).length ? { ...rest, programs: next } : rest
}

/** Eine Ausgabe ohne Farben und ohne Zwischenstände eines Spinners; ein Zeilenende von Windows ist keiner. */
export const plainOutput = (output: string): string =>
  stripVTControlCharacters(output)
    .split(/\r*\n/)
    .map((line) => line.replace(/\r+$/, ''))
    .map((line) => line.slice(line.lastIndexOf('\r') + 1))
    .join('\n')
    .trim()

/** Ob `version` mindestens `least` ist, Stelle für Stelle; eine fehlende Stelle zählt als 0. */
function atLeast(version: string, least: string): boolean {
  const own = version.split('.').map(Number)
  const wanted = least.split('.').map(Number)
  const at = wanted.findIndex((part, index) => part !== (own[index] ?? 0))
  return at < 0 || (own[at] ?? 0) > wanted[at]!
}

/**
 * Die Version aus der Ausgabe von `--version` und ob Minimap sie nimmt (`version` und `minVersion` der Tabelle);
 * `undefined`: nicht das Programm des Anbieters.
 */
export function programRelease(
  provider: ProgramProvider,
  output: string
): { version: string; supported: boolean } | undefined {
  const { version: pattern, minVersion } = CLI_PROVIDERS[provider].program
  const version = pattern.exec(plainOutput(output))?.[1]
  return version === undefined ? undefined : { version, supported: !minVersion || atLeast(version, minVersion) }
}
