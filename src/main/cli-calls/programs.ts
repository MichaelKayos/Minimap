/**
 * Die eine Programmsuche je Anbieter (cli-aufrufe/07, ADR 0045): ein gewählter Pfad aus `userData/cli-calls.json`
 * überspringt die Suche und gilt nur mit passender Version (`programVersion`), sonst sucht der Port automatisch.
 * „Zurücksetzen“ nimmt den Pfad weg. Den Pfad liefert nur der Dateidialog des Fensters; die Seite nennt nie einen.
 *
 * Gelesen wird erst, wenn jemand fragt, und dann einmal, wie die Prompttexte (`prompts/index.ts`). Ist die Datei kaputt,
 * von einer neueren Fassung oder ein Eintrag ungültig, sucht der Anbieter automatisch, und das Protokoll sagt es als
 * `cli-calls.invalid`, ohne Pfad. Die Version prüft der Port einmal je Stand der Datei: Die Statusabfrage von Claude
 * fragt alle zwei Sekunden.
 *
 * Migration: Der Pfad der Codex-Terminals (`file` in `provider-settings.json`) wird beim ersten Lesen
 * `programs.codex`; erst wenn das geschrieben ist, fällt der alte Schlüssel weg. Lässt sich `cli-calls.json` nicht
 * schreiben (neuere Fassung), wirkt der alte Pfad weiter.
 */
import * as v from 'valibot'
import { cliCallPath } from '../../shared/cli-calls/catalog'
import {
  PROBE_PATHS,
  programVersion,
  readCliCallFile,
  withProgram,
  type ChosenPrograms,
  type ProgramProvider
} from '../../shared/cli-calls/overrides'
import type { Refused } from '../../shared/file-problem'
import { executableFile } from '../../shared/provider-settings'
import type { AgentPrograms, FoundProgram, ProgramReason } from '../ports/agent-cli'
import type { CallFiles } from '../ports/call-files'
import type { Logger } from '../ports/logger'
import type { PathOverrides, StoredOverrides } from '../../shared/cli-calls/types'

type Located = FoundProgram | Refused<ProgramReason>
type Saved = { saved: true } | Refused<'unsaved'>

const missing = { reason: 'program-missing' } as const
const incompatible = { reason: 'program-incompatible' } as const
const unsaved = { reason: 'unsaved' } as const

/** Ohne ein einziges Flag ist eine Ausgabe keine Hilfe; sonst wäre jedes Zusatzargument unbekannt. */
const isHelp = (output: string) => /(^|\s)--?[A-Za-z]/.test(output)

