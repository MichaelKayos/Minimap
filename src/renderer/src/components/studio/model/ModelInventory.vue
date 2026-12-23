<script setup lang="ts">
import InventoryList from './InventoryList.vue'
import ModelEvidence from './ModelEvidence.vue'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import * as v from 'valibot'
import { studioInventorySchema, type StudioInventory } from '../../../../../shared/studio/inventory'
import { useStudioModelStore } from '../../../stores/studio-model'
import { useProductMessages } from '../../../composables/use-product-messages'
import { currentLanguage } from '../../../composables/use-i18n'
import { inventoryEntries } from '../../../studio/model-inventory'

const props = defineProps<{ environment?: string | undefined }>()
const messages = useProductMessages()
const t = computed(() => messages.value.activity)
const store = useStudioModelStore()
const schema = v.pipe(v.string(), v.parseJson(), studioInventorySchema)
const snapshot = shallowRef<StudioInventory>()
const error = ref<'denied' | 'invalid'>()
const at = ref(0)
const refresh = ref(0)
const query = ref('')
const activeOnly = ref(false)
const filters = [
  'all',
  'providers',
  'instances',
  'watchers',
  'polling',
  'timers',
  'observers',
  'subscriptions',
  'reactive',
  'unassigned'
] as const
const entries = computed(() => (snapshot.value ? inventoryEntries(snapshot.value, t.value) : []))
let activity: ReturnType<typeof store.activity.start> | undefined
onScopeDispose(() => activity?.dispose())
const groups = computed(() =>
  filters.map((id) => {
    const label = id === 'all' ? messages.value.all : t.value[id]
    const count = entries.value.filter((row) => matches(row, id)).length
    return { id, label: `${label} (${count})` }
  })
)
function matches(row: ReturnType<typeof inventoryEntries>[number], id: (typeof filters)[number]) {
  const item = row.registration ?? row.watcher
  if (activeOnly.value && (!item || item.ended !== undefined)) return false
  if (id === 'unassigned') return row.unassigned
  return id === 'all' || id === row.group
}
const filter = ref<(typeof filters)[number]>('all')
const loading = computed(() => !snapshot.value && !error.value)
const rows = computed(() => {
  if (!snapshot.value) return []
  const text = query.value.trim().toLowerCase()
  return entries.value
    .filter((row) => matches(row, filter.value))
    .filter((row) => [row.name, row.kind, row.state, row.key].some((value) => value.toLowerCase().includes(text)))
})
const time = (stamp: number) => new Date(stamp).toLocaleString(currentLanguage())

watch(
  [() => props.environment, refresh],
  async ([environment], [previous], cleanup) => {
    if (environment !== previous) {
      activity?.dispose()
      activity = environment ? store.activity.start(environment, 'inventoryRefresh') : undefined
    }
    activity?.notify()
    let stale = false
    cleanup(() => {
      stale = true
    })
    snapshot.value = undefined
    error.value = undefined
    if (!environment) return
    const raw = await store.inventory(environment).catch(() => undefined)
    if (stale) return
    const parsed = v.safeParse(schema, raw)
    if (!parsed.success) {
      error.value = raw === '' ? 'denied' : 'invalid'
      return
    }
    at.value = Date.now()
    snapshot.value = {
      ...parsed.output,
      registrations: [...parsed.output.registrations, ...store.activity.read(environment)]
    }
  },
  { immediate: true }
)
</script>
<template>
  <section class="inventory" :aria-label="t.heading">
    <header>
      <h3>{{ t.heading }}</h3>
      <button v-if="environment" type="button" class="button" :disabled="loading" @click="refresh++">
        {{ t.refresh }}
      </button>
    </header>
    <p v-if="!environment">{{ t.noProject }}</p>
    <p v-else-if="error" role="alert">{{ t[error] }}</p>
    <p v-else-if="!snapshot" role="status">{{ messages.loading }}</p>
    <template v-else>
      <p>{{ t.scope }} <span role="status">{{ t.at }} · {{ time(at) }}</span></p>
      <div class="filters">
        <input v-model="query" type="search" :aria-label="t.search" :placeholder="t.search" />
        <select v-model="filter" :aria-label="messages.filter">
          <option v-for="group in groups" :key="group.id" :value="group.id">
            {{ group.label }}
          </option>
        </select>
      </div>
      <label><input v-model="activeOnly" type="checkbox" /> {{ t.activeOnly }}</label>
      <p>{{ t.scopeHint }}</p>
      <InventoryList :snapshot="snapshot" :rows="rows" />
    </template>
    <ModelEvidence v-if="environment" :environment="environment" />
  </section>
</template>
<style scoped>
.inventory {
  container-type: inline-size;
}
header {
  flex-wrap: wrap;
}
.filters input,
.filters select {
  min-width: 0;
  max-width: 100%;
}
header,
.filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.filters {
  flex-wrap: wrap;
  margin: 18px 0;
}
input[type='search'] {
  flex: 1 1 200px;
}
h3 {
  margin: 0;
  font-size: var(--text-l);
}
p {
  color: var(--muted);
}
</style>
