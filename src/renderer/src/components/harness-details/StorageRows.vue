<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'

import type { StorageRow } from '../../../../shared/harness/storage'
import { useSessionsStore } from '../../stores/sessions'
import { currentLocale } from '../../composables/use-i18n'
import { maskText } from '../../../../shared/util/mask-secrets'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)

const props = defineProps<{ rows: StorageRow[]; preview?: boolean; disabled?: boolean }>()
const selection = defineModel<string[]>({ default: () => [] })
const sessions = useSessionsStore()
const reveal = ref(false)
function stamp(at: number | null) {
  return at == null ? c.value.undated : new Date(at).toLocaleDateString(currentLocale())
}
function range(rows: StorageRow[]) {
  const dates = rows.flatMap((row) => (row.at == null ? [] : [row.at])).sort((a, b) => a - b)
  const first = stamp(dates[0] ?? null)
  const last = stamp(dates.at(-1) ?? null)
  return first === last ? first : first + ' – ' + last
}
const partial = computed(() => selection.value.length > 0 && selection.value.length < props.rows.length)
const groups = computed(() => {
  const chosen = new Set(selection.value)
  const map = new Map<string, StorageRow[]>()
  for (const row of props.rows) {
    const list = map.get(row.session) ?? []
    list.push(row)
    map.set(row.session, list)
  }
  return Array.from(map, ([id, rows]) => ({
    id,
    rows,
    name: maskText(sessions.sessions?.find((s) => s.id === id)?.title || id),
    bytes: rows.reduce((n, r) => n + r.bytes, 0).toLocaleString(),
    range: range(rows),
    selection: props.preview ? '' : ' · ' + c.value.selected(rows.filter((r) => chosen.has(r.id)).length)
  }))
})
function label(row: StorageRow) {
  if (!row.path) return c.value.excludedPath
  return reveal.value ? row.path : c.value.file + ' · ' + row.sequence
}
function cause(row: StorageRow) {
  if (!props.preview || !row.cause) return ''
  return ' · ' + (row.cause === 'size' ? c.value.sizeLimit : c.value[row.cause])
}
function toggle(event: Event) {
  if (event.target instanceof HTMLInputElement)
    selection.value = event.target.checked ? props.rows.map((r) => r.id) : []
}
</script>
<template>
  <section class="storage-rows">
    <p v-if="!rows.length">{{ preview ? c.release + ' · 0' : c.emptyStorage }}</p>
    <div v-else class="options">
      <label v-if="!preview"
        ><input
          type="checkbox"
          :disabled="disabled"
          :indeterminate="partial"
          :checked="selection.length === rows.length"
          @change="toggle"
        />
        {{ c.selectAll }}</label
      >
      <label><input type="checkbox" v-model="reveal" /> {{ c.revealPaths }}</label>
    </div>
    <details v-for="group in groups" :key="group.id" :open="preview">
      <summary>
        {{ group.name }} · {{ group.bytes }} {{ c.bytes
        }}<small>{{ group.range }} · {{ c.diff }} · {{ group.rows.length }} {{ group.selection }}</small>
      </summary>
      <label v-for="row in group.rows" :key="row.id" class="storage-record">
        <input v-if="!preview" type="checkbox" v-model="selection" :disabled="disabled" :value="row.id" />
        <span
          >{{ c.turn }} {{ row.ordinal }} · {{ label(row)
          }}<small>{{ stamp(row.at) }} · {{ row.bytes.toLocaleString() }} {{ c.bytes }} {{ cause(row) }}</small></span
        >
      </label>
    </details>
  </section>
</template>
<style scoped>
.options {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
details {
  border-block-start: 1px solid var(--line);
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  padding: 12px 0;
  font-weight: 600;
}
small {
  display: block;
  color: var(--muted);
  font-size: 12px;
  font-weight: 400;
}
.storage-record {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 8px;
}
.storage-record:hover {
  background: var(--hover);
}
</style>
