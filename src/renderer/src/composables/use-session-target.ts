import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { sameTarget, targets } from '../../../shared/provider-settings'
import { isCallRefusal } from '../../../shared/cli-calls/types'
import type { ProviderOffer } from '../../../shared/sessions/provider-offer'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { api } from '../app/api'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useSettingsStore } from '../stores/settings'
import { useStartupStore } from '../stores/startup'
import type { DialogPreset } from '../sessions/dialog-preset'
import { useCodexSignedOut } from './use-codex-sign-in'
import { useMessages } from './use-i18n'
import { readQuotaForStart } from './use-provider-quota'

function key(target: ProviderTarget) {
  if (sameTarget(target, targets.background) || sameTarget(target, targets.chat)) return target.kind
  return target.kind + ':' + target.instanceId
}

export function useSessionTarget(preset?: DialogPreset) {
  const store = useProviderSettingsStore()
  const settings = useSettingsStore()
  const t = useMessages()
  const words = computed(() => t.value.providerSettings)
  const kind = ref<string>(settings.values.preferredSessionKind)
  const loaded = ref(false)
  const offer = shallowRef<ProviderOffer>()
  const choices = computed(() => store.choices)
  const selected = computed(() => choices.value.find((target) => key(target) === kind.value))
  const native = computed(() => kind.value === 'native' || selected.value?.kind === 'native')
  const direct = computed(() => !!selected.value && sameTarget(selected.value, targets.direct))
  const signedOut = useCodexSignedOut(direct)
  async function load() {
    loaded.value = false
    try {
      const values = await store.load()
      const requested =
        preset?.provider === 'gemini' ? targets.gemini : preset?.provider === 'claude' ? targets.background : undefined
      const fallback =
        store.preferred &&
        sameTarget(store.preferred, targets.background) &&
        startup.providerState('claude') === 'unavailable' &&
        startup.providerState('gemini') === 'ready' &&
        choices.value.some((item) => sameTarget(item, targets.gemini))
      const initial =
        preset?.target ?? preset?.templateTarget ?? requested ?? (fallback ? targets.gemini : store.preferred)
      if (values && initial) kind.value = key(initial)
    } catch {
      store.current = undefined
    } finally {
      loaded.value = true
    }
  }
  onMounted(load)
  onMounted(() => void readQuotaForStart())
  const enabled = computed(
    () => loaded.value && store.current && selected.value && !store.current.disabled.includes(selected.value.instanceId)
  )
  const startup = useStartupStore()
  watch(
    [enabled, selected, () => startup.providersStatus, () => startup.claude?.state],
    async ([allowed, target], _, cleanup) => {
      offer.value = undefined
      if (!allowed || !target || target.kind === 'native') return
      let active = true
      cleanup(() => (active = false))
      const reply = await api.providers.offer({ ...target }).catch(() => ({ reason: 'unavailable' as const }))
      if (active) offer.value = reply
    }
  )
  const status = computed(() => {
    if (!loaded.value) return words.value.waiting
    if (!enabled.value) return words.value.blocked
    if (native.value) return ''
    if (!offer.value) return words.value.waiting
    if ('value' in offer.value) return signedOut.value ? words.value.codexSignedOut : words.value.installed
    if (offer.value.reason === 'checking') return words.value.waiting
    if (offer.value.reason === 'permission-required') return t.value.failures.common.executionDenied
    if (offer.value.reason === 'not-installed') return words.value.missing
    if (isCallRefusal(offer.value.reason)) return t.value.failures.refusals[offer.value.reason]
    if (offer.value.reason === 'incompatible') return words.value.incompatible
    return words.value.blocked
  })
  const available = computed(() => !!enabled.value && (native.value || (!!offer.value && 'value' in offer.value)))
  return { kind, key, choices, selected, loaded, native, direct, status, available, offer }
}
