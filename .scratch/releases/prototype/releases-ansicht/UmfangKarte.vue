<script setup lang="ts">
/**
 * Ein Eintrag im Umfang eines Releases als Karte einer Bahn (D14): ein Epic als Behälter mit seinen Features zum
 * Aufklappen, ein Feature mit seinem Stand, ein Ticket mit seinem Zustand als Wort. Die Höhe hängt nicht von der Zahl
 * der Tickets ab. Ziehen verschiebt die Karte in ein anderes Release (D15); „⋯“ bietet dasselbe ohne Maus.
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import EpicStand from '@src/renderer/src/components/workflow/EpicStand.vue'
import type { ScopeEntry } from './daten'
import { useDraft } from './kontext'
import { standOf } from './planung'
import ZustandWort from './ZustandWort.vue'

const props = defineProps<{ entry: ScopeEntry; version: string; fixed?: boolean }>()

const { planning, view, t } = useDraft()

const id = computed(() => `${props.version}:${props.entry.kind}:${props.entry.id}`)
const found = computed(() => planning.found(props.entry))
const tickets = computed(() => planning.ticketsOf(props.entry))
const stand = computed(() => standOf(tickets.value))
const ticket = computed(() => (props.entry.kind === 'ticket' ? planning.ticketOf(props.entry.id) : undefined))
const members = computed(() => (props.entry.kind === 'epic' ? planning.featuresOf(props.entry.id) : []))
const open = computed(() => view.expanded.has(id.value))
const title = computed(() => planning.titleOf(props.entry))
const shared = computed(() => (ticket.value ? planning.releasesOfTicket(ticket.value.id).length : 0))
const fresh = computed(() => planning.isNew(props.version, props.entry))
const reference = computed(() => {
  const one = ticket.value
  if (!one) return ''
  return one.feature ? `${one.feature} #${one.number}` : `#${one.number}`
})

function toggle(): void {
  if (open.value) view.expanded.delete(id.value)
  else view.expanded.add(id.value)
}

function start(event: DragEvent): void {
  if (props.fixed) return event.preventDefault()
  event.dataTransfer?.setData('text/plain', props.entry.id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  requestAnimationFrame(() => (planning.dragged.value = { ...props.entry, from: props.version }))
}

function menu(event: MouseEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  view.menu = { entry: props.entry, from: props.version, x: box.right, y: box.bottom + 4 }
}
</script>

<template>
  <li
    class="scope-card"
    :class="[entry.kind, { fresh, lifted: planning.dragged.value?.id === entry.id && planning.dragged.value.from === version }]"
    :draggable="!fixed"
    :data-card="entry.id"
    @dragstart="start"
    @dragend="planning.dragged.value = undefined"
  >
    <div class="top">
      <button v-if="entry.kind === 'epic' && found" type="button" class="fold" :aria-expanded="open" @click="toggle">
        <span class="glyph" aria-hidden="true"><AppIcon name="layers" /></span>
        <span class="name">
          <strong>{{ title }}</strong>
          <span class="kind">{{ t.kind.epic }} · {{ t.featureCount(members.length) }}</span>
        </span>
        <AppIcon name="down" class="chevron" :class="{ open }" />
      </button>
      <span v-else class="name-row">
        <AppIcon :name="!found ? 'warning' : entry.kind === 'ticket' ? 'ticket' : 'board'" class="kind-icon" />
        <span class="name">
          <span v-if="reference" class="reference">{{ reference }}</span>
          <strong :class="{ id: !found }">{{ title }}</strong>
        </span>
      </span>
      <button v-if="!fixed" type="button" class="icon-button more" :aria-label="t.more(title)" @click="menu">
        <AppIcon name="more" />
      </button>
    </div>

    <p v-if="!found" class="facts">
      <span class="quiet-badge">{{ t.notFound }}</span>
    </p>
    <template v-else-if="ticket">
      <p class="facts">
        <ZustandWort :state="ticket.state" />
        <span v-if="!ticket.feature" class="quiet-badge">{{ t.releaseOnly }}</span>
        <span v-if="shared > 1" class="quiet-badge">{{ t.inReleases(shared) }}</span>
        <span v-if="fresh" class="quiet-badge unsaved">{{ t.unsaved }}</span>
      </p>
    </template>
    <template v-else>
      <div class="stand"><EpicStand :sums="stand" /></div>
      <p v-if="stand.needsYou || stand.running || fresh" class="facts">
        <span v-if="stand.needsYou" class="status-label status-needs-you">
          <span class="status-dot" aria-hidden="true"></span>
          <span class="status-word">{{ t.needsYou(stand.needsYou) }}</span>
        </span>
        <span v-if="stand.running" class="status-label status-running">
          <span class="status-dot" aria-hidden="true"></span>
          <span class="status-word">{{ t.running(stand.running) }}</span>
        </span>
        <span v-if="fresh" class="quiet-badge unsaved">{{ t.unsaved }}</span>
      </p>
      <ul v-if="open" class="members">
        <li v-for="feature in members" :key="feature.id">
          <span class="member-name">{{ feature.title }}</span>
          <span class="member-count"
            >{{ standOf(feature.tickets).closed }}/{{ feature.tickets.length }}</span
          >
        </li>
      </ul>
    </template>
  </li>
</template>

<style scoped>
.scope-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 10px 10px 12px;
  list-style: none;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: grab;
  transition:
    border-color 120ms ease,
    background-color 120ms ease,
    opacity 120ms ease;
}

.scope-card:hover {
  border-color: var(--line-hover);
}

/* Ein Epic ist ein Behälter: stärkerer Rahmen und eigenes Zeichen, wie die Epic-Karte im Feature Backlog. */
.scope-card.epic {
  background: var(--surface);
  border-color: var(--line-strong);
}

