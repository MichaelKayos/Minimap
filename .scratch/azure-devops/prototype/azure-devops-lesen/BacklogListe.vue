<script setup lang="ts">
/** Work Items als Baum (role="tree", ein Tabstopp, Pfeiltasten). Treffer des Filters behalten ihre Eltern. */
import { computed, nextTick, onMounted, ref } from 'vue'
import SessionTreeChevron from '@src/renderer/src/components/sessions/SessionTreeChevron.vue'
import type { WorkItem } from './daten'
import { useTexte } from './texte'

const props = defineProps<{ items: WorkItem[]; collapsed: boolean; focused?: number | undefined }>()
const emit = defineEmits<{ open: [item: WorkItem] }>()
const t = useTexte()
const query = ref('')
const type = ref('')
const status = ref('')
const byId = computed(() => new Map(props.items.map((item) => [item.id, item])))
const children = computed(() => {
  const groups = new Map<number, WorkItem[]>()
  for (const item of props.items) {
    // Ein Elternteil außerhalb der Liste zählt nicht: Das Work Item steht oben.
    const parent = item.parent && byId.value.has(item.parent) ? item.parent : 0
    const group = groups.get(parent)
    if (group) group.push(item)
    else groups.set(parent, [item])
  }
  return groups
})
const parents = computed(() => [...children.value.keys()].filter(Boolean))
const closed = ref(new Set<number>(props.collapsed ? parents.value : []))
const types = computed(() => [...new Set(props.items.map((item) => item.type))].sort())
const statuses = computed(() => [...new Set(props.items.map((item) => item.state))].sort())
const filtering = computed(() => !!(query.value.trim() || type.value || status.value))
const matches = (item: WorkItem) =>
  (!type.value || item.type === type.value) &&
  (!status.value || item.state === status.value) &&
  `${item.id} ${item.title}`.toLowerCase().includes(query.value.trim().toLowerCase())
const visible = computed(() => {
  const ids = new Set<number>()
  for (const hit of props.items.filter(matches))
    for (let item: WorkItem | undefined = hit; item && !ids.has(item.id); item = byId.value.get(item.parent ?? 0))
      ids.add(item.id)
  return ids
})
interface Row {
  item: WorkItem
  level: number
  count: number
  open: boolean
}
const rows = computed(() => {
  const list: Row[] = []
  const add = (parent: number, level: number) => {
    for (const item of children.value.get(parent) ?? []) {
      if (!visible.value.has(item.id)) continue
      const count = children.value.get(item.id)?.length ?? 0
      const open = count > 0 && (filtering.value || !closed.value.has(item.id))
      list.push({ item, level, count, open })
      if (open) add(item.id, level + 1)
    }
  }
  add(0, 1)
  return list
})
const current = ref(props.focused)
const tabStop = computed(() =>
  rows.value.some((row) => row.item.id === current.value) ? current.value : rows.value[0]?.item.id
)
const tree = ref<HTMLElement>()
async function focus(row: Row | undefined) {
  if (!row) return
  current.value = row.item.id
  await nextTick()
  tree.value?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
}
// Zurück aus der Datei: Der Fokus steht wieder auf ihrer Zeile.
onMounted(() => void focus(rows.value.find((row) => row.item.id === props.focused)))
function toggle(row: Row) {
  if (!row.count || filtering.value) return
  const next = new Set(closed.value)
  if (!next.delete(row.item.id)) next.add(row.item.id)
  closed.value = next
}
function right(row: Row, index: number) {
  if (row.open) void focus(rows.value[index + 1])
  else toggle(row)
}
function left(row: Row, index: number) {
  if (row.open && !filtering.value) toggle(row)
  else void focus(rows.value.slice(0, index).findLast((other) => other.level < row.level))
}
function press(event: KeyboardEvent, row: Row, index: number) {
  const moves: Record<string, () => void> = {
    ArrowDown: () => void focus(rows.value[index + 1]),
    ArrowUp: () => void focus(rows.value[index - 1]),
    Home: () => void focus(rows.value[0]),
    End: () => void focus(rows.value.at(-1)),
    ArrowRight: () => right(row, index),
    ArrowLeft: () => left(row, index),
    Enter: () => emit('open', row.item)
  }
  const move = moves[event.key]
  if (!move) return
  event.preventDefault()
  move()
}
function toggleAll() {
  closed.value = new Set(closed.value.size ? [] : parents.value)
}
function reset() {
  query.value = ''
  type.value = ''
  status.value = ''
}
</script>

<template>
  <div>
    <div class="filters">
      <input v-model="query" type="search" :placeholder="t.search" :aria-label="t.search" />
      <select v-model="type" :aria-label="t.type">
        <option value="">{{ t.type }} · {{ t.all }}</option>
        <option v-for="name in types" :key="name">{{ name }}</option>
      </select>
      <select v-model="status" :aria-label="t.status">
        <option value="">{{ t.status }} · {{ t.all }}</option>
        <option v-for="name in statuses" :key="name">{{ name }}</option>
      </select>
      <button class="button quiet" :disabled="filtering" @click="toggleAll">
        {{ closed.size ? t.expandAll : t.collapseAll }}
      </button>
    </div>
    <div v-if="!rows.length" class="filters">
      <p role="status">{{ t.noHits }}</p>
      <button class="button" @click="reset">{{ t.reset }}</button>
    </div>
    <ul v-else ref="tree" role="tree" :aria-label="t.title">
      <li
        v-for="(row, index) in rows"
        :key="row.item.id"
        role="treeitem"
        class="row"
        :class="{ context: filtering && !matches(row.item) }"
        :style="{ '--level': row.level - 1 }"
        :aria-level="row.level"
        :aria-expanded="row.count ? row.open : undefined"
        :tabindex="row.item.id === tabStop ? 0 : -1"
        @focus="current = row.item.id"
        @keydown="press($event, row, index)"
        @click="emit('open', row.item)"
      >
        <span class="toggle" @click.stop="toggle(row)"
          ><SessionTreeChevron :path="row.count ? (row.open ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5') : undefined"
        /></span>
        <span class="type">{{ row.item.type }}</span>
        <span class="name"
          ><span class="id">{{ row.item.id }}</span> {{ row.item.title }}
          <small v-if="row.count && !row.open">{{ row.count }}</small></span
        >
        <span class="side"
          ><span v-if="row.item.edited">{{ t.edited }}</span
          ><span v-if="row.item.assigned">{{ row.item.assigned }}</span
          ><span class="state">{{ row.item.state }}</span></span
        >
      </li>
    </ul>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.filters input {
  flex: 1;
  min-width: 145px;
}
.filters select {
  max-width: min(100%, 200px);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 7px 8px 7px calc(4px + var(--level) * 20px);
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.row:hover {
  background: var(--hover);
}
.row:focus-visible {
  outline-offset: -2px;
}
.row.context .name {
  color: var(--muted);
}
.toggle {
  align-self: center;
  padding: 4px;
}
.type {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}
.name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.id {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.name small,
.side {
  color: var(--muted);
  font-size: var(--text-s);
}
.side {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px 14px;
  max-width: 45%;
}
.state {
  min-width: 64px;
  color: var(--text);
}
@container (max-width: 640px) {
  .row {
    flex-wrap: wrap;
  }
  .name {
    flex-basis: 60%;
  }
  .side {
    justify-content: flex-start;
    width: 100%;
    max-width: none;
    padding-left: 28px;
  }
}
</style>
