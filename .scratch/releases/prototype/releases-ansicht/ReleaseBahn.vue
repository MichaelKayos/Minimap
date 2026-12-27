<script setup lang="ts">
/**
 * Die Bahn eines offenen Releases auf der Planungsfläche (D14): Kopf mit Version, Name, Zieldatum, Status und Stand
 * als Wort, darunter die Einträge des Umfangs als Karten. Eine Karte ablegen nimmt sie in den Umfang; die Version
 * öffnet die Seite des Releases, „Neues Ticket …“ legt eines im Release an (D17).
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import type { Release } from './daten'
import { useDates, useDraft } from './kontext'
import { daysUntil, standOf } from './planung'
import UmfangKarte from './UmfangKarte.vue'

const props = defineProps<{ release: Release }>()

const { planning, view, t } = useDraft()
const date = useDates()

const stand = computed(() => standOf(planning.releaseTickets(props.release)))
const days = computed(() => (props.release.planned ? daysUntil(props.release.planned) : undefined))
const accepting = computed(() => planning.accepts(props.release.version, planning.dragged.value))
const over = computed(() => accepting.value && planning.target.value === props.release.version)
const ghost = computed(() => (over.value && planning.dragged.value ? planning.titleOf(planning.dragged.value) : ''))

function allow(event: DragEvent): void {
  if (!accepting.value) return
  event.preventDefault()
  planning.target.value = props.release.version
}

function leave(event: DragEvent): void {
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as HTMLElement).contains(next)) return
  if (planning.target.value === props.release.version) planning.target.value = undefined
}

function drop(event: DragEvent): void {
  const entry = planning.dragged.value
  if (!entry || !accepting.value) return
  event.preventDefault()
  planning.drop(props.release.version, entry)
  planning.dragged.value = undefined
  planning.target.value = undefined
}
</script>

<template>
  <section
    class="lane"
    :class="{ accepting, over }"
    :aria-label="`${release.version} ${release.name}`"
    :data-lane="release.version"
    @dragover="allow"
    @dragleave="leave"
    @drop="drop"
  >
    <header>
      <div class="first">
        <button type="button" class="version" @click="view.page = release.version">
          {{ release.version }}<AppIcon name="arrow" class="go" />
        </button>
        <span class="status">{{ t.status[release.status] }}</span>
      </div>
      <p class="name">{{ release.name }}</p>
      <p class="date" :class="{ late: days !== undefined && days < 0 }">
        <template v-if="release.planned && days !== undefined">
          <AppIcon v-if="days < 0" name="warning" />
          <span>{{ date(release.planned) }}</span>
          <span class="sep" aria-hidden="true">·</span>
          <span class="when">{{ days < 0 ? t.overdue(-days) : t.inDays(days) }}</span>
        </template>
        <template v-else>{{ t.noDate }}</template>
      </p>
      <template v-if="stand.total">
        <span class="bar" aria-hidden="true">
          <span class="done" :style="{ width: `${stand.done}%` }"></span>
          <span class="stuck" :style="{ width: `${stand.stuck}%` }"></span>
        </span>
        <p class="progress">{{ t.progress(stand.closed, stand.total) }}</p>
        <p v-if="stand.needsYou || stand.blocked" class="facts">
          <span v-if="stand.needsYou" class="status-label status-needs-you">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="status-word">{{ t.needsYou(stand.needsYou) }}</span>
          </span>
          <span v-if="stand.blocked" class="blocked"><AppIcon name="lock" />{{ t.blocked(stand.blocked) }}</span>
        </p>
      </template>
      <p v-else class="progress none">{{ t.noScope }}</p>
    </header>

    <ul class="cards">
      <UmfangKarte
        v-for="entry in release.scope"
        :key="`${entry.kind}:${entry.id}`"
        :entry="entry"
        :version="release.version"
      />
      <li v-if="over" class="ghost" aria-hidden="true">{{ ghost }}</li>
    </ul>

    <footer>
      <button
        type="button"
        class="button quiet small"
        @click="view.dialog = { kind: 'ticket', version: release.version }"
      >
        {{ t.newTicket }}
      </button>
    </footer>
  </section>
</template>

<style scoped>
.lane {
  display: flex;
  flex: 1 0 224px;
  max-width: 340px;
  flex-direction: column;
  min-height: 0;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  transition:
    border-color 120ms ease,
    background-color 120ms ease;
}

/* Während des Ziehens: Wer die Karte nimmt, zeigt es am Rahmen; die Bahn unter dem Zeiger auch an der Fläche. */
.lane.accepting {
  border-style: dashed;
  border-color: var(--line-accent);
}

.lane.over {
  background: var(--accent-bg);
}

header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px 12px;
  border-bottom: 1px solid var(--line);
}

.first {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.version {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0;
  font: inherit;
  font-size: var(--text-l);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}

.version .go {
  width: 14px;
  height: 14px;
  color: var(--hidden);
  transition:
    color 120ms ease,
    transform 120ms ease;
}

.version:hover .go,
.version:focus-visible .go {
  color: var(--accent);
  transform: translateX(2px);
}

.status {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

header p {
  margin: 0;
}

.name {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.date {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 5px;
  margin-bottom: 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.date.late .when {
  color: var(--text);
  font-weight: 600;
}

.date .ui-icon,
.blocked .ui-icon {
  width: 12px;
  height: 12px;
}

.sep {
  color: var(--hidden);
}

/* Wie der Balken eines Features (`EpicStand.vue`): erledigt in Nebelgrau, blockiert schraffiert, keine Statusfarbe. */
.bar {
  display: flex;
  height: 4px;
  margin-top: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.bar .done {
  background: var(--muted);
}

.bar .stuck {
  background: repeating-linear-gradient(135deg, var(--muted) 0 2px, transparent 2px 4px);
}

.progress {
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.progress.none {
  color: var(--hidden);
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  font-size: var(--text-s);
}

.blocked {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
}

.cards {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 72px;
  margin: 0;
  padding: 10px;
  overflow-y: auto;
}

.ghost {
  padding: 10px 12px;
  color: var(--accent);
  font-size: var(--text-m);
  font-weight: 600;
  list-style: none;
  border: 1px dashed var(--line-accent);
  border-radius: var(--radius-m);
}

footer {
  padding: 6px 10px 10px;
}

footer .button {
  min-height: 28px;
  padding: 2px 8px;
  color: var(--muted);
  font-size: var(--text-m);
}

@media (prefers-reduced-motion: reduce) {
  .lane,
  .version .go {
    transition: none;
  }
}
</style>
