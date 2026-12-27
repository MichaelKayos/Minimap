import { computed, onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { safeParse } from 'valibot'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { Automation, AutomationConfig } from '../../../shared/sessions/native-automation'
import { providerId } from '../../../shared/sessions/native-values'
import { permittedNativeProfiles } from '../../../shared/sessions/native-provider'
import type { GitPublishStatus } from '../../../shared/sessions/native-git'
import { providerOfInstance } from '../../../shared/accounts/instance'
import { api } from '../app/api'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useNativeStartStore } from '../stores/native-start'

type Agent = Extract<AutomationConfig, { kind: 'agent' }>
export function useAutomationForm(snapshot: NativeSnapshot, job: Automation | undefined) {
  const start = useNativeStartStore()
  const settings = useProviderSettingsStore()
  const previous = job?.config
  const kind = ref<AutomationConfig['kind']>(previous?.kind ?? 'tickets')
  const minutes = ref<AutomationConfig['minutes']>(previous?.minutes ?? 1440)
  const instruction = ref(previous?.instruction ?? '')
  const accepted = ref(false)
  const provider = ref<string>(previous?.kind === 'agent' ? providerOfInstance(previous.providerId) : '')
  /** Das Konto des Auftrags (mehrere-konten/08): Ein bestehender behält seins, ein neuer nimmt das Standardkonto. */
  const instance = ref<string>()
  const targets = ref<string[]>([])
  const models = ref<string[]>([])
  const account = ref<Agent['accountId']>()
  const model = ref('')
  const git = shallowRef<GitPublishStatus>()
  const base = ref('')
  const loading = ref(false)
  let generation = 0
  onScopeDispose(() => generation++)
  function instanceOf(id: string) {
    const kept = previous?.kind === 'agent' && providerOfInstance(previous.providerId) === id
    return kept ? previous.providerId : settings.startInstance(id)
  }
  async function loadProvider(chosen: string, token: number) {
    const id = await instanceOf(chosen)
    if (!id) return
    const [connection, info] = await Promise.all([start.connect('connection', id), api.native.capabilities(id)])
    if (token !== generation || connection.state !== 'ready' || 'reason' in info) return
    if (!permittedNativeProfiles(info.value).includes('read-only')) return
    models.value = info.value.models.map((item) => item.id)
    model.value =
      previous?.kind === 'agent' && previous.providerId === id && models.value.includes(previous.model)
        ? previous.model
        : (models.value[0] ?? '')
    account.value = connection.accountId
    instance.value = id
  }
  async function loadBranch(token: number) {
    const result = await api.native.gitStatus({ sessionId: snapshot.sessionId, base: null })
    if (token !== generation || 'reason' in result || !result.value.repository) return
    git.value = result.value
    base.value =
      previous?.kind === 'ci' && result.value.bases.includes(previous.base) ? previous.base : (result.value.base ?? '')
  }
  async function refresh() {
    const token = ++generation
    account.value = undefined
    instance.value = undefined
    models.value = []
    git.value = undefined
    loading.value = true
    try {
      if (kind.value === 'ci') await loadBranch(token)
      if (kind.value === 'agent' && provider.value) await loadProvider(provider.value, token)
    } catch {
      // Die Wahl bleibt gesperrt, bis alle Nachweise vorliegen.
    } finally {
      if (token === generation) loading.value = false
    }
  }
  onMounted(async () => {
    const choices = await api.providers.targets('all').catch(() => [])
    targets.value = choices.filter((t) => t.kind === 'native').map((t) => t.instanceId)
  })
  watch([kind, provider], refresh, { immediate: true })
  watch([kind, provider, model, minutes, instruction, base], () => {
    accepted.value = false
  })
  const config = computed<AutomationConfig | undefined>(() => {
    const common = { minutes: minutes.value, instruction: instruction.value.trim() }
    if (kind.value === 'tickets') return { ...common, kind: 'tickets' }
    if (kind.value === 'ci') {
      const info = git.value
      if (!info?.repository || !base.value) return undefined
      return { ...common, kind: 'ci', branch: info.branch, repository: info.repository, base: base.value }
    }
    const id = safeParse(providerId, instance.value)
    if (!id.success || !account.value || !model.value || !targets.value.includes(provider.value)) return undefined
    return {
      ...common,
      kind: 'agent',
      providerId: id.output,
      accountId: account.value,
      model: model.value,
      profile: 'read-only'
    }
  })
  return { config, loading, provider, targets, models, model, git, base, accepted, instruction, kind, minutes }
}
