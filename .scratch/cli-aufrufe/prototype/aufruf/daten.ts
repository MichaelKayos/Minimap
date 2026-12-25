/**
 * Der Hauptprozess der CLI-Aufrufe im Clickdummy (cli-aufrufe/09): beantwortet `cliCalls.preview`, `setOverride` und
 * `resetOverride` über den falschen Transport aus Abweichungen im Speicher, mit den echten reinen Funktionen aus
 * `src/shared/cli-calls/` (Zusammensetzung, Vorschau, Abbildung der Profile, Prüfung beim Speichern) und meldet jede
 * Änderung als `cliCalls.changed`, wie `main/cli-calls/overrides.ts` ohne die Datei. Dazu Programm und Hilfe je
 * Anbieter (`programm.ts`), die der Vertrag noch nicht hat. Ein Zustand des Panels setzt alles über `apply`.
 */
import { contract } from '@src/shared/contract'
import { entryProblem, extraProblems, variableProblem } from '@src/shared/cli-calls/compose'
import { previewCall } from '@src/shared/cli-calls/preview'
import { profileEntryProblem } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { previewTemplate } from '@src/shared/cli-calls/template'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import type { CliProviderId, ProgramProvider } from '@src/shared/cli-calls/providers'
import {
  pathsOf as providerPaths,
  withEntry,
  withoutProfile,
  withProfileEntry,
  type StoredPaths
} from '@src/shared/cli-calls/stored'
import type { CallValue, CliCallReason, ExtraVariable, PathOverrides, ProfileId } from '@src/shared/cli-calls/types'
import { environmentContext } from '@src/shared/template-variables/environment'
import type { SampleTransport } from '@clickdummy/workbench'
import type { WriteEntry } from '@clickdummy/write-log'
import { PROGRAM_PROVIDERS } from '@src/shared/cli-calls/overrides'
import { pathsOf } from './call-view'
import { programActions, programs, type ProgramView } from './programm'

type Change =
  | { part: 'entry'; entry: string; value: CallValue }
  | { part: 'extra'; args: readonly string[] }
  | { part: 'env'; variables: readonly ExtraVariable[] }
  | { part: 'profile'; profile: ProfileId; entry: string; value: CallValue; shell?: boolean | undefined }

type Reset =
  | { scope: 'entry'; path: string; entry: string }
  | { scope: 'profile-entry'; path: string; profile: ProfileId; entry: string; shell?: boolean | undefined }
  | { scope: 'profile'; path: string; profile: ProfileId }
  | { scope: 'extra' | 'env' | 'profiles' | 'path'; path: string }
  | { scope: 'provider'; provider: CliProviderId }

/** Die Umgebung der Beispieldaten (`npm run dev:web`). */
const ENVIRONMENT = '/Users/lea/code/nordlicht'

/** Wie `changeProblem` im Hauptprozess: derselbe Grund wie beim Lesen; ein unbekannter Eintrag ist ungültig. */
function problemOf(path: string, change: Change): CliCallReason | undefined {
  if (change.part === 'entry' || change.part === 'profile') {
    const problem =
      change.part === 'entry'
        ? entryProblem(path, change.entry, change.value)
        : profileEntryProblem(path, change.profile, change.entry, change.value, change.shell)
    return problem === 'unknown' ? 'value-invalid' : problem
  }
  if (change.part === 'extra') return extraProblems(path, change.args).find((reason) => reason !== undefined)
  return change.variables.map(variableProblem).find((reason) => reason !== undefined)
}

function changed(current: PathOverrides | undefined, change: Change): PathOverrides {
  if (change.part === 'entry') return withEntry(current, change.entry, change.value)
  if (change.part === 'extra') return { ...current, extra: change.args }
  if (change.part === 'profile')
    return withProfileEntry(current, change.profile, change.entry, change.value, change.shell)
  return { ...current, env: change.variables }
}

function resetPaths(paths: StoredPaths, target: Reset): Record<string, PathOverrides | undefined> {
  if (target.scope === 'provider') return Object.fromEntries(providerPaths(target.provider).map((id) => [id, undefined]))
  const current = paths[target.path]
  if (target.scope === 'path') return { [target.path]: undefined }
  if (target.scope === 'entry') return { [target.path]: withEntry(current, target.entry, undefined) }
  if (target.scope === 'profile-entry')
    return { [target.path]: withProfileEntry(current, target.profile, target.entry, undefined, target.shell) }
  if (target.scope === 'profile') return { [target.path]: withoutProfile(current, target.profile) }
  return { [target.path]: { ...current, [target.scope]: undefined } }
}

/** Als einfache Daten für den Vertrag (ohne `readonly`, ohne leere Teile). */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** Die Hilfe einer CLI: alle Flags ihrer Wege im Katalog und ein paar, die Minimap nicht setzt. */
function helpOf(provider: ProgramProvider): string {
  const own = pathsOf(provider).flatMap((path) =>
    path.entries.flatMap((entry) => (entry.kind === 'flag' ? [entry.help || entry.name] : []))
  )
  const more = {
    claude: ['--add-dir', '--append-system-prompt', '--debug', '--fallback-model', '--max-turns'],
    codex: ['-c', '--config', '--profile', '--sandbox', '--oss'],
    antigravity: ['--sandbox', '--add-dir', '--yolo']
  }
  return [...own, ...more[provider]].join('\n')
}

