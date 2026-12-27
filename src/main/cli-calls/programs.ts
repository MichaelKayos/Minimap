/**
 * Die eine Programmsuche je Anbieter (cli-aufrufe/07, ADR 0045): ein gewählter Pfad aus `userData/cli-calls.json`
 * überspringt die Suche und gilt nur mit passender Version (`programRelease`), sonst sucht der Port automatisch.
 * „Zurücksetzen“ nimmt den Pfad weg. Den Pfad liefert nur der Dateidialog des Fensters; die Seite nennt nie einen.
 *
 * Lesen, Merken, Melden und Schreiben macht der eine Stand der Datei (`store.ts`, cli-aufrufe/56), den die Abweichungen
 * teilen; ein ungültiger Eintrag steht ohne Pfad im Protokoll, und der Anbieter sucht automatisch. Version und Hilfe
 * fragt der Port einmal je Stand der Datei und höchstens `ANSWER_AGE_MS` lang: Die Statusabfrage von Claude fragt alle
 * zwei Sekunden, aber ein Umschalter (Volta, asdf, mise) startet hinter einer gleichen Datei ein anderes Programm. Der
 * gewählte Pfad steht nur hier (cli-aufrufe/48); der Port ist eine reine Abfrage.
 *
 * Migration: Der Pfad der Codex-Terminals (`file` in `provider-settings.json`) wird beim ersten Lesen
 * `programs.codex`; erst wenn das geschrieben ist, fällt der alte Schlüssel weg. Lässt sich `cli-calls.json` nicht
 * schreiben (neuere Fassung), wirkt der alte Pfad weiter.
 */
import * as v from 'valibot'
import { cliCallPath } from '../../shared/cli-calls/catalog'
import {
  isProgramProvider,
  plainOutput,
  programRelease,
  withProgram,
  type ChosenPrograms
} from '../../shared/cli-calls/overrides'
import { helpCallOf } from '../../shared/cli-calls/probe'
import { CLI_PROVIDERS, type ProgramProvider } from '../../shared/cli-calls/providers'
import type { Refused } from '../../shared/file-problem'
import { executableFile } from '../../shared/provider-settings'
import type {
  AgentPrograms,
  CallPrograms,
  FoundProgram,
  ProgramReason,
  ProgramSearch,
  ProgramVersion
} from '../ports/agent-cli'
import type { CallFiles } from '../ports/call-files'
import type { StoredOverrides } from '../../shared/cli-calls/types'
import { storedPart, type Saved } from '../stored-file'
import type { CliCallStore } from './store'

type Located = FoundProgram | Refused<ProgramReason>
/** Was die Probe `--version` über ein Programm mit eigener Datei sagt. */
type Checked = Exclude<ProgramVersion, Refused<'unsupported'>>

const missing = { reason: 'program-missing' } as const
const incompatible = { reason: 'program-incompatible' } as const

/** Ohne ein einziges Flag ist eine Ausgabe keine Hilfe; sonst wäre jedes Zusatzargument unbekannt. */
const isHelp = (output: string) => /(^|\s)--?[A-Za-z]/.test(plainOutput(output))

/** Eine Probe und welche Ausgabe gilt; eine andere zählt als gescheitert. */
interface Probe {
  /** Der Aufruf des Wegs der Proben; gleiche Aufrufe teilen sich eine Antwort. */
  call: string
  /** Der Weg, für den die Hilfe gefragt ist; ohne ihn die Version. */
  helpFor?: string
  valid(output: string): boolean
}
/** So lange gilt eine gemerkte Antwort, ab der Frage gerechnet. */
const ANSWER_AGE_MS = 5 * 60_000

/** Eine Antwort einer Probe, auch eine laufende. */
interface Answer {
  asked: Promise<string | undefined>
  at: number
}

const versionProbe: Probe = { call: 'version', valid: (output) => output.trim() !== '' }

/** Was die Antwort auf `--version` über das Programm `file` sagt. */
function releaseOf(provider: ProgramProvider, file: string, answer: string | undefined): Checked {
  if (answer === undefined) return { reason: 'unanswered', file }
  const release = programRelease(provider, answer)
  if (!release) return { ...incompatible, file }
  return release.supported ? { file, version: release.version } : { ...incompatible, file, version: release.version }
}

/** Für einen Startdienst ohne Programmsuche: jedes Programm fehlt, und es gibt nichts zu prüfen. */
export const noPrograms: CallPrograms = {
  locate: async () => missing,
  chosen: () => undefined,
  version: async () => missing,
  help: async () => undefined
}

