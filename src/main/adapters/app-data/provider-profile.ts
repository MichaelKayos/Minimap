import * as v from 'valibot'
import { environmentPolicy } from '../../../shared/sessions/provider-policy'
import {
  projectAccounts,
  globalPreferences,
  preferences,
  type AccountDefaults
} from '../../../shared/provider-settings'
import { instanceId, type ProviderTarget } from '../../../shared/sessions/provider-target'
import {
  choiceAt,
  inheritedChoice,
  inheritedDefault,
  type ProjectChoices
} from '../../../shared/accounts/project-choice'
import type { PathPlatform } from '../../../shared/path-containment'
import { asObject } from '../../../shared/util/as-object'
import { parsedOr } from '../../../shared/util/lenient'
import type { ProjectPlaces } from '../../ports/project-places'
import type { ProviderProfile } from '../../ports/provider-profile'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { writeFailure } from '../../ports/stored-content'

const file = APP_FILES.providerSettings
/** Das Standardkonto für alle Ordner; je Ordner steht dahinter `:` und der Ordner (mehrere-konten/06). */
const account = 'account'
/** Die Konten, die in einem Projekt gelten (mehrere-konten/18), dahinter `:` und der Ordner. */
const chosen = 'accounts:'
const storage = { reason: 'storage' } as const
const policy = APP_FILES.providerPolicy
type Data = Pick<AppData, 'read' | 'update'>

export function jsonProviderRules(data: Pick<AppData, 'read'>): ProviderProfile['rules'] {
  return () => {
    const read = data.read(policy)
    if (!read.ok) return undefined
    return Object.entries(read.value ?? {}).map(([path, value]) => {
      const parsed = v.safeParse(environmentPolicy, value)
      return [path, parsed.success ? parsed.output : undefined]
    })
  }
}

function defaults(raw: Record<string, unknown>, fallback: () => ProviderTarget) {
  if (raw['defaults'] === undefined) return { primary: fallback(), remember: false, disabled: [] }
  // Der frühere Schalter „Codex im Terminal“ gilt nicht mehr, an wie aus (mehrere-konten/15).
  const { direct: _direct, ...stored } = asObject(raw['defaults'])
  const parsed = v.safeParse(globalPreferences, stored)
  return parsed.success ? parsed.output : undefined
}

/** Eine defekte Auswahl lässt kein Konto zu, statt alle (D19). */
const choiceOf = (value: unknown) => parsedOr(projectAccounts, value) ?? []

const choicesOf = (raw: Record<string, unknown>): ProjectChoices =>
  Object.entries(raw).flatMap(([key, value]) =>
    key.startsWith(chosen) ? [[key.slice(chosen.length), choiceOf(value)] as const] : []
  )

/** Die Standardkonten einzelner Ordner; ein ungültiger Eintrag gilt wie keiner. */
const folderDefaultsOf = (raw: Record<string, unknown>) =>
  Object.entries(raw).flatMap(([key, value]) => {
    const id = key.startsWith(`${account}:`) ? parsedOr(instanceId, value) : undefined
    return id ? [[key.slice(account.length + 1), id] as const] : []
  })

/** Die gespeicherten Standardkonten; ein ungültiger Eintrag gilt wie keiner. */
function accountsOf(raw: Record<string, unknown>, root: string): AccountDefaults {
  const all = parsedOr(instanceId, raw[account])
  const here = parsedOr(instanceId, raw[`${account}:${root}`])
  return {
    ...(all && { account: all }),
    ...(here && { folderAccount: here }),
    ...(raw[chosen + root] !== undefined && { folderAccounts: choiceOf(raw[chosen + root]) })
  }
}

/** Ohne Zugriff auf die Dateien steht jeder Ordner für sich. */
const alone: ProjectPlaces = { counterpart: (path) => path }

export function jsonProviderProfile(data: Data, paths: PathPlatform, places: ProjectPlaces = alone): ProviderProfile {
  function read(name: typeof file | typeof policy) {
    const state = data.read(name)
    return state.ok ? (state.value ?? {}) : undefined
  }
  function patch(name: typeof file | typeof policy, fields: Record<string, unknown>) {
    const written = data.update(
      name,
      (current) => {
        const next = { ...asObject(current), ...fields }
        for (const key of Object.keys(fields)) if (fields[key] === undefined) delete next[key]
        return next
      },
      { onCorrupt: 'preserve' }
    )
    return writeFailure(written) && storage
  }
  return {
    rules: jsonProviderRules(data),
    accountChoice(at) {
      const raw = read(file)
      return raw ? choiceAt(choicesOf(raw), at, paths, places) : []
    },
    defaults(fallback) {
      const raw = read(file)
      return raw && defaults(raw, fallback)
    },
    load(root, fallback) {
      const raw = read(file)
      const rules = read(policy)
      if (!raw || !rules) return undefined
      const settings = defaults(raw, fallback)
      if (!settings) return undefined
      const above = inheritedChoice(choicesOf(raw), root, paths, places)
      const inheritedAccounts = above === 'unknown' ? [] : above
      const inheritedAccount = inheritedDefault(folderDefaultsOf(raw), root, paths, places)
      const parsed = v.safeParse(preferences, {
        ...settings,
        ...accountsOf(raw, root),
        ...(inheritedAccounts && { inheritedAccounts }),
        ...(above === 'unknown' && { projectUnknown: true }),
        ...(inheritedAccount && { inheritedAccount }),
        folder: raw['folder:' + root] ?? null,
        last: settings.remember ? (raw['last:' + root] ?? null) : null,
        // Das Programm von Codex steht in `cli-calls.json` (cli-aufrufe/07); `createProviderPreferences` setzt es.
        file: null,
        policy: rules[root] ?? null
      })
      return parsed.success ? parsed.output : undefined
    },
    save(root, input) {
      const {
        folder,
        policy: rule,
        confirm: _confirm,
        expected,
        account: all,
        folderAccount: here,
        folderAccounts: only,
        ...next
      } = input
      const failed = patch(file, {
        // Eine ältere Fassung verlangt den Schalter und wiese die Datei ohne ihn ab.
        defaults: { ...next, direct: true },
        ['folder:' + root]: folder ?? undefined,
        // Nicht unter `defaults`: Eine ältere Fassung wiese dort einen fremden Schlüssel ab.
        [account]: all,
        [`${account}:${root}`]: here,
        [chosen + root]: only,
        ...(!next.remember && { ['last:' + root]: undefined })
      })
      if (failed || JSON.stringify(expected.policy) === JSON.stringify(rule)) return failed
      // Zwei getrennte Dateien. Ein Fehler im zweiten Schritt bleibt sichtbar und der alte Ordnerzugriff gilt weiter.
      return patch(policy, { [root]: rule ?? undefined })
    },
    remember: (root, target) => patch(file, { ['last:' + root]: target })
  }
}
