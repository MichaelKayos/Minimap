<script setup lang="ts">
/**
 * Der Backlog links auf der Planungsfläche (D14): Epics, ihre Features und deren Tickets als Baum, dazu „Weitere
 * Features“. Jede Zeile lässt sich auf eine Bahn ziehen; „⋯“ plant ohne Maus ein. „nicht eingeplant“ zeigt nur,
 * was keinem offenen Release gehört. Eine Karte aus einer Bahn hier ablegen nimmt sie aus dem Umfang (D15).
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import type { ScopeEntry } from './daten'
import { useDraft } from './kontext'

interface Row extends ScopeEntry {
  title: string
  depth: number
  children: boolean
  count: number
  planned: string[]
  reference: string
}

const { planning, view, t } = useDraft()

const needle = computed(() => view.query.trim().toLowerCase())
const matches = (text: string): boolean => !needle.value || text.toLowerCase().includes(needle.value)
const key = (entry: ScopeEntry): string => `${entry.kind}:${entry.id}`
const shown = (entry: ScopeEntry): boolean => !view.unplannedOnly || planning.hasUnplanned(entry)

function featureRows(id: string, depth: number): Row[] {
  const feature = planning.featureOf(id)
  if (!feature) return []
  const entry: ScopeEntry = { kind: 'feature', id }
  const tickets = feature.tickets.filter(
    (ticket) =>
      (matches(ticket.title) || matches(feature.title)) &&
      (!view.unplannedOnly || !planning.releasesOfTicket(ticket.id).length)
  )
  if (!shown(entry) || (!matches(feature.title) && !tickets.length)) return []
  const open = view.expanded.has(key(entry)) || (!!needle.value && !matches(feature.title))
  const row: Row = {
    ...entry,
    title: feature.title,
    depth,
    children: feature.tickets.length > 0,
    count: feature.tickets.length,
    planned: planning.plannedIn(entry),
    reference: ''
  }
  if (!open) return [row]
  return [
    row,
    ...tickets.map((ticket) => ({
      kind: 'ticket' as const,
      id: ticket.id,
      title: ticket.title,
      depth: depth + 1,
      children: false,
      count: 0,
      planned: planning.releasesOfTicket(ticket.id),
      reference: `#${ticket.number}`
    }))
  ]
}

const groups = computed(() => {
  const epics = planning.epics.flatMap((epic) => {
    const entry: ScopeEntry = { kind: 'epic', id: epic.id }
    const members = planning.featuresOf(epic.id)
    const open = view.expanded.has(key(entry)) || !!needle.value
    const below = members.flatMap((feature) => featureRows(feature.id, 1))
    const self = matches(epic.title)
    if (!shown(entry) || (!self && !below.length)) return []
    const row: Row = {
      ...entry,
      title: epic.title,
      depth: 0,
      children: members.length > 0,
      count: members.length,
      planned: planning.plannedIn(entry),
      reference: ''
    }
    return [row, ...(open ? below : [])]
  })
  const loose = planning.features.filter((feature) => !feature.epic).flatMap((feature) => featureRows(feature.id, 0))
  return { epics, loose }
})

const empty = computed(() => !groups.value.epics.length && !groups.value.loose.length)
const returning = computed(() => !!planning.dragged.value?.from)

function toggle(row: Row): void {
  const id = key(row)
  if (view.expanded.has(id)) view.expanded.delete(id)
  else view.expanded.add(id)
}

function start(row: Row, event: DragEvent): void {
  event.dataTransfer?.setData('text/plain', row.id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copyMove'
  requestAnimationFrame(() => (planning.dragged.value = { kind: row.kind, id: row.id }))
}

function menu(row: Row, event: MouseEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  view.menu = { entry: { kind: row.kind, id: row.id }, x: box.right, y: box.bottom + 4 }
}

function allow(event: DragEvent): void {
  if (returning.value) event.preventDefault()
}

function drop(event: DragEvent): void {
  const entry = planning.dragged.value
  if (!entry?.from) return
  event.preventDefault()
  planning.remove(entry.from, entry)
  planning.dragged.value = undefined
}

const icon = { epic: 'layers', feature: 'board', ticket: 'ticket' } as const
</script>

<template>
  <aside class="backlog" :class="{ returning }" :aria-label="t.backlog" @dragover="allow" @drop="drop">
    <header>
      <div class="first">
        <h2>{{ t.backlog }}</h2>
        <button type="button" class="filter" :aria-pressed="view.unplannedOnly" @click="view.unplannedOnly = !view.unplannedOnly">
          <AppIcon name="filter" />{{ t.unplannedOnly }}
        </button>
      </div>
      <label class="search-field">
        <AppIcon name="search" class="search-glyph" />
        <input v-model="view.query" type="search" :placeholder="t.search" :aria-label="t.search" />
      </label>
    </header>

    <div class="tree">
      <p v-if="empty" class="none">{{ view.query ? t.noMatches : t.allPlanned }}</p>
      <template v-for="(rows, name) in groups" :key="name">
        <h3 v-if="name === 'loose' && rows.length">{{ t.looseFeatures }}</h3>
        <ul v-if="rows.length">
          <li
            v-for="row in rows"
            :key="`${row.kind}:${row.id}`"
            class="row"
            :class="[row.kind, { lifted: planning.dragged.value?.id === row.id && !planning.dragged.value.from }]"
            :style="{ '--depth': row.depth }"
            draggable="true"
            :data-row="row.id"
            @dragstart="start(row, $event)"
            @dragend="planning.dragged.value = undefined"
          >
            <button
              v-if="row.children"
              type="button"
              class="twist"
              :aria-expanded="view.expanded.has(`${row.kind}:${row.id}`)"
              :aria-label="row.title"
              @click="toggle(row)"
            >
              <AppIcon name="down" :class="{ open: view.expanded.has(`${row.kind}:${row.id}`) || !!view.query }" />
            </button>
            <span v-else class="twist" aria-hidden="true"></span>
            <AppIcon :name="icon[row.kind]" class="kind-icon" />
            <span class="title">
              <span v-if="row.reference" class="reference">{{ row.reference }}</span>
              {{ row.title }}
            </span>
            <span v-if="row.planned.length" class="planned">{{ row.planned.join(', ') }}</span>
            <span v-else-if="row.count" class="count">{{ row.count }}</span>
            <button type="button" class="icon-button more" :aria-label="t.more(row.title)" @click="menu(row, $event)">
              <AppIcon name="more" />
            </button>
          </li>
        </ul>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.backlog {
  display: flex;
  flex: 0 0 clamp(216px, 24%, 280px);
  flex-direction: column;
  min-height: 0;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  transition: border-color 120ms ease;
}

.backlog.returning {
  border-style: dashed;
  border-color: var(--line-accent);
}

header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 12px 10px 14px;
  border-bottom: 1px solid var(--line);
}

.first {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 700;
}

.filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
  padding: 0 8px;
  font: inherit;
  font-size: var(--text-s);
  color: var(--muted);
  background: transparent;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
  cursor: pointer;
}

.filter:hover {
  color: var(--text);
  border-color: var(--line-hover);
}

.filter[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
  border-color: var(--line-accent);
}

.filter .ui-icon {
  width: 12px;
  height: 12px;
}

.search-field {
  align-items: center;
}

.search-field input {
  width: 100%;
  min-height: 30px;
  padding: 4px 8px 4px 28px;
  font: inherit;
  font-size: var(--text-m);
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.search-field .search-glyph {
  position: absolute;
  left: 8px;
  width: 14px;
  height: 14px;
  color: var(--hidden);
  pointer-events: none;
}

.tree {
  flex: 1;
  min-height: 0;
  padding: 6px;
  overflow-y: auto;
}

.tree ul {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

h3 {
  margin: 14px 8px 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.none {
  margin: 16px 8px;
  color: var(--hidden);
  font-size: var(--text-m);
}

.row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 2px 0 calc(2px + var(--depth) * 16px);
  border-radius: var(--radius-s);
  cursor: grab;
}

.row:hover {
  background: var(--hover);
}

.row.lifted {
  opacity: 0.4;
}

.twist {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 24px;
  padding: 0;
  color: var(--hidden);
  background: none;
  border: 0;
  cursor: pointer;
}

.twist .ui-icon {
  width: 12px;
  height: 12px;
  transform: rotate(-90deg);
  transition: transform 150ms ease;
}

.twist .ui-icon.open {
  transform: none;
}

.kind-icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.epic .kind-icon {
  color: var(--accent);
}

.title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: var(--text-m);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.epic .title {
  font-weight: 600;
}

.reference {
  margin-right: 2px;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.count,
.planned {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.planned {
  padding: 0 6px;
  color: var(--muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.more {
  width: 24px;
  height: 24px;
  opacity: 0;
}

.row:hover .more,
.row:focus-within .more {
  opacity: 1;
}

/* Ohne Zeiger (Touch) gibt es kein Hover: das Menü bleibt sichtbar. */
@media (hover: none) {
  .more {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .backlog,
  .twist .ui-icon {
    transition: none;
  }
}
</style>