export function createProgramLookup({
  store,
  legacyCodex,
  programs,
  stored = () => ({})
}: {
  /** Der Stand von `cli-calls.json`, derselbe wie für die Abweichungen. */
  store: CliCallStore
  legacyCodex: CallFiles['legacyCodex']
  programs: AgentPrograms
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08): Die Probe `--version` nimmt die ihres Wegs. */
  stored?: StoredOverrides
}) {
  /** Die Antworten je Anbieter, darin je Aufruf, Stand der Datei und Abweichungen; auch laufende, nie gescheiterte. */
  const answers = new Map<ProgramProvider, Map<string, Answer>>()

  function answersOf(provider: ProgramProvider): Map<string, Answer> {
    const known = answers.get(provider) ?? new Map<string, Answer>()
    answers.set(provider, known)
    return known
  }

  /** Der Pfad der Codex-Terminals aus der Zeit vor `cli-calls.json`. */
  function legacyPath(): string | undefined {
    const file = legacyCodex.read()
    return v.is(executableFile, file) ? file : undefined
  }

  /** Speichert den Pfad eines Anbieters; `undefined` nimmt ihn weg. */
  const choose = (provider: ProgramProvider, file: string | undefined): Saved =>
    store.write((content) => withProgram(content, provider, file))

  /** Zieht den alten Pfad um; bleibt er stehen, gilt er weiter. Ein schon gewählter geht vor. */
  function migrated(programs: ChosenPrograms): ChosenPrograms {
    const legacy = legacyPath()
    if (!legacy) return programs
    const kept = programs.codex !== undefined || 'saved' in choose('codex', legacy)
    if (kept) legacyCodex.clear()
    return { codex: legacy, ...programs }
  }

  const current = storedPart(store, { select: (state) => state.programs, migrate: migrated, fallback: {} })

  /**
   * Eine Probe beim Programm: bei gleichem Stand der Datei und gleichen Abweichungen die gemerkte Ausgabe, höchstens
   * `ANSWER_AGE_MS` alt.
   * `undefined`: Es gibt die Datei nicht, oder die Probe lief nicht durch; das nächste Mal fragt sie neu.
   */
  async function output(provider: ProgramProvider, file: string, probe: Probe): Promise<string | undefined> {
    const identity = await programs.identity(file)
    if (identity === undefined) return undefined
    const overrides = stored(CLI_PROVIDERS[provider].program.probe)
    const key = JSON.stringify([probe.call, identity, overrides])
    const known = answersOf(provider)
    const last = known.get(key)
    if (last && Date.now() - last.at < ANSWER_AGE_MS) return last.asked
    const run =
      probe.helpFor === undefined
        ? programs.version(provider, file, overrides)
        : programs.help(provider, file, probe.helpFor, overrides)
    const asked = run.then(
      (text) => (text !== undefined && probe.valid(text) ? text : undefined),
      () => undefined
    )
    known.set(key, { asked, at: Date.now() })
    const answer = await asked
    // Nur die eigene: Dazwischen kann eine neuere Frage hier stehen.
    if (answer === undefined && known.get(key)?.asked === asked) known.delete(key)
    return answer
  }

  /** Ein gewählter Pfad: Gibt es die Datei, und passt ihre Version zum Anbieter? */
  async function check(provider: ProgramProvider, file: string): Promise<Checked> {
    if (!v.is(executableFile, file)) return incompatible
    if ((await programs.identity(file)) === undefined) return missing
    return releaseOf(provider, file, await output(provider, file, versionProbe))
  }

  const find = async (provider: ProgramProvider, search?: ProgramSearch): Promise<Located> =>
    (await (search ? programs.find(provider, search) : programs.find(provider))) ?? missing

  /**
   * Das Programm des Anbieters für jeden seiner Wege: gewählt und geprüft, sonst automatisch gefunden. `fresh` sucht
   * auch neben einem gewählten Pfad neu, denn Claude startet ihn mit den Variablen der Login-Shell (ADR 0007), und
   * vergisst die Antworten der Proben. Ein gewähltes, das gerade nicht antwortet, bleibt das gewählte: Der Start
   * versucht genau dieses, nie ein anderes.
   */
  async function locate(provider: ProgramProvider, search?: ProgramSearch): Promise<Located> {
    if (search?.fresh) answers.delete(provider)
    const file = current()[provider]
    if (!file) return find(provider, search)
    if (search?.fresh) await find(provider, search).catch(() => undefined)
    const found = await check(provider, file)
    return 'reason' in found && found.reason !== 'unanswered' ? { reason: found.reason } : { file }
  }

  return {
    locate,
    async version(provider: ProgramProvider): Promise<ProgramVersion> {
      const chosen = current()[provider]
      if (chosen) return check(provider, chosen)
      const located = await find(provider)
      if ('reason' in located) return located
      const { file, shell } = located
      if (shell !== undefined) return { reason: 'unsupported', file }
      return releaseOf(provider, file, await output(provider, file, versionProbe))
    },
    /** Minimaps eigene Wege fragen keine Hilfe, ein Alias der Login-Shell gibt keine (ADR 0007). */
    async help(path: string): Promise<string | undefined> {
      const provider = cliCallPath(path)?.provider
      if (!provider || !isProgramProvider(provider)) return undefined
      const located = await locate(provider).catch(() => missing)
      if ('reason' in located || located.shell !== undefined) return undefined
      // Codex hat eine Hilfe je Unterbefehl (Q14), die übrigen Anbieter eine für alle Wege.
      const call = helpCallOf(provider, path)
      const answer = await output(provider, located.file, { call, helpFor: path, valid: isHelp })
      return answer === undefined ? undefined : plainOutput(answer)
    },
    /** Der gewählte Pfad; `undefined`: automatisch. */
    chosen: (provider: ProgramProvider): string | undefined => current()[provider],
    /** Prüft den Pfad aus dem Dateidialog neu und speichert ihn nur, wenn das Programm antwortet und passt. */
    async choose(
      provider: ProgramProvider,
      file: string
    ): Promise<{ file: string } | Refused<ProgramReason | 'unanswered' | 'unsaved'>> {
      answers.delete(provider)
      const result = await check(provider, file)
      if ('reason' in result) return { reason: result.reason }
      const saved = choose(provider, file)
      return 'reason' in saved ? saved : { file }
    },
    /** Zurück zur automatischen Suche. */
    async reset(provider: ProgramProvider): Promise<Saved> {
      const saved = choose(provider, undefined)
      if ('reason' in saved) return saved
      if (provider === 'codex') legacyCodex.clear()
      answers.delete(provider)
      await programs.find(provider, { fresh: true })
      return saved
    }
  }
}

export type ProgramLookup = ReturnType<typeof createProgramLookup>