export function createProgramLookup({
  files,
  programs,
  log,
  stored = () => ({})
}: {
  files: Pick<CallFiles, 'cliCalls' | 'legacyCodex'>
  programs: AgentPrograms
  log: Pick<Logger, 'info' | 'warn'>
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08): Die Probe `--version` nimmt die ihres Wegs. */
  stored?: StoredOverrides
}) {
  let chosen: ChosenPrograms | undefined
  /** Geprüfte Stände je Anbieter und Datei: passend oder nicht. */
  const checked = new Map<string, boolean>()

  /** Der Pfad der Codex-Terminals aus der Zeit vor `cli-calls.json`. */
  function legacyCodex(): string | undefined {
    const file = files.legacyCodex.read()
    return v.is(executableFile, file) ? file : undefined
  }

  function write(change: (content: unknown) => Record<string, unknown>): boolean {
    let written = false
    try {
      files.cliCalls.update((content) => {
        written = true
        return change(content)
      })
    } catch {
      written = false
    }
    chosen = undefined
    return written
  }

  /** Zieht den alten Pfad um; bleibt er stehen, gilt er weiter. */
  function migrated(programs: ChosenPrograms): ChosenPrograms {
    const legacy = legacyCodex()
    if (!legacy) return programs
    if (!programs.codex && !write((content) => withProgram(content, 'codex', legacy)))
      return { ...programs, codex: legacy }
    files.legacyCodex.clear()
    return programs.codex ? programs : { ...programs, codex: legacy }
  }

  function load(): ChosenPrograms {
    const stored = files.cliCalls.read()
    if (!stored.ok && stored.reason === 'io') {
      log.warn('cli-calls.read', { reason: stored.reason })
      return {}
    }
    if (!stored.ok) log.info('cli-calls.invalid', { reason: stored.reason })
    const read = stored.ok ? readCliCallFile(stored.value) : { programs: {}, invalid: [] }
    for (const invalid of read.invalid) log.info('cli-calls.invalid', { ...invalid })
    try {
      chosen = migrated(read.programs)
    } catch {
      chosen = read.programs
    }
    return chosen
  }

  const current = (): ChosenPrograms => chosen ?? load()

  /** Gibt es die Datei, und passt ihre Version zum Anbieter? Einmal je Stand der Datei. */
  async function check(provider: ProgramProvider, file: string): Promise<Located> {
    if (!v.is(executableFile, file)) return incompatible
    const identity = await programs.identity(file)
    if (identity === undefined) return missing
    const overrides = stored(PROBE_PATHS[provider])
    const key = JSON.stringify([provider, identity, overrides])
    let fits = checked.get(key)
    if (fits === undefined) {
      const output = await programs.version(provider, file, overrides).catch(() => undefined)
      fits = output !== undefined && programVersion(provider, output) !== undefined
      // Lief das Programm nicht (etwa eine Zeitüberschreitung beim Start), fragt der nächste Aufruf neu.
      if (output !== undefined) checked.set(key, fits)
    }
    return fits ? { file } : incompatible
  }

  /** Mit dem geprüften Pfad an den Port: Claude startet danach mit ihm. */
  async function take(provider: ProgramProvider, file: string): Promise<Located> {
    const result = await check(provider, file)
    if ('reason' in result) return result
    return (await programs.find(provider, file)) ?? missing
  }

  /** Das Programm des Anbieters für jeden seiner Wege: gewählt und geprüft, sonst automatisch gefunden. */
  async function locate(provider: ProgramProvider): Promise<Located> {
    const file = current()[provider]
    if (file) return take(provider, file)
    return (await programs.find(provider)) ?? missing
  }

  /** Die Ausgaben der Proben für den Teil „Aufruf“ je Programm, Stand der Datei und Abweichungen der Probe. */
  const probed = new Map<string, string>()

  /**
   * Eine Probe beim Programm des Anbieters, gemerkt, solange Datei und Abweichungen gleich sind; eine Ausgabe, die
   * `valid` nicht nimmt (etwa eine Hilfe ohne Flag), fragt das nächste Mal neu.
   */
  async function probe(
    provider: ProgramProvider,
    kind: string,
    run: (file: string, overrides: PathOverrides) => Promise<string | undefined>,
    valid: (output: string) => boolean = () => true
  ): Promise<string | undefined> {
    const located = await locate(provider)
    if ('reason' in located) return undefined
    const overrides = stored(PROBE_PATHS[provider])
    const key = JSON.stringify([provider, kind, (await programs.identity(located.file)) ?? located.file, overrides])
    const known = probed.get(key)
    if (known !== undefined) return known
    const output = await run(located.file, overrides).catch(() => undefined)
    if (output === undefined || !valid(output)) return undefined
    probed.set(key, output)
    return output
  }

  return {
    locate,
    /** Die Version des Programms (cli-aufrufe/10); `undefined` ohne Programm oder lesbare Ausgabe. */
    async version(provider: ProgramProvider): Promise<string | undefined> {
      const output = await probe(provider, 'version', (file, overrides) => programs.version(provider, file, overrides))
      return output === undefined ? undefined : programVersion(provider, output)
    },
    /**
     * Die Hilfe der CLI für einen Weg (cli-aufrufe/10, Q9), gegen die der Start seine Zusatzargumente prüft;
     * `undefined`: nicht lesbar, also „nicht prüfbar“. Minimaps eigene Wege fragen keine.
     */
    async help(path: string): Promise<string | undefined> {
      const provider = cliCallPath(path)?.provider
      const read = programs.help
      if (!provider || provider === 'minimap' || !read) return undefined
      return probe(provider, path, (file, overrides) => read(provider, file, path, overrides), isHelp)
    },
    /** Der gewählte Pfad; `undefined`: automatisch. */
    chosen: (provider: ProgramProvider): string | undefined => current()[provider],
    /** Prüft den Pfad aus dem Dateidialog und speichert ihn nur, wenn er passt. */
    async choose(provider: ProgramProvider, file: string): Promise<Located | Refused<'unsaved'>> {
      const result = await check(provider, file)
      if ('reason' in result) return result
      if (!write((content) => withProgram(content, provider, file))) return unsaved
      return take(provider, file)
    },
    /** Zurück zur automatischen Suche. */
    async reset(provider: ProgramProvider): Promise<Saved> {
      if (!write((content) => withProgram(content, provider, undefined))) return unsaved
      if (provider === 'codex') files.legacyCodex.clear()
      await programs.find(provider)
      return { saved: true }
    }
  }
}

export type ProgramLookup = ReturnType<typeof createProgramLookup>
