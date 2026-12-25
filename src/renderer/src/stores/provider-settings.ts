import { is } from 'valibot'
import { blockedRuntime, runtimeReport } from '../../../shared/sessions/native-runtime'
import { defineStore } from 'pinia'
import { computed, shallowRef, ref } from 'vue'
import type { AccountDefaults, ProviderPreferences, SavePreferences } from '../../../shared/provider-settings'
import { targets } from '../../../shared/provider-settings'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { permittedNativeProfiles, type NativeConnection } from '../../../shared/sessions/native-provider'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { safeVersion } from '../sessions/provider-diagnostics'
import { sameTarget } from '../../../shared/provider-settings'
import { FIRST_ACCOUNT } from '../../../shared/accounts/account'
import { defaultAccountOf } from '../../../shared/accounts/instance'
import { api } from '../app/api'
import { useSettingsStore } from './settings'

/** Was der gespeicherte Stand ohne `last`, `file` und das vom Hauptprojekt Übernommene ist: `expected` für die Prüfung. */
export function expectedOf(value: ProviderPreferences): SavePreferences['expected'] {
  const {
    file: _file,
    last: _last,
    inheritedAccounts: _inherited,
    inheritedAccount: _above,
    projectUnknown: _unknown,
    ...input
  } = value
  return input
}

export const useProviderSettingsStore = defineStore('provider-settings', () => {
  const current = shallowRef<ProviderPreferences>()
  const choices = shallowRef<ProviderTarget[]>([])
  const preferred = computed(
    () => (current.value?.remember ? current.value.last : null) ?? current.value?.folder ?? current.value?.primary
  )
  const backgroundDefault = computed(
    () =>
      !!preferred.value &&
      sameTarget(preferred.value, targets.background) &&
      !current.value?.disabled.includes(targets.background.instanceId) &&
      choices.value.some((target) => sameTarget(target, targets.background))
  )
  async function refreshBackground() {
    try {
      await load()
      return backgroundDefault.value
    } catch {
      current.value = undefined
      return false
    }
  }
  const settings = useSettingsStore()
  const connection = shallowRef<NativeConnection>()
  const version = ref('')
  const capabilities = ref<NativeReason | 'ready'>()
  const supportsDirect = computed(() => choices.value.some((target) => sameTarget(target, targets.direct)))
  const login = ref(false)
  let generation = 0
  async function load() {
    const [reply, available] = await Promise.all([api.providers.preferences(), api.providers.targets('all')])
    choices.value = available
    current.value = 'value' in reply ? reply.value : undefined
    return current.value
  }
  /**
   * Die Instanz für einen Start ohne Kontowahl (mehrere-konten/08, Q3): bei Claude Code das Standardkonto des Ordners,
   * jedes Mal neu gelesen, denn ein anderes Fenster kann es geändert haben. Ist es nicht zu lesen, gibt es keine:
   * Minimap weicht nicht auf ein anderes Konto aus.
   */
  async function startInstance(id: string): Promise<string | undefined> {
    if (id !== FIRST_ACCOUNT.id) return id
    const read = await load()
    return read && defaultAccountOf(read)
  }
  async function save(input: SavePreferences) {
    const reply = await api.providers.savePreferences(input)
    if ('reason' in reply) return reply.reason
    current.value = reply.value
    settings.set('preferredSessionKind', input.primary.kind)
    settings.set('defaultProvider', sameTarget(input.primary, targets.gemini) ? 'gemini' : 'claude')
  }
  /**
   * Setzt das Standardkonto für alle Ordner oder diesen (mehrere-konten/06); ohne `id` gilt wieder die Vorgabe. Alles
   * andere bleibt, wie es gespeichert ist, darum schreibt es nach einer Änderung von anderswo auf den neuen Stand.
   */
  const saveDefaultAccount = (scope: 'account' | 'folderAccount', id: AccountDefaults['account'] | undefined) =>
    saveAccounts(scope, id ? { [scope]: id } : {})
  /** Setzt, welche Konten in diesem Projekt gelten (mehrere-konten/18); `undefined`: alle, auch spätere. */
  const saveFolderAccounts = (ids: AccountDefaults['folderAccounts'] | undefined) =>
    saveAccounts('folderAccounts', ids ? { folderAccounts: ids } : {})
  async function saveAccounts(scope: keyof AccountDefaults, next: AccountDefaults): Promise<boolean> {
    for (const value of [current.value, undefined]) {
      const stored = value ?? (await load())
      if (!stored) return false
      const expected = expectedOf(stored)
      const { [scope]: _old, ...rest } = expected
      const reason = await save({ ...rest, ...next, expected, confirm: false })
      if (reason !== 'stale') return !reason
    }
    return false
  }
  async function remember(target: ProviderTarget) {
    if (!current.value?.remember) return
    // Ein erfolgreicher Start bleibt auch bei einem Speicherfehler erfolgreich.
    const reply = await api.providers.remember({ ...target }).catch(() => undefined)
    if (reply && 'value' in reply) current.value = reply.value
  }
  async function loadCapabilities(request: number) {
    const data = await api.native.capabilities(targets.chat.instanceId)
    if (request !== generation) return
    if ('reason' in data) {
      capabilities.value = data.reason
      return
    }
    version.value = safeVersion(data.value.version) ?? ''
    capabilities.value =
      data.value.models.length && permittedNativeProfiles(data.value).includes('read-only') ? 'ready' : 'unsupported'
  }
  async function access(method: 'connection' | 'signIn' | 'signOut' | 'cancelSignIn') {
    const request = ++generation
    login.value = method === 'signIn'
    version.value = ''
    capabilities.value = undefined
    connection.value = undefined
    try {
      const state = await api.native[method](targets.chat.instanceId)
      if (request !== generation) return
      connection.value = state
      login.value = false
      if (state.state === 'ready') await loadCapabilities(request)
    } catch {
      if (request !== generation) return
      connection.value = { state: 'unavailable', subscription: false, reason: 'unavailable' }
      login.value = false
    }
  }
  async function inspectRuntime(id: ProviderTarget['instanceId']) {
    try {
      const result = await api.native.runtime(id)
      if ('reason' in result) return blockedRuntime(result.reason)
      if (is(runtimeReport, result.value)) return result.value
      return blockedRuntime('invalid-result')
    } catch {
      return blockedRuntime('unavailable')
    }
  }
  async function inspectCli() {
    if (!supportsDirect.value) return 'incompatible' as const
    try {
      const reply = await api.providers.executable('test')
      if ('value' in reply) return reply.value ? ('ready' as const) : ('not-installed' as const)
      return reply.reason === 'incompatible' || reply.reason === 'not-installed'
        ? reply.reason
        : ('unavailable' as const)
    } catch {
      return 'unavailable' as const
    }
  }
  return {
    startInstance,
    current,
    choices,
    preferred,
    backgroundDefault,
    refreshBackground,
    load,
    remember,
    save,
    saveDefaultAccount,
    saveFolderAccounts,
    access,
    login,
    connection,
    version,
    capabilities,
    inspectRuntime,
    inspectCli,
    supportsDirect
  }
})