/** Programme, wie die Suche sie fände: je System des Hashs. */
function foundPrograms(host: string): Record<ProgramProvider, ProgramView> {
  const windows = host === 'win32'
  return {
    claude: {
      state: 'ready',
      file: windows ? 'C:\\Users\\lea\\.local\\bin\\claude.exe' : '/Users/lea/.local/bin/claude',
      version: '2.1.352',
      help: helpOf('claude')
    },
    codex: {
      state: 'ready',
      file: windows ? 'C:\\Users\\lea\\AppData\\Roaming\\npm\\codex.cmd' : '/opt/homebrew/bin/codex',
      version: '0.178.0',
      help: helpOf('codex')
    },
    antigravity: {
      state: 'ready',
      file: windows ? 'C:\\Users\\lea\\.gemini\\antigravity-cli\\bin\\agy.exe' : '/Users/lea/.gemini/antigravity-cli/bin/agy',
      version: '1.4.2',
      help: helpOf('antigravity')
    }
  }
}

/** Was der Dateidialog liefert: ein Pfad neben dem gefundenen. */
const pickedFile = (host: string, provider: ProgramProvider) =>
  host === 'win32'
    ? `D:\\Werkzeuge\\${provider}\\${provider === 'antigravity' ? 'agy' : provider}.exe`
    : `/usr/local/bin/${provider === 'antigravity' ? 'agy' : provider}`

/** Ein Zustand des Panels: Abweichungen und Programme, wie ein Wechsel im Hauptprozess. */
export interface DataScenario {
  stored?: StoredPaths
  programs?: Partial<Record<ProgramProvider, Partial<ProgramView> & { unreadableHelp?: true }>>
}

export function installCliCalls(sample: SampleTransport, options: { host: string; record: (entry: WriteEntry) => void }) {
  let paths: StoredPaths = {}
  const changedPaths = (ids: readonly string[]) => sample.emit(contract.cliCalls.changed, { paths: [...ids] })

  sample.answer(contract.cliCalls.preview, ({ path, profile, shell }) => {
    const overrides = paths[path] ?? {}
    const app = { date: new Date().toISOString().slice(0, 10), language: 'de' as const }
    // Wie die Route: auf jedem Weg (cli-aufrufe/35, Q26).
    const template = previewTemplate(environmentContext(ENVIRONMENT), app)
    const preview = previewCall(path, overrides, profile && { id: profile, shell }, template)
    if ('reason' in preview) return preview
    // Einfache Daten wie `plain` und `plainProfiles` der Route im Hauptprozess; geheime Werte nur als gesetzt
    // (cli-aufrufe/10, Q22), die benutzten Vorlagenvariablen (Q23) bleiben im Clickdummy leer.
    const env = overrides.env?.map(({ name, value, secret }) =>
      secret ? { name, secret: true as const, set: value !== '' } : { name, value }
    )
    const shown = { ...overrides, ...(env && { env }) }
    return plain({ preview, overrides: shown, profiles: previewProfiles(path, overrides), variables: [] }) as never
  })
  sample.answer(contract.cliCalls.setOverride, (input) => {
    // Den abgesicherten Modus über alle Wege (cli-aufrufe/55) zeigt dieser Clickdummy nicht.
    if ('scope' in input) return { reason: 'unsaved' }
    const { path, change } = input
    if (!cliCallPath(path)) return { reason: 'path-unsupported' as const }
    // Zeilen mit `keep` (cli-aufrufe/10, Q22) kennt der Clickdummy nicht: Er gibt geheime Werte noch selbst heraus.
    const problem = problemOf(path, change as never)
    if (problem) return { reason: problem }
    paths = { ...paths, [path]: changed(paths[path], change as never) }
    changedPaths([path])
    return { saved: true as const }
  })
  sample.answer(contract.cliCalls.resetOverride, (target) => {
    const next = { ...paths, ...resetPaths(paths, target) }
    paths = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as StoredPaths
    changedPaths(target.scope === 'provider' ? providerPaths(target.provider) : [target.path])
    return { saved: true as const }
  })

  const found = foundPrograms(options.host)
  programActions.choose = async (provider) => {
    const file = pickedFile(options.host, provider)
    options.record({ channel: 'cli-calls.program.choose (Vorschlag)', payload: { provider, file } })
    Object.assign(programs[provider], { chosen: file, file, state: 'ready' })
  }
  programActions.reset = async (provider) => {
    options.record({ channel: 'cli-calls.program.reset (Vorschlag)', payload: { provider } })
    programs[provider] = { ...found[provider] }
  }

  return {
    apply(scenario: DataScenario): void {
      paths = plain(scenario.stored ?? {})
      for (const provider of PROGRAM_PROVIDERS) {
        const { unreadableHelp, ...view } = scenario.programs?.[provider] ?? {}
        const next: ProgramView = { ...found[provider], ...view }
        if (next.state !== 'ready') delete next.file
        if (unreadableHelp) delete next.help
        programs[provider] = next
      }
      changedPaths(PROGRAM_PROVIDERS.flatMap((provider) => providerPaths(provider)))
    }
  }
}

export type FakeCliCalls = ReturnType<typeof installCliCalls>
