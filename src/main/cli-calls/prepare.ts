/**
 * Bereitet einen Aufruf vor, für jeden Anbieter und jeden Weg gleich (cli-aufrufe/52, ADR 0045): gespeicherte
 * Abweichungen, Kontext der Vorlagenvariablen, Prüfung der Zusatzargumente gegen die Hilfe, Zusammensetzen, Programm
 * und Umgebung. Adapter starten nur das Ergebnis; ein Grund startet nichts.
 *
 * Die Umgebung entsteht aus vier Schichten, die spätere gewinnt: die Grundumgebung der Plattform
 * (`HostPlatform.agentEnvironment`, unter macOS und Linux die der Login-Shell), von der ein Weg erbt, was sein Eintrag
 * `*` nennt; die Variablen des Worktrees; die Zusatzvariablen des Nutzers; die Protokollvariablen, die Minimap selbst
 * braucht (die drei letzten schichtet `composeCall`). Bei Claude legt die Plattform ihre Umgebung erst beim Start
 * darunter: Sie löst sie zusammen mit dem Programm auf (ADR 0007), und `environment` nennt nur die übrigen Schichten.
 * Unter Windows gewinnt die spätere auch bei anderer Schreibung des Namens (`layeredVariables`).
 *
 * Das Programm nennt die Programmsuche (cli-aufrufe/48). Bei Claude steht nur ein gewähltes im Aufruf; sonst nimmt die
 * Plattform das gemerkte, das auch ein Alias der Login-Shell sein kann.
 */
import { cliCallPath } from '../../shared/cli-calls/catalog'
import { composeCall } from '../../shared/cli-calls/compose'
import { launchEnvironment } from '../../shared/cli-calls/environment'
import { isProgramProvider } from '../../shared/cli-calls/overrides'
import { withProfileSource } from '../../shared/cli-calls/profile-overrides'
import { CLI_PROVIDERS, type ProgramProvider } from '../../shared/cli-calls/providers'
import { withGitTemplate, type ReadBranches } from '../../shared/cli-calls/template'
import type { CallPath, CallPlan, PerCall, PathOverrides, StoredOverrides } from '../../shared/cli-calls/types'
import type { Refused } from '../../shared/file-problem'
import type { CallPrograms, CliCalls, ProgramReason } from '../ports/agent-cli'
import type { HostPlatform } from '../ports/host-platform'

/** Was die Vorbereitung von der Plattform braucht: das System für Wege mit `systems` und die Grundumgebung. */
export type CallPlatform = Pick<HostPlatform, 'id' | 'agentEnvironment'>

interface PreparationParts {
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08), je Aufruf neu gefragt. */
  stored?: StoredOverrides | undefined
  /** Branch und Basis des Startordners für Vorlagenvariablen in den Zusätzen (cli-aufrufe/35, Q26). */
  branches?: ReadBranches | undefined
  programs: CallPrograms
  /** Ohne Plattform gibt es keine Grundumgebung und keinen Weg mit `systems`. */
  platform?: CallPlatform | undefined
}

/** Die Plattform löst Programm und Grundumgebung beim Start zusammen auf (Claude, ADR 0007). */
const byPlatform = (provider: ProgramProvider) => CLI_PROVIDERS[provider].program.search === 'platform'

export type CallPreparation = Pick<CliCalls, 'programs' | 'overrides' | 'prepare'>

export function callPreparation({
  stored: given = () => ({}),
  branches,
  programs,
  platform
}: PreparationParts): CallPreparation {
  // Die Abweichungen der Profile eines Wegs mit `profilesFrom` kommen von jenem Weg (Q44).
  const stored: StoredOverrides = (path) => withProfileSource(path, given)

  /** Der Aufruf mit dem Kontext der Vorlagenvariablen und der Hilfe, wenn der Weg Zusatzargumente hat (Q9). */
  async function completed(path: string, given: PerCall, overrides: PathOverrides, cwd: string | undefined) {
    const request = await withGitTemplate(path, given, overrides, cwd, branches)
    if (request.help !== undefined || !overrides.extra?.length || cliCallPath(path)?.unchecked) return request
    const help = await programs.help(path).catch(() => undefined)
    return help === undefined ? request : { ...request, help }
  }

  /** Die Abweichungen des Wegs; nennt der Aufruf einen anderen Weg (`variablesOf`), mit dessen Zusatzvariablen. */
  function overridesFor(path: string, { variablesOf }: PerCall): PathOverrides {
    return variablesOf === undefined ? stored(path) : { ...stored(path), env: stored(variablesOf).env ?? [] }
  }

  /** Das Programm eines Anbieters; leer für Claude ohne Wahl und für Minimaps eigene Prozesse. */
  async function programOf(provider: CallPath['provider']): Promise<{ program?: string } | Refused<ProgramReason>> {
    if (!isProgramProvider(provider) || (byPlatform(provider) && programs.chosen(provider) === undefined)) return {}
    const found = await programs.locate(provider)
    return 'reason' in found ? found : { program: found.file }
  }

  /** Die Grundumgebung, von der ein Weg erbt; Claude und Minimaps eigene Prozesse bekommen sie erst beim Start. */
  async function baseOf({ provider, mode }: CallPlan) {
    if (!isProgramProvider(provider) || byPlatform(provider)) return {}
    return (await platform?.agentEnvironment(mode === 'terminal')) ?? {}
  }

  return {
    programs,
    overrides: stored,
    async prepare(path, given, cwd) {
      if (!cliCallPath(path)) return { reason: 'path-unsupported' }
      const overrides = overridesFor(path, given)
      const perCall = await completed(path, given, overrides, cwd)
      const system = platform && platform.id + '-' + process.arch
      const plan = composeCall(path, overrides, { ...perCall, ...(system && { system }) })
      if ('reason' in plan) return plan
      const program = await programOf(plan.provider)
      if ('reason' in program) return program
      const environment = launchEnvironment(plan, await baseOf(plan), platform?.id === 'win32')
      return { ...plan, ...program, environment }
    }
  }
}
