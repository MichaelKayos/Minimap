<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { applyChoice, visibleRows, changeSelection, totals, bytesLabel } from '../../outside-import/plan'
import { useImportStore } from '../../stores/outside-import'
import ImportRow from './ImportRow.vue'
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
const collapsed = ref(new Set<string>())
const indices = computed(() => visibleRows(store.rows, collapsed.value))
const summary = computed(() => totals(store.rows))
const top = ref(0)
const list = useTemplateRef('list')
const rowHeight = 64
const first = computed(() => Math.max(0, Math.floor(top.value / rowHeight) - 2))
const windowRows = computed(() =>
  indices.value.slice(first.value, first.value + 12).map((index) => ({ index, row: store.rows[index]! }))
)
function toggle(path: string) {
  if (!collapsed.value.delete(path)) collapsed.value.add(path)
}
function navigate(event: KeyboardEvent) {
  const current = Number((event.target as HTMLElement).closest('[data-position]')?.getAttribute('data-position') ?? -1)
  const next = Math.max(0, Math.min(indices.value.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)))
  if (!list.value) return
  event.preventDefault()
  list.value.scrollTop = next * rowHeight
  top.value = list.value.scrollTop
  void nextTick(() =>
    list.value?.querySelector<HTMLElement>('[data-position="' + next + '"]')?.focus({ preventScroll: true })
  )
}
watch(
  () => store.scanId,
  () => {
    collapsed.value.clear()
    top.value = 0
  }
)
</script>
<template>
  <div>
    <p role="status">{{ t.summary(summary.files, bytesLabel(summary.bytes), summary.conflicts) }}</p>
    <label v-if="summary.conflicts && !store.scanning"
      >{{ t.all }}
      <select
        :value="'ask'"
        @change="applyChoice(store.rows, ($event.target as HTMLSelectElement).value as typeof store.options.conflict)"
      >
        <option v-for="(label, key) in t.choices" :key="key" :value="key">{{ label }}</option>
      </select></label
    >
    <p v-if="store.partial">{{ t.partial }}</p>
    <div
      ref="list"
      class="list"
      tabindex="0"
      @scroll="top = list?.scrollTop ?? 0"
      @keydown.down.self="navigate"
      @keydown.up.self="navigate"
    >
      <div :style="{ height: indices.length * rowHeight + 'px' }">
        <div :style="{ transform: 'translateY(' + first * rowHeight + 'px)' }">
          <div
            v-for="({ row, index }, offset) in windowRows"
            :key="index"
            :data-position="first + offset"
            :data-target="row.item.target"
            tabindex="-1"
            class="row"
            :style="{ paddingLeft: 8 + Math.min(5, row.item.target.split('/').length - 1) * 12 + 'px' }"
            @keydown.down.self="navigate"
            @keydown.up.self="navigate"
          >
            <button
              v-if="row.item.directory"
              type="button"
              class="fold"
              :aria-label="row.item.target"
              :aria-expanded="!collapsed.has(row.item.target)"
              @click="toggle(row.item.target)"
            >
              {{ collapsed.has(row.item.target) ? '▸' : '▾' }}
            </button>
            <input
              type="checkbox"
              :aria-label="row.item.target"
              :checked="row.selected"
              :disabled="
                store.scanning ||
                (row.item.status !== 'pending' && (!row.item.directory || row.item.conflict !== 'none'))
              "
              @change="changeSelection(store.rows, index, !row.selected)"
              @keydown.down="navigate"
              @keydown.up="navigate"
            />
            <ImportRow :index="index" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.list {
  max-height: 384px;
  overflow: auto;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  height: 64px;
  border-bottom: 1px solid var(--line);
  padding-right: 8px;
}
.row:hover,
.row:focus-within {
  background: var(--hover);
}
.fold {
  background: none;
  color: var(--text);
  border: 0;
}
</style>
