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

/** Die Anbieter mit eigenem Programm; Minimaps eigene Prozesse starten die App selbst. */
const PROGRAM_PROVIDERS = ['claude', 'codex', 'antigravity'] as const
export type ProgramProvider = (typeof PROGRAM_PROVIDERS)[number]
export type ChosenPrograms = Partial<Record<ProgramProvider, string>>
/** Der Weg der Proben je Anbieter, etwa für `--version` der Programmsuche. */
export const PROBE_PATHS: Readonly<Record<ProgramProvider, string>> = {
  claude: 'claude.probe',
  codex: 'codex.probe',
  antigravity: 'antigravity.probe'
}

/** Ein Eintrag, der nicht wirkt; ohne Pfad, das Protokoll nennt nur Anbieter und Grund. */
interface InvalidProgram {
  provider?: ProgramProvider
  reason: 'shape' | 'unknown-program'
}

const isProvider = (key: string): key is ProgramProvider => (PROGRAM_PROVIDERS as readonly string[]).includes(key)

/** Liest den Inhalt der Datei (ohne `version`); `undefined` heißt: keine Datei. */
export function readCliCallFile(value: unknown): { programs: ChosenPrograms; invalid: InvalidProgram[] } {
  const programs: ChosenPrograms = {}
  const invalid: InvalidProgram[] = []
  const stored = asObject(value)['programs']
  if (stored === undefined) return { programs, invalid }
  if (!isRecord(stored)) return { programs, invalid: [{ reason: 'shape' }] }
  for (const [key, file] of Object.entries(stored)) {
    if (!isProvider(key)) invalid.push({ reason: 'unknown-program' })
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

/** Codex ab 0.175 wie der App Server (`codex/process.ts`). */
const codexSupported = (major: number, minor: number) => major > 0 || minor >= 175

/**
 * Die Version aus der Ausgabe von `--version`, wenn sie zum Anbieter passt; sonst `undefined` (`program-incompatible`).
 * Claude nennt sich in der Ausgabe, Codex heißt `codex-cli`; `agy` nennt eine Nummer als erstes Wort.
 */
export function programVersion(provider: ProgramProvider, output: string): string | undefined {
  // Wie `agy` selbst gelesen wird (`gemini-provider/cli.ts`): ohne Farben und ohne Zwischenstände eines Spinners.
  const text = stripVTControlCharacters(output)
    .split('\n')
    .map((line) => line.slice(line.lastIndexOf('\r') + 1))
    .join('\n')
    .trim()
  if (provider === 'claude') return /^(\d+\.\d+\.\d+) \(Claude Code\)/.exec(text)?.[1]
  if (provider === 'antigravity') return /^(?:agy\s+)?v?(\d+\.\d+(?:\.\d+)?)\b/i.exec(text)?.[1]
  const version = /^codex-cli (\d{1,5})\.(\d{1,5})\.(\d{1,5})$/.exec(text)
  if (!version) return undefined
  return codexSupported(Number(version[1]), Number(version[2])) ? version.slice(1).join('.') : undefined
}
