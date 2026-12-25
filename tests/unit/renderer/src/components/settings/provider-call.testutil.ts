/**
 * Ein falscher Hauptprozess für den Teil „Aufruf“ (cli-aufrufe/10, Profile 31): die Abweichungen je Weg im Speicher, Vorschau und
 * Prüfung aus `shared/cli-calls` wie `createCliCallOverrides`, geheime Werte nur als „gesetzt“ wie die Route (Q22),
 * jede Änderung als `cliCalls.changed`.
 */
import { entryProblem, extraProblems, extraStates, variableProblem } from '@src/shared/cli-calls/compose'
import { previewCall, previewCalls } from '@src/shared/cli-calls/preview'
import { profileEntryProblem, withProfileSource } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { CLAUDE_SAFE_MODE_PATHS, safeModeState, withSafeMode } from '@src/shared/cli-calls/safe-mode'
import {
  pathsOf,
  withEntry,
  withoutProfile,
  withProfileEntry,
  withValue,
  type StoredPaths,
  type ValueChange
} from '@src/shared/cli-calls/stored'
import { usedVariables } from '@src/shared/cli-calls/template'
import type { CliCallReason, ExtraVariable, PathOverrides } from '@src/shared/cli-calls/types'
import { contract } from '@src/shared/contract'
import type { HostInfo } from '@src/shared/host'
import { createFakeApi } from '@tests/unit/fake-api'

type Variables = (ExtraVariable | { name: string; secret: true; keep: string })[]

const plain = (overrides: PathOverrides) =>
  JSON.parse(
    JSON.stringify({
      ...overrides,
      ...(overrides.env && {
        env: overrides.env.map(({ name, value, secret }) =>
          secret ? { name, secret: true, set: value !== '' } : { name, value }
        )
      })
    })
  )

/** Ein Wert oder ein Wert der Abbildung eines Profils, geprüft wie im Hauptprozess. */
function valueChange(
  path: string,
  current: PathOverrides | undefined,
  change: ValueChange
): PathOverrides | { reason: CliCallReason } {
  const problem =
    change.part === 'entry'
      ? entryProblem(path, change.entry, change.value)
      : profileEntryProblem(path, change.profile, change.entry, change.value, change.shell)
  if (problem) return { reason: problem === 'unknown' ? 'value-invalid' : problem }
  return withValue(path, current, change)
}

/** Geheime Werte mit `keep` nehmen den gespeicherten Wert; fehlt er, `undefined`. */
function keptVariables(current: PathOverrides | undefined, list: Variables): ExtraVariable[] | undefined {
  const variables: ExtraVariable[] = []
  for (const variable of list) {
    if (!('keep' in variable)) {
      variables.push(variable)
      continue
    }
    const kept = current?.env?.find((stored) => stored.secret && stored.name === variable.keep)
    if (!kept) return undefined
    variables.push({ name: variable.name, value: kept.value, secret: true })
  }
  return variables
}

type PathChange = ValueChange | { part: 'extra'; args: string[] } | { part: 'env'; variables: Variables }

/** Die Abweichungen eines Wegs nach einer Änderung, oder der Grund der Ablehnung. */
function withChange(
  path: string,
  current: PathOverrides | undefined,
  change: PathChange
): PathOverrides | { reason: CliCallReason } {
  if (change.part === 'extra') {
    const reason = extraProblems(path, change.args).find((problem) => problem !== undefined)
    return reason ? { reason } : { ...current, extra: change.args }
  }
  if (change.part !== 'env') return valueChange(path, current, change)
  const env = keptVariables(current, change.variables)
  if (!env) return { reason: 'value-invalid' }
  const reason = env.map(variableProblem).find((problem) => problem !== undefined)
  return reason ? { reason } : { ...current, env }
}

/** Was die installierte CLI sagt: ihre Hilfe (fehlt: nicht lesbar), die Version je Anbieter und wer nicht antwortet. */
export interface FakeCli {
  unanswered?: string
  help?: string
  versions?: Record<string, string>
}

export function fakeCallsMain(
  initial: Record<string, PathOverrides> = {},
  host: HostInfo = { id: 'darwin' },
  cli: FakeCli = {}
) {
  const paths: Record<string, PathOverrides | undefined> = { ...initial }
  const api = createFakeApi({ host })
  const programs: Record<string, string | undefined> = { claude: '/usr/local/bin/claude' }
  const chosen: Record<string, boolean> = {}
  const changed = (ids: string[]) => api.emit('cliCalls.changed', { paths: ids })

  api.answer(contract.cliCalls.preview, ({ path, profile, shell }) => {
    const overrides = paths[path] ?? {}
    // Wie `createCliCallOverrides`: die Profile von `profilesFrom` (Q44).
    const shown = withProfileSource(path, (id) => paths[id] ?? {})
    const preview = previewCall(path, shown, profile && { id: profile, shell })
    if ('reason' in preview) return preview
    const calls = previewCalls(path, shown)
    return {
      preview: JSON.parse(JSON.stringify(preview)),
      overrides: plain(overrides),
      profiles: JSON.parse(JSON.stringify(previewProfiles(path, shown))),
      ...(calls && { calls: JSON.parse(JSON.stringify(calls)) }),
      variables: usedVariables(overrides),
      // Wie die Route: der Zustand je Zusatzargument gegen die Hilfe, nur mit Zusätzen (Q18).
      ...(overrides.extra?.length && { extraStates: extraStates(path, overrides.extra, cli.help) })
    }
  })
  api.answer(contract.cliCalls.safeMode, () => ({ state: safeModeState(paths as StoredPaths) }))
  api.answer(contract.cliCalls.setOverride, (input) => {
    if ('scope' in input) {
      Object.assign(paths, withSafeMode(paths as StoredPaths, input.on))
      changed([...CLAUDE_SAFE_MODE_PATHS])
      return { saved: true }
    }
    const { path, change } = input
    const next = withChange(path, paths[path], change)
    if ('reason' in next) return next
    paths[path] = next
    changed([path])
    return { saved: true }
  })
  api.answer(contract.cliCalls.resetOverride, (target) => {
    if (target.scope === 'provider') {
      const ids = pathsOf(target.provider)
      for (const id of ids) delete paths[id]
      changed(ids)
      return { saved: true }
    }
    const current = paths[target.path]
    if (target.scope === 'entry') paths[target.path] = withEntry(current, target.entry, undefined)
    else if (target.scope === 'profile-entry')
      paths[target.path] = withProfileEntry(current, target.profile, target.entry, undefined, target.shell)
    else if (target.scope === 'profile') paths[target.path] = withoutProfile(current, target.profile)
    else if (target.scope === 'extra' || target.scope === 'env' || target.scope === 'profiles')
      paths[target.path] = { ...current, [target.scope]: undefined }
    else delete paths[target.path]
    changed([target.path])
    return { saved: true }
  })
  api.answer(contract.cliCalls.program, ({ provider, action }) => {
    if (action === 'choose') {
      programs[provider] = '/opt/gewaehlt/' + provider
      chosen[provider] = true
    }
    if (action === 'reset') chosen[provider] = false
    const file = programs[provider]
    const version = cli.versions?.[provider]
    if (!file) return { reason: 'program-missing', chosen: !!chosen[provider] }
    const unanswered = cli.unanswered === provider && { unanswered: true as const }
    return { file, chosen: !!chosen[provider], ...(version && { version }), ...unanswered }
  })
  return { api, paths }
}