.scope-card.fresh {
  border-style: dashed;
  border-color: var(--line-accent);
}

.scope-card.lifted {
  opacity: 0.4;
}

.top {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.fold,
.name-row {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
}

.fold {
  cursor: pointer;
}

.glyph {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  color: var(--accent);
  background: var(--accent-bg);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
}

.glyph .ui-icon,
.kind-icon {
  width: 16px;
  height: 16px;
}

.kind-icon {
  flex: none;
  margin-top: 2px;
  color: var(--muted);
}

.name {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.name strong {
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.epic .name strong {
  font-weight: 700;
}

.name strong.id,
.reference {
  font-family: var(--mono);
  font-size: var(--text-s);
  font-weight: 400;
}

.kind,
.reference {
  color: var(--muted);
  font-size: var(--text-s);
}

.chevron {
  flex: none;
  width: 14px;
  height: 14px;
  margin-top: 7px;
  color: var(--hidden);
  transform: rotate(-90deg);
  transition: transform 150ms ease;
}

.chevron.open {
  transform: none;
}

.more {
  width: 24px;
  height: 24px;
  margin: -2px -4px 0 0;
  opacity: 0;
}

.scope-card:hover .more,
.scope-card:focus-within .more {
  opacity: 1;
}

/* Ohne Zeiger (Touch) gibt es kein Hover: das Menü bleibt sichtbar. */
@media (hover: none) {
  .more {
    opacity: 1;
  }
}

.stand {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.stand :deep(.counts) {
  justify-content: flex-start;
  gap: 2px 12px;
}

/* In der schmalen Karte brechen die Zähler um; der Punkt dazwischen hinge sonst am Zeilenende. */
.stand :deep(.separator) {
  display: none;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
  font-size: var(--text-s);
}

.unsaved {
  color: var(--accent);
  border-color: var(--line-accent);
}

.members {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 6px 0 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.members li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: var(--text-m);
}

.member-name {
  overflow-wrap: anywhere;
}

.member-count {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .scope-card,
  .chevron {
    transition: none;
  }
}
</style>
