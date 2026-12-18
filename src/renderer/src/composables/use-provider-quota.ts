import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { ProviderQuota } from '../../../shared/provider-quota'
import { api } from '../app/api'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useInterval } from './use-dom-event'

type Row = Omit<ProviderQuota, 'source'> & { source: ProviderQuota['source'] | 'loading' }
export function useProviderQuota() {
  const settings = useProviderSettingsStore()
  const data = shallowRef<Row[]>([])
  const failed = ref(false)
  const pending = ref(false)
  const mounted = ref(false)
  let generation = 0
  async function load(instanceId: ProviderQuota['instanceId'], force: boolean, ticket: number) {
    const result = await api.providers
      .quota({ instanceId, force })
      .catch(() => ({ instanceId, source: 'unavailable' as const, windows: [] }))
    if (ticket === generation) data.value = data.value.map((item) => (item.instanceId === instanceId ? result : item))
  }
  async function refresh(force = false) {
    const ticket = ++generation
    pending.value = true
    try {
      const ids = await api.providers.quotaIds()
      if (ticket !== generation) return
      failed.value = false
      data.value = ids.map(
        (instanceId) =>
          data.value.find((row) => row.instanceId === instanceId) ?? { instanceId, windows: [], source: 'loading' }
      )
      await Promise.all(ids.map((id) => load(id, force, ticket)))
    } catch {
      if (ticket === generation) failed.value = true
    } finally {
      if (ticket === generation) pending.value = false
    }
  }
  onMounted(() => {
    mounted.value = true
    void refresh()
  })
  onUnmounted(() => {
    generation++
  })
  useInterval(
    () => void refresh(),
    30000,
    () => mounted.value
  )
  watch(
    () => settings.current?.disabled.join(),
    () => void refresh()
  )
  return { data, failed, pending, refresh }
}
