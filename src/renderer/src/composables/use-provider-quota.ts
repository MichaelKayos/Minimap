import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import type { ProviderQuota, QuotaAge } from '../../../shared/provider-quota'
import { api } from '../app/api'
import { storeToRefs } from 'pinia'
import { useAccountsStore } from '../stores/accounts'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useInterval } from './use-dom-event'

type Row = Omit<ProviderQuota, 'source'> & { source: ProviderQuota['source'] | 'loading' }

/** Der Startdialog ging auf (mehrere-konten/09, Q16): frische Werte je Konto, höchstens eine Minute alt. */
export async function readQuotaForStart(): Promise<void> {
  const ids = await api.providers.quotaIds().catch(() => [])
  await Promise.allSettled(ids.map((instanceId) => api.providers.quota({ instanceId, age: 'recent' })))
}

export function useProviderQuota() {
  const settings = useProviderSettingsStore()
  const { accounts, names } = storeToRefs(useAccountsStore())
  const data = shallowRef<Row[]>([])
  const failed = ref(false)
  const pending = ref(false)
  const mounted = ref(false)
  let generation = 0
  async function load(instanceId: ProviderQuota['instanceId'], age: QuotaAge, ticket: number) {
    const result = await api.providers
      .quota({ instanceId, age })
      .catch(() => ({ instanceId, source: 'unavailable' as const, windows: [] }))
    if (ticket === generation) data.value = data.value.map((item) => (item.instanceId === instanceId ? result : item))
  }
  async function refresh(age: QuotaAge = 'cached') {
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
      await Promise.all(ids.map((id) => load(id, age, ticket)))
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
  // Ein Konto kam dazu oder ging; ein neuer Name fragt nichts ab.
  watch(
    () => accounts.value.map(({ id }) => id).join(),
    (_ids, before) => {
      if (before) void refresh()
    }
  )
  return { data, accounts, names, failed, pending, refresh }
}
