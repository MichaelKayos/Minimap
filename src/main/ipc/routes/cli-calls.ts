/**
 * Die CLI-Aufrufe für das Fenster (cli-aufrufe/08, 29, 10): Vorschau, Ändern und Zurücksetzen der Abweichungen je Weg
 * und der Abbildung seiner Profile, dazu das Programm je Anbieter. Der Vertrag nimmt nur Fenster an; jede Änderung geht
 * als `cli-calls.changed` an alle offenen Seiten und wirkt auf den nächsten Start. Den Wert einer geheimen
 * Zusatzvariable bekommt das Fenster nie, nur ob er gesetzt ist (Q22); den Pfad eines Programms liefert nur der
 * Dateidialog, nie die Seite.
 */
import type { CliCallOverrides, ProgramLookup } from '../../cli-calls'
import type { ScopeOf } from '../../page/connection-scope'
import type { DialogHost } from '../../ports/host-dialog'
import { cliCalls as contract } from '../../../shared/contract/cli-calls'
import { broadcaster } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { ProfilePreview } from '../../../shared/cli-calls/profile-preview'
import { extraStates } from '../../../shared/cli-calls/compose'
import { previewTemplate } from '../../../shared/cli-calls/template'
import { processLanguage } from '../../../shared/i18n/current'
import { isoDay } from '../../../shared/template-variables/app'
import { environmentContext } from '../../../shared/template-variables/environment'
import type {
  CallValue,
  CallValues,
  ExtraVariable,
  PathOverrides,
  ProfileSource
} from '../../../shared/cli-calls/types'
import type { ProgramProvider } from '../../../shared/cli-calls/providers'
import type { WindowConnection } from '../../ports/connection'

const plainValue = (value: CallValue) =>
  typeof value === 'string'
    ? value
    : typeof value.value === 'string'
      ? { value: value.value }
      : { value: [...value.value] }

const plainMapped = (value: CallValue | ProfileSource) =>
  typeof value === 'object' && 'source' in value ? { source: value.source } : plainValue(value)

/** Die Abbildung der Profile als einfache Daten; Nutzerregeln bleiben Quelle. */
const plainProfiles = (profiles: readonly ProfilePreview[]) =>
  profiles.map(({ rows, ...profile }) => ({
    ...profile,
    rows: rows.map((row) => ({ ...row, default: plainMapped(row.default), value: plainMapped(row.value) }))
  }))

const plainValues = (values: CallValues) =>
  Object.fromEntries(Object.entries(values).map(([id, value]) => [id, plainValue(value)]))

/** Eine Zusatzvariable für das Fenster: geheime nur mit `set`, ohne Wert (Q22). */
const shown = ({ name, value, secret }: ExtraVariable) =>
  secret ? { name, secret: true as const, set: value !== '' } : { name, value }

/** Die Abweichungen als einfache Daten für den Vertrag. */
const plain = ({ entries, extra, env, profiles }: PathOverrides) => ({
  ...(entries && { entries: plainValues(entries) }),
  ...(extra && { extra: [...extra] }),
  ...(env && { env: env.map(shown) }),
  ...(profiles && {
    profiles: Object.fromEntries(Object.entries(profiles).map(([id, values]) => [id, plainValues(values ?? {})]))
  })
})

/** Was die Route für das Programm je Anbieter braucht; fehlt es, ist jedes Programm „fehlt“. */
export interface ProgramParts {
  lookup: ProgramLookup
  dialog?: DialogHost | undefined
  scopeOf: ScopeOf
}

const missing = 'program-missing' as const
type ProgramAction = 'read' | 'choose' | 'reset'

/**
 * Das Programm eines Anbieters mit seiner Version, wenn sie sich lesen lässt (cli-aufrufe/10). Ein gewähltes, das nicht
 * passt, nennt nur den Grund; eines, das nicht antwortet, bleibt mit seinem Pfad stehen, denn der Start nimmt es.
 */
async function shownProgram(lookup: ProgramLookup, provider: ProgramProvider) {
  const chosen = lookup.chosen(provider) !== undefined
  const found = await lookup.version(provider)
  if (!('reason' in found)) return { ...found, chosen }
  const { file, reason } = found
  if (file === undefined) return { reason: reason === 'program-incompatible' ? reason : missing, chosen }
  if (chosen && reason === 'program-incompatible') return { reason, chosen }
  return { file, chosen, ...(reason === 'unanswered' && { unanswered: true as const }) }
}

/** Liest, wählt oder setzt das Programm eines Anbieters zurück; den Pfad nennt nur der Dateidialog des Fensters. */
async function program(
  parts: ProgramParts | undefined,
  provider: ProgramProvider,
  action: ProgramAction,
  page: WindowConnection
) {
  if (!parts) return { reason: missing, chosen: false }
  const { lookup, dialog, scopeOf } = parts
  if (action === 'reset') {
    const reset = await lookup.reset(provider)
    if ('reason' in reset) return { reason: reset.reason, chosen: lookup.chosen(provider) !== undefined }
  }
  if (action === 'choose') {
    const scope = scopeOf(page)
    const file = await (dialog?.chooseExecutable?.(page) ?? Promise.resolve(null))
    const result = file === null || !scope.alive ? { reason: 'canceled' as const } : await lookup.choose(provider, file)
    if ('reason' in result) return { reason: result.reason, chosen: lookup.chosen(provider) !== undefined }
  }
  return shownProgram(lookup, provider)
}

/** Je gespeichertem Zusatzargument sein Zustand gegen die Hilfe der CLI (Q18); ohne Zusätze oder Programme keiner. */
async function extraStatesOf(parts: ProgramParts | undefined, path: string, extra: readonly string[] | undefined) {
  if (!parts || !extra?.length) return undefined
  return extraStates(path, extra, await parts.lookup.help(path))
}

export function routeCliCalls(
  router: AppRouter,
  overrides: CliCallOverrides,
  registry: Pick<WindowRegistry, 'pages' | 'environmentOf'>,
  programs?: ProgramParts
): Disposable {
  const broadcast = broadcaster(() => registry.pages())
  const unfollow = overrides.onChanged((paths) => broadcast(contract.changed, { paths: [...paths] }))
  const area = router.area(contract, {
    async preview({ path, profile, shell }, sender) {
      // Vorlagenvariablen mit der Umgebung des Fensters, was erst der Start kennt als Platzhalter (cli-aufrufe/35); auf
      // jedem Weg (Q26): Was ein Weg nicht kennt, nennt die Vorschau in `unavailable`.
      const environment = registry.environmentOf(sender)?.path
      const app = { date: isoDay(new Date()), language: processLanguage() }
      const template = previewTemplate(environment ? environmentContext(environment) : undefined, app)
      const preview = overrides.preview(path, profile && { id: profile, shell }, template)
      if ('reason' in preview) return preview
      const calls = overrides.calls(path, template)
      const own = overrides.of(path)
      const states = await extraStatesOf(programs, path, own.extra)
      return {
        preview,
        overrides: plain(own),
        profiles: plainProfiles(overrides.profiles(path)),
        ...(calls && { calls }),
        variables: overrides.variables(path),
        ...(states && { extraStates: states })
      }
    },
    program: ({ provider, action }, sender) => program(programs, provider, action, sender),
    safeMode: () => ({ state: overrides.safeModeState() }),
    setOverride: (input) =>
      'scope' in input ? overrides.setSafeMode(input.on) : overrides.set(input.path, input.change),
    resetOverride: (target) => overrides.reset(target)
  })
  return {
    dispose() {
      unfollow()
      area.dispose()
    }
  }
}
