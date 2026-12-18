import { is } from 'valibot'
import { blockedRuntime, runtimeReport } from '../../../shared/sessions/native-runtime'
import { defineStore } from 'pinia'
import { computed, shallowRef, ref } from 'vue'
import type { ProviderPreferences, SavePreferences } from '../../../shared/provider-settings'
import { targets } from '../../../shared/provider-settings'
import type { ProviderTarget } from '../../../shared/sessions/provider-offer'
import { permittedNativeProfiles, type NativeConnection } from '../../../shared/sessions/native-provider'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { safeVersion } from '../sessions/provider-diagnostics'
import { sameTarget } from '../../../shared/provider-settings'
import { api } from '../app/api'
import { useSettingsStore } from './settings'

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
  async function save(input: SavePreferences) {
    const reply = await api.providers.savePreferences(input)
    if ('reason' in reply) return reply.reason
    current.value = reply.value
    settings.set('preferredSessionKind', input.primary.kind)
    settings.set('defaultProvider', sameTarget(input.primary, targets.gemini) ? 'gemini' : 'claude')
  }
  async function remember(target: ProviderTarget) {
    if (!current.value?.remember) return
    // Ein erfolgreicher Start bleibt auch bei einem Speicherfehler erfolgreich.
    const reply = await api.providers.remember({ ...target }).catch(() => undefined)
    if (reply && 'value' in reply) current.value = reply.value
  }
  async function executable(action: 'choose' | 'test' | 'reset') {
    const reply = await api.providers.executable(action)
    if ('value' in reply && current.value && action !== 'test') current.value = { ...current.value, file: reply.value }
    return reply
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
      const reply = await executable('test')
      if ('value' in reply) return reply.value ? ('ready' as const) : ('not-installed' as const)
      return reply.reason === 'incompatible' || reply.reason === 'not-installed'
        ? reply.reason
        : ('unavailable' as const)
    } catch {
      return 'unavailable' as const
    }
  }
  return {
    current,
    choices,
    preferred,
    backgroundDefault,
    refreshBackground,
    load,
    remember,
    save,
    executable,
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
