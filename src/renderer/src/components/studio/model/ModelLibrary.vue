<script setup lang="ts">
import { markingTable } from '../../../../../shared/studio/marking-definition'
import { computed, ref } from 'vue'
import ModelImpact from './ModelImpact.vue'
import LibraryDetail from './LibraryDetail.vue'
import { useProductMessages } from '../../../composables/use-product-messages'
import { library, visibleEntries, type EntryKind, type ModelEntry } from '../../../studio/model-library'
import type { ProductModel } from '../../../../../shared/studio/product-model'

const props = defineProps<{
  model: ProductModel
  revision: number
  environment?: string | undefined
  initial?: string | undefined
}>()
const emit = defineEmits<{ open: [entry: ModelEntry] }>()
const t = useProductMessages()
const filter = ref<EntryKind | 'all'>('all')
const query = ref('')
const provided = computed(() => library(props.model, t.value))
const rows = computed(() => provided.value.filter((row) => row.status !== 'denied'))
const matches = computed(() => visibleEntries(rows.value, filter.value, query.value))
const selected = ref(props.initial ?? markingTable.id)
const previous = ref<string[]>([])
const current = computed(() => rows.value.find((item) => item.id === selected.value))
const related = computed(() => {
  const entry = current.value
  if (!entry || entry.status === 'denied') return []
  return rows.value.filter((r) => entry.links.includes(r.id) || r.links.includes(entry.id))
})
function choose(id: string) {
  if (id === selected.value) return
  previous.value = [...previous.value.slice(-30), selected.value]
  selected.value = id
}
function back() {
  const id = previous.value.pop()
  if (id) selected.value = id
}
function display(row: ModelEntry) {
  return row.status === 'denied' ? t.value.denied : row.title
}
function origin(row: ModelEntry) {
  return row.own ? t.value.own : t.value.builtin
}
function label(row: ModelEntry) {
  return row.status ? t.value[row.status] : origin(row)
}
const kinds = ['all', 'object', 'property', 'action', 'test'] as const
</script>
<template>
  <div class="library">
    <aside>
      <div class="filters">
        <input v-model="query" type="search" :placeholder="t.search" :aria-label="t.search" />
        <select v-model="filter" :aria-label="t.filter">
          <option v-for="k in kinds" :key="k" :value="k">{{ t[k] }}</option>
        </select>
      </div>
      <p v-if="!matches.length" role="status">{{ t.nothing }}</p>
      <button
        v-for="r in matches"
        :key="r.id"
        class="entry"
        type="button"
        :aria-current="r.id === current?.id"
        @click="choose(r.id)"
      >
        <strong>{{ display(r) }}</strong>
        <small>{{ t[r.kind] }} · {{ label(r) }}</small>
      </button>
    </aside>
    <LibraryDetail
      v-if="current"
      :current="current"
      :can-back="!!previous.length"
      :environment="environment"
      :revision="revision"
      @back="back"
      @open="(entry) => emit('open', entry)"
    >
      <section v-if="related.length">
        <h4>{{ t.related }}</h4>
        <button v-for="entry in related" :key="entry.id" type="button" class="link" @click="choose(entry.id)">
          {{ display(entry) }}<small>{{ t[entry.kind] }} →</small>
        </button>
      </section>
      <ModelImpact
        v-if="environment"
        :key="environment"
        :environment="environment"
        :entries="provided"
        :selected="current.id"
        @choose="choose"
      />
    </LibraryDetail>
    <p v-else role="status">{{ t.missing }}</p>
  </div>
</template>
<style scoped>
.library {
  display: grid;
  grid-template-columns: minmax(220px, 32%) minmax(0, 1fr);
  gap: clamp(16px, 4cqi, 54px);
  align-items: start;
}
.filters {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.filters input {
  flex: 1 1 180px;
  min-width: min(180px, 100%);
}
.entry,
.link {
  display: flex;
  width: 100%;
  gap: 4px;
  text-align: start;
  padding: 12px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  color: inherit;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.entry {
  flex-direction: column;
  border-radius: var(--radius-m);
}
.link {
  justify-content: space-between;
  align-items: center;
  padding-inline: 0;
}
.entry:hover,
.link:hover,
.entry[aria-current='true'] {
  background: var(--inset);
}
.entry[aria-current='true'] {
  box-shadow: inset 3px 0 var(--accent);
}
small {
  font-size: var(--text-s);
  color: var(--muted);
}
h4 {
  margin: 20px 0 6px;
}
@container (width < 620px) {
  .library {
    grid-template-columns: 1fr;
  }
  aside {
    max-height: 240px;
    overflow: auto;
  }
}
</style>
