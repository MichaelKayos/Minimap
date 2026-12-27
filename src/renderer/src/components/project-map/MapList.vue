<script setup lang="ts">
// Die Karte als Liste (projektkarte/05): derselbe Inhalt als Baumtabelle (role="treegrid") mit derselben Auswahl. Idee ›
// Feature › Ticket › Session › abgezweigte Session; Worktree und Pull Request als Spalten der Session. Ein Tabstopp:
// hoch und runter durch die Zeilen, rechts auf- oder hinein, links zu oder hinaus, Enter wählt.
import { computed, nextTick, ref, watch } from 'vue'
import type { MapData, MapSessionStatus } from '../../../../shared/project-map'
import { listRows } from '../../project-map/rows'
import type { Index } from '../../project-map/layout'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{
  index: Index
  data: MapData
  texts: MapTexts
  sessionWord: (status: MapSessionStatus) => string
}>()
const selected = defineModel<string | undefined>('selected')
const table = ref<HTMLElement>()
const collapsed = ref(new Set<string>())
const focused = ref<string>()

const rows = computed(() => listRows(props, collapsed.value, selected.value))
watch(selected, (id) => {
  if (id && !rows.value.some((row) => row.id === id)) collapsed.value = new Set()
})
const tabStop = computed(
  () => [focused.value, selected.value].find((id) => rows.value.some((row) => row.id === id)) ?? rows.value[0]?.id
)
const picked = (id?: string) => !!id && selected.value === id
function toggle(id: string, open: boolean): void {
  const next = new Set(collapsed.value)
  if (open) next.delete(id)
  else next.add(id)
  collapsed.value = next
}

function move(id: string): void {
  focused.value = id
  void nextTick(() => table.value?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)?.focus())
}

function onKey(event: KeyboardEvent): void {
  const list = rows.value
  const at = list.findIndex((row) => row.id === tabStop.value)
  const row = list[at]
  if (!row) return
  const keys: Record<string, () => void> = {
    ArrowDown: () => list[at + 1] && move(list[at + 1]!.id),
    ArrowUp: () => list[at - 1] && move(list[at - 1]!.id),
    Home: () => list[0] && move(list[0].id),
    End: () => list.at(-1) && move(list.at(-1)!.id),
    ArrowRight: () =>
      row.children && collapsed.value.has(row.id)
        ? toggle(row.id, true)
        : list[at + 1]?.parent === row.id && move(list[at + 1]!.id),
    ArrowLeft: () =>
      row.children && !collapsed.value.has(row.id) ? toggle(row.id, false) : row.parent && move(row.parent),
    Enter: () => (selected.value = row.target),
    ' ': () => (selected.value = row.target)
  }
  const action = keys[event.key]
  if (!action) return
  event.preventDefault()
  action()
}
</script>

<template>
  <table ref="table" class="map-list" role="treegrid" :aria-label="texts.title" @keydown="onKey">
    <caption v-if="data.dropped">
      {{ texts.dropped(data.dropped) }}
    </caption>
    <thead>
      <tr>
        <th>{{ texts.list.name }}</th>
        <th>{{ texts.list.kind }}</th>
        <th>{{ texts.list.status }}</th>
        <th>{{ texts.list.provider }}</th>
        <th>{{ texts.stages.worktree }}</th>
        <th>{{ texts.stages.pr }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.id"
        :data-row="row.id"
        :class="{ picked: picked(row.target) }"
        :tabindex="tabStop === row.id ? 0 : -1"
        :aria-level="row.level"
        :aria-expanded="row.expanded"
        :aria-selected="picked(row.target)"
        @click="selected = row.target"
        :data-id="row.target"
        @focus="focused = row.id"
      >
        <td class="name" :style="{ paddingInlineStart: `${(row.level - 1) * 16 + 6}px` }">
          <button
            v-if="row.children"
            type="button"
            class="twist"
            tabindex="-1"
            :aria-hidden="true"
            @click.stop="toggle(row.id, collapsed.has(row.id))"
          >
            <AppIcon :name="collapsed.has(row.id) ? 'right' : 'down'" class="small" />
          </button>
          <span v-else class="twist" />
          <span>{{ row.title }}</span>
        </td>
        <td class="muted">{{ row.kind }}</td>
        <td><span class="status-label" :class="row.tone">{{ row.status }}</span></td>
        <td class="muted">{{ row.provider }}</td>
        <td class="muted cut">{{ row.worktree }}</td>
        <td class="muted cut">{{ row.pullRequest }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.map-list {
  width: 100%;
  border-collapse: collapse;
}

th {
  position: sticky;
  top: 0;
  padding: 6px;
  color: var(--muted);
  font-size: var(--text-m);
  font-weight: 500;
  text-align: start;
  background: var(--base);
  border-bottom: 1px solid var(--line);
}

td {
  padding: 5px 6px;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

tr {
  cursor: pointer;
}

tbody tr:hover {
  background: var(--hover);
}

tr.picked {
  background: var(--selected);
}

tr:focus-visible {
  outline: 2px solid var(--line-accent);
  outline-offset: -2px;
}

.name {
  min-width: 18rem;
  white-space: normal;
}

.twist {
  flex: none;
  display: inline-flex;
  vertical-align: middle;
  width: 16px;
  margin-inline-end: 4px;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  font: inherit;
  cursor: pointer;
}

.muted {
  color: var(--muted);
}

.from {
  margin-inline-end: 4px;
  color: var(--muted);
}

.cut {
  max-width: 15rem;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
