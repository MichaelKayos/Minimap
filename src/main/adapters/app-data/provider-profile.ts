import * as v from 'valibot'
import { environmentPolicy } from '../../../shared/sessions/provider-policy'
import { globalPreferences, preferences } from '../../../shared/provider-settings'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { asObject } from '../../../shared/util/as-object'
import type { ProviderProfile } from '../../ports/provider-profile'
import { APP_FILES, type AppData } from '../../ports/app-data'

const file = APP_FILES.providerSettings
const storage = { reason: 'storage' } as const
const policy = APP_FILES.providerPolicy
type Data = Pick<AppData, 'readChecked' | 'update'>

export function jsonProviderRules(data: Pick<AppData, 'readChecked'>): ProviderProfile['rules'] {
  return () => {
    const read = data.readChecked(policy)
    if (!read.ok) return undefined
    return Object.entries(read.value ?? {}).map(([path, value]) => {
      const parsed = v.safeParse(environmentPolicy, value)
      return [path, parsed.success ? parsed.output : undefined]
    })
  }
}

function defaults(raw: Record<string, unknown>, fallback: () => ProviderTarget) {
  if (raw['defaults'] === undefined) return { primary: fallback(), direct: false, remember: false, disabled: [] }
  const parsed = v.safeParse(globalPreferences, raw['defaults'])
  return parsed.success ? parsed.output : undefined
}

export function jsonProviderProfile(data: Data): ProviderProfile {
  function read(name: typeof file | typeof policy) {
    const state = data.readChecked(name)
    return state.ok ? (state.value ?? {}) : undefined
  }
  function patch(name: typeof file | typeof policy, fields: Record<string, unknown>) {
    try {
      let written = false
      data.update(
        name,
        (current) => {
          const next = { ...asObject(current), ...fields }
          for (const key of Object.keys(fields)) if (fields[key] === undefined) delete next[key]
          written = true
          return next
        },
        { onCorrupt: 'preserve' }
      )
      return written ? undefined : storage
    } catch {
      return storage
    }
  }
  return {
    rules: jsonProviderRules(data),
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
      const parsed = v.safeParse(preferences, {
        ...settings,
        folder: raw['folder:' + root] ?? null,
        last: settings.remember ? (raw['last:' + root] ?? null) : null,
        // Das Programm von Codex steht in `cli-calls.json` (cli-aufrufe/07); `createProviderPreferences` setzt es.
        file: null,
        policy: rules[root] ?? null
      })
      return parsed.success ? parsed.output : undefined
    },
    save(root, input) {
      const { folder, policy: rule, confirm: _confirm, expected, ...next } = input
      const failed = patch(file, {
        defaults: next,
        ['folder:' + root]: folder ?? undefined,
        ...(!next.remember && { ['last:' + root]: undefined })
      })
      if (failed || JSON.stringify(expected.policy) === JSON.stringify(rule)) return failed
      // Zwei getrennte Dateien. Ein Fehler im zweiten Schritt bleibt sichtbar und der alte Ordnerzugriff gilt weiter.
      return patch(policy, { [root]: rule ?? undefined })
    },
    remember: (root, target) => patch(file, { ['last:' + root]: target })
  }
}
