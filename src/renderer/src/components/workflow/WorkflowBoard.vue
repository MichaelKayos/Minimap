<script setup lang="ts">
/** Das Board eines Features: Zähler, Suche, Filter und die Spalten mit ihren Karten, oder dieselben Tickets als Liste. */
import { computed, ref } from 'vue'
import type { Session } from '../../../../shared/session'
import { canMove, columnOf, countTickets, isArchived, isClosed, matchesQuery, openBlockers } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import TicketState from './TicketState.vue'

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const t = useMessages()

const all = computed(() => workflow.featureTickets)
const issuesFolder = computed(() => (workflow.feature ? `${workflow.feature.path}/issues/` : ''))
const matching = computed(() => all.value.filter((ticket) =>
  !(workflow.openOnly && isClosed(ticket)) && matchesQuery(ticket, workflow.query, workflow.typeName(ticket.type))))
/** Archivierte nur mit „Archiv zeigen“, dann in ihrer eigenen Spalte. */
const shown = computed(() => matching.value.filter((ticket) => workflow.showArchived || !isArchived(ticket)))
const counts = computed(() => countTickets(all.value, workflow.tickets))
/** Wie viele geschlossene „Nur offene“ gerade ausblendet, für den Zähler. */
const closedHidden = computed(() => (workflow.openOnly ? all.value.filter(isClosed).length : 0))
/** Eingestellt: keine neue Arbeit, nur Lesen, Archivieren und Wiederbeleben. */
const sunset = computed(() => !!workflow.feature?.sunset)
const canWork = (ticket: Ticket): boolean => !sunset.value && !isClosed(ticket) && !isArchived(ticket)

/** Die neueste verknüpfte Session, die es noch gibt. */
function sessionOf(ticket: Ticket): Session | undefined {
  for (const id of [...ticket.sessions].reverse()) {
    const found = sessions.sessions?.find((session) => session.id === id)
    if (found) return found
  }
  return undefined
}
const withSession = computed(() => all.value.filter((ticket) => {
  const status = sessionOf(ticket)?.status
  return status === 'running' || status === 'needs-you'
}).length)

const columns = computed(() => {
  const config = workflow.config
  if (!config) return []
  const active = shown.value.filter((ticket) => !isArchived(ticket))
  const columns = config.columns.map((column) => ({
    ...column,
    archive: false,
    cards: active.filter((ticket) => columnOf(ticket, config) === column.id)
  // „Nur offene“ blendet die geschlossene Spalte aus, solange darin nichts Offenes steht.
  })).filter((column) => !(workflow.openOnly && column.id === config.mapping.resolved && !column.cards.length))
  // Ohne Archivierte auch keine Spalte: Den Schalter dafür gibt es dann nicht.
  if (!workflow.showArchived || !counts.value.archived) return columns
  // Keine Spalte der Einstellungen (deren IDs beginnen nie mit `_`): Hierher lässt sich nichts ziehen.
  const archived = { id: '_archive', title: t.value.workflow.board.archiveColumn, color: 'slate' as const, archive: true }
  return [...columns, { ...archived, cards: shown.value.filter(isArchived) }]
})

const blockersOf = (ticket: Ticket): string[] => openBlockers(ticket, workflow.tickets).map(({ number }) => number)

/**
 * Die Liste: dieselben Tickets wie in den Spalten, in deren Reihenfolge und
 * darin nach Nummer, Archivierte zuletzt.
 */
const rows = computed(() => columns.value.flatMap((column) =>
  [...column.cards]
    .sort((a, b) => Number(a.number) - Number(b.number) || a.number.localeCompare(b.number))
    .map((ticket) => ({ ticket, column }))))

/* Ziehen zwischen Spalten. Nur innerhalb dieses Boards: Die Marke trägt den Pfad nicht. */
const DRAG_TYPE = 'application/x-minimap-ticket'
const dragged = ref<string>()
const over = ref<string>()

function dragStart(event: DragEvent, ticket: Ticket): void {
  if (!event.dataTransfer || !canWork(ticket)) return
  dragged.value = ticket.path
  event.dataTransfer.setData(DRAG_TYPE, '1')
  event.dataTransfer.effectAllowed = 'move'
}

function canDropOn(column: string): boolean {
  if (sunset.value) return false
  const ticket = all.value.find(({ path }) => path === dragged.value)
  return !!ticket && !!workflow.config && canMove(ticket, column, workflow.config)
}

function dragOver(event: DragEvent, column: string): void {
  if (!event.dataTransfer?.types.includes(DRAG_TYPE) || !canDropOn(column)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  over.value = column
}

function drop(event: DragEvent, column: string): void {
  const path = dragged.value
  dragEnd()
  if (!path || !event.dataTransfer?.types.includes(DRAG_TYPE)) return
  event.preventDefault()
  void workflow.moveTicket(path, column)
}

function dragEnd(): void {
  dragged.value = undefined
  over.value = undefined
}

/** Was Karte und Zeile klein dazu sagen: Kriterien, Dateireferenzen, Sessions. Nur Zahlen, das Wort steht im Tooltip. */
interface Hint {
  key: string
  icon: 'check' | 'file' | 'history'
  text: string
  label: string
  done?: boolean
}
function hintsOf(ticket: Ticket): Hint[] {
  const hints: Hint[] = []
  const all = ticket.criteria.length
  if (all) {
    const checked = ticket.criteria.filter((criterion) => criterion.checked).length
    hints.push({ key: 'criteria', icon: 'check', text: `${checked}/${all}`, label: t.value.workflow.board.hintCriteria(checked, all), done: checked === all })
  }
  if (ticket.references.length) {
    const count = ticket.references.length
    hints.push({ key: 'references', icon: 'file', text: `${count}`, label: t.value.workflow.board.hintReferences(count) })
  }
  if (ticket.sessions.length) {
    const count = ticket.sessions.length
    hints.push({ key: 'sessions', icon: 'history', text: `${count}`, label: t.value.workflow.board.hintSessions(count) })
  }
  return hints
}

/** Beim Ziehen: Spalten, die die Karte nehmen, heben sich ab. */
const droppable = (column: string): boolean => !!dragged.value && canDropOn(column)
</script>



<template>
  <section class="workflow-page board-page" aria-labelledby="board-title">
    <header>
      <button type="button" class="button quiet back" @click="workflow.showFeatures()">
        <AppIcon name="back" /> {{ t.workflow.board.back }}
      </button>
      <div class="title-row">
        <div class="heading">
          <h1 id="board-title" tabindex="-1">{{ workflow.feature?.title ?? workflow.featureId }}</h1>
          <p v-if="workflow.feature" class="path">{{ issuesFolder }}</p>
        </div>
        <div class="actions">
          <button type="button" class="button quiet" :disabled="!workflow.feature" @click="workflow.editFeatureOpen = true">
            <AppIcon name="rename" /> {{ t.workflow.board.editFeature }}
          </button>
          <button
            type="button"
            class="button"
            :disabled="!workflow.feature || sunset"
            :title="t.workflow.board.newSessionHint"
            @click="workflow.featureId && workflow.startBoardSession(workflow.featureId)"
          >
            <AppIcon name="terminal" /> {{ t.workflow.board.newSession }}
          </button>
          <button type="button" class="button" :disabled="!workflow.feature || sunset" @click="workflow.newBugOpen = true">
            <AppIcon name="bug" /> {{ t.workflow.board.newBug }}
          </button>
          <button type="button" class="button primary" :disabled="!workflow.feature || sunset" @click="workflow.newTicketOpen = true">
            <AppIcon name="plus" /> {{ t.workflow.board.newTicket }}
          </button>
        </div>
      </div>
      <ul class="summary" :aria-label="t.workflow.counts.label">
        <li><span class="dot open"></span><strong>{{ counts.open }}</strong> {{ t.workflow.counts.open }}</li>
        <li><span class="dot blocked"></span><strong>{{ counts.blocked }}</strong> {{ t.workflow.counts.blocked }}</li>
        <li><span class="dot closed"></span><strong>{{ counts.closed }}</strong> {{ t.workflow.counts.closed }}</li>
        <li><AppIcon name="terminal" /><strong>{{ withSession }}</strong> {{ t.workflow.counts.withSession }}</li>
        <li v-if="counts.archived"><AppIcon name="archive" /><strong>{{ counts.archived }}</strong> {{ t.workflow.counts.archived }}</li>
      </ul>
      <div class="filters">
        <input v-model="workflow.query" type="search" class="search" :placeholder="t.workflow.board.search" :aria-label="t.workflow.board.search" />
        <label class="toggle"><input :checked="workflow.openOnly" type="checkbox" @change="workflow.setOpenOnly(($event.target as HTMLInputElement).checked)" /> {{ t.workflow.board.openOnly }}</label>
        <label v-if="counts.archived" class="toggle"><input v-model="workflow.showArchived" type="checkbox" /> {{ t.workflow.board.showArchived }}</label>
        <span class="result-count" role="status">
          {{ t.workflow.board.shown(shown.length, all.length) }}<template v-if="closedHidden"> · {{ t.workflow.board.closedHidden(closedHidden) }}</template>
        </span>
        <div class="layout" role="group" :aria-label="t.workflow.board.layout">
          <button type="button" :aria-pressed="workflow.layout === 'board'" @click="workflow.setLayout('board')">
            <AppIcon name="board" /> {{ t.workflow.board.layoutBoard }}
          </button>
          <button type="button" :aria-pressed="workflow.layout === 'list'" @click="workflow.setLayout('list')">
            <AppIcon name="list" /> {{ t.workflow.board.layoutList }}
          </button>
        </div>
      </div>
    </header>
    <p v-if="workflow.boardNotice" class="notice board-notice result" :class="{ error: workflow.boardNotice.error }" role="status">
      {{ workflow.boardNotice.text }}
      <button type="button" class="text-button" @click="workflow.boardNotice = undefined">{{ t.workflow.board.closeNotice }}</button>
    </p>
    <p v-if="sunset" class="notice board-notice sunset" role="status">
      <strong>{{ t.workflow.board.sunsetNotice(workflow.feature?.sunsetReason ?? '') }}</strong> {{ t.workflow.board.sunsetHint }}
    </p>
    <p v-if="!workflow.feature" class="notice board-notice">{{ t.workflow.board.gone }}</p>
    <p v-else-if="!all.length" class="notice board-notice">{{ t.workflow.board.empty }}</p>
    <p v-else-if="!shown.length" class="notice board-notice">{{ t.workflow.board.noMatch }}</p>
    <div
      v-if="workflow.layout === 'board'"
      class="columns"
      :class="{ dragging: !!dragged }"
      role="group"
      :aria-label="t.workflow.board.columns"
      :aria-describedby="'board-drag-hint'"
    >
      <span id="board-drag-hint" class="visually-hidden">{{ t.workflow.board.dragHint }}</span>
      <section
        v-for="column in columns"
        :key="column.id"
        class="column"
        :class="[`color-${column.color}`, { over: over === column.id, droppable: droppable(column.id), archive: column.archive }]"
        :aria-labelledby="`column-${column.id}`"
        @dragover="dragOver($event, column.id)"
        @dragleave="over === column.id && (over = undefined)"
        @drop="drop($event, column.id)"
      >
        <div class="column-head">
          <span class="dot"></span>
          <h2 :id="`column-${column.id}`">{{ column.title }}</h2>
          <span class="count">{{ column.cards.length }}</span>
        </div>
        <div class="cards">
          <article
            v-for="ticket in column.cards"
            :key="ticket.path"
            class="card"
            :class="{
              selected: ticket.path === workflow.ticketPath,
              dragging: ticket.path === dragged,
              done: isClosed(ticket) || isArchived(ticket)
            }"
            :draggable="canWork(ticket)"
            @dragstart="dragStart($event, ticket)"
            @dragend="dragEnd"
          >
            <div class="card-top">
              <span class="ticket-id">#{{ ticket.number }}</span>
              <span
                v-for="hint in hintsOf(ticket)"
                :key="hint.key"
                class="hint"
                :class="{ done: hint.done }"
                role="img"
                :aria-label="hint.label"
                :title="hint.label"
              ><AppIcon :name="hint.icon" />{{ hint.text }}</span>
              <span class="kind" :class="{ bug: ticket.type === 'bug' }"><AppIcon v-if="ticket.type === 'bug'" name="bug" />{{ workflow.typeName(ticket.type) }}</span>
            </div>
            <h3>
              <button type="button" class="card-title" :aria-current="ticket.path === workflow.ticketPath || undefined" @click="workflow.openTicket(ticket.path)">
                {{ ticket.title }}
              </button>
            </h3>
            <p v-if="ticket.description" class="card-description">{{ ticket.description }}</p>
            <div class="card-footer">
              <TicketState :ticket="ticket" :session="sessionOf(ticket)" :blockers="blockersOf(ticket)" :sunset="sunset" />
            </div>
          </article>
          <p v-if="!column.cards.length" class="empty">{{ droppable(column.id) ? t.workflow.board.dropHere : t.workflow.board.noCards }}</p>
        </div>
      </section>
    </div>
    <div v-else class="list-wrap">
      <table v-if="rows.length" class="ticket-list" :aria-label="t.workflow.board.listLabel">
        <thead>
          <tr>
            <th scope="col" class="number">{{ t.workflow.board.listNumber }}</th>
            <th scope="col" class="title">{{ t.workflow.board.listTitle }}</th>
            <th scope="col" class="type">{{ t.workflow.board.listType }}</th>
            <th scope="col" class="stage">{{ t.workflow.board.listColumn }}</th>
            <th scope="col" class="state-cell">{{ t.workflow.board.listState }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ ticket, column } in rows"
            :key="ticket.path"
            :class="[`color-${column.color}`, {
              selected: ticket.path === workflow.ticketPath,
              archive: column.archive,
              done: isClosed(ticket) || isArchived(ticket)
            }]"
          >
            <td class="number"><span class="ticket-id">#{{ ticket.number }}</span></td>
            <td class="title">
              <button type="button" class="card-title" :aria-current="ticket.path === workflow.ticketPath || undefined" @click="workflow.openTicket(ticket.path)">
                {{ ticket.title }}
              </button>
              <p v-if="ticket.description" class="card-description">{{ ticket.description }}</p>
              <span v-if="hintsOf(ticket).length" class="row-hints">
                <span
                  v-for="hint in hintsOf(ticket)"
                  :key="hint.key"
                  class="hint"
                  :class="{ done: hint.done }"
                  role="img"
                  :aria-label="hint.label"
                  :title="hint.label"
                ><AppIcon :name="hint.icon" />{{ hint.text }}</span>
              </span>
            </td>
            <td class="type">
              <span class="kind" :class="{ bug: ticket.type === 'bug' }"><AppIcon v-if="ticket.type === 'bug'" name="bug" />{{ workflow.typeName(ticket.type) }}</span>
            </td>
            <td class="stage"><span class="column-name"><span class="dot"></span> {{ column.title }}</span></td>
            <td class="state-cell"><div class="row-state"><TicketState :ticket="ticket" :session="sessionOf(ticket)" :blockers="blockersOf(ticket)" :sunset="sunset" /></div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
/*
 * Board und Liste eines Features. Abstände nach der Skala 4 / 6 / 8 / 12 / 16 / 24,
 * Farben nur aus den Variablen in App.vue, die Spaltenfarbe aus den Einstellungen
 * als `--stage-color`.
 */
.board-page {
  --page-x: clamp(14px, 3.2vw, 48px);
  min-width: 0;
}

.heading {
  min-width: 0;
}

.path {
  margin: 4px 0 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
  overflow-wrap: anywhere;
}

/* Zähler unter dem Titel: ruhig, die Zahl hell, das Wort gedämpft. */
.summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.summary li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.summary strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.summary .ui-icon {
  width: 14px;
  height: 14px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-round);
  background: var(--stage-color, var(--muted));
  flex-shrink: 0;
}

.dot.open { --stage-color: var(--blue); }
.dot.blocked { --stage-color: var(--amber); }
.dot.closed { --stage-color: var(--green); }

/* Werkzeugleiste. */
.filters {
  /* Volle Breite: Sonst wächst die Zeile mit dem Zähler, und der Schalter springt beim Umschalten in die Zeile darüber. */
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

/* Feste Breite: Nur der Zähler wächst, sonst rutscht der Filter beim Umschalten unter der Maus weg. */
.filters .search {
  flex: 0 1 320px;
  min-width: 0;
}

/* Filter als Schalter mit Rahmen; das Kästchen bleibt das Bedienelement für Maus und Tastatur. */
.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: 34px;
  padding: 0 12px 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  white-space: nowrap;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.toggle:has(input:checked) {
  color: var(--text);
  background: var(--accent-bg);
  border-color: var(--line-accent);
}

.toggle input {
  margin: 0;
  cursor: pointer;
}

.toggle input:focus-visible {
  outline-offset: 2px;
}

.result-count {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

/* Board oder Liste: ein Segmentschalter wie eine Rille, der gewählte Teil hebt sich ab. */
.layout {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  margin-left: auto;
  padding: 2px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.layout button {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 12px 0 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-m);
  cursor: pointer;
}

.layout button .ui-icon {
  width: 14px;
  height: 14px;
}

.layout button:hover:not([aria-pressed='true']) {
  color: var(--text);
  background: var(--hover);
}

.layout button[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
  border-color: var(--line-accent);
}

.layout button:focus-visible {
  outline-offset: 1px;
}

/* Eingerückt wie Kopf und Spalten; schlägt die allgemeine Regel für `.notice` in WorkflowView. */
.board-page .board-notice {
  margin: 0 var(--page-x) 12px;
}

.board-page .board-notice.result {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  color: var(--text);
}

.board-page .board-notice.error {
  color: var(--red);
}

.board-page .board-notice.sunset strong {
  color: var(--text);
}

/* Spalten: nebeneinander, bei Bedarf seitlich rollend; schmal fast so breit wie das Fenster. */
.columns {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(min(264px, 82cqi), 1fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
  padding: 4px var(--page-x) 16px;
  overflow: auto;
  overscroll-behavior-x: contain;
  scroll-padding-inline: var(--page-x);
  scroll-snap-type: x proximity;
}

.column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  scroll-snap-align: start;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.column.color-slate, tr.color-slate { --stage-color: var(--muted); }
.column.color-violet, tr.color-violet { --stage-color: var(--violet); }
.column.color-blue, tr.color-blue { --stage-color: var(--blue); }
.column.color-amber, tr.color-amber { --stage-color: var(--amber); }
.column.color-teal, tr.color-teal { --stage-color: var(--teal); }
.column.color-green, tr.color-green { --stage-color: var(--green); }

/* Beim Ziehen: mögliche Ziele gestrichelt, das Ziel unter der Maus deutlich. */
.columns.dragging .column:not(.droppable, :has(.card.dragging)) {
  opacity: 0.6;
}

.column.droppable {
  border-style: dashed;
  border-color: var(--line-accent);
}

.column.over {
  border-style: solid;
  border-color: var(--accent);
  background: var(--accent-bg);
}

.column.archive {
  border-style: dashed;
}

.column-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  padding: 12px 12px 8px;
}

.column-head h2 {
  min-width: 0;
  margin: 0;
  font-size: var(--text-m);
  font-weight: 650;
  overflow-wrap: anywhere;
}

/* Anzahl als kleine Marke rechts. */
.count {
  margin-left: auto;
  min-width: 24px;
  padding: 0 6px;
  box-sizing: border-box;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  line-height: 20px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.cards {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 4px 8px 8px;
  overflow: auto;
}

/* Karte. */
.card {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 6px;
  min-width: 0;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  transition: border-color 120ms ease, background-color 120ms ease;
}

.card:hover {
  border-color: var(--line-hover);
}

.card[draggable='true'] {
  cursor: grab;
}

.card[draggable='true']:active {
  cursor: grabbing;
}

/* Fokus auf dem Titel zeigt die ganze Karte. */
.card:has(.card-title:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.card.selected {
  background: var(--accent-bg);
  border-color: var(--line-accent);
}

.card.dragging {
  opacity: 0.45;
  border-style: dashed;
}

/* Geschlossen oder archiviert: zurückgenommen, aber lesbar. */
.card.done .card-title,
.ticket-list tr.done .card-title {
  color: var(--muted);
}

.card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.ticket-id {
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

/* Kleine Angaben mit Symbol und Zahl, das Wort steht im Tooltip. */
.hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.hint .ui-icon {
  width: 12px;
  height: 12px;
}

.hint.done {
  color: var(--green);
}

.kind {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  color: var(--muted);
  white-space: nowrap;
}

.kind .ui-icon {
  width: 12px;
  height: 12px;
}

.kind.bug {
  padding: 0 6px;
  color: var(--red);
  font-weight: 600;
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-s);
}

.card h3 {
  margin: 0;
  font-size: var(--text-m);
  line-height: 1.4;
}

.card-title {
  padding: 0;
  font: inherit;
  font-weight: 620;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.card .card-title:focus-visible {
  outline: 0;
}

.card-title:hover {
  color: var(--accent);
}

.card-description {
  display: -webkit-box;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.45;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 26px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

/* Leere Spalte: eine gestrichelte Fläche, die zeigt, wohin Karten kommen. */
.cards > .empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 64px;
  margin: 0;
  padding: 12px;
  color: var(--hidden);
  font-size: var(--text-s);
  text-align: center;
  border: 1px dashed var(--line);
  border-radius: var(--radius-m);
}

.column.droppable .cards > .empty {
  color: var(--accent);
  border-color: var(--line-accent);
}

/* Liste. */
.list-wrap {
  flex: 1;
  min-height: 0;
  padding: 4px var(--page-x) 16px;
  overflow: auto;
}

.ticket-list {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: var(--text-m);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.ticket-list th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.ticket-list th:first-child { border-top-left-radius: var(--radius-l); }
.ticket-list th:last-child { border-top-right-radius: var(--radius-l); }

.ticket-list td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  /* Grundlinie statt oben: Nummer, Titel, Spalte und Stand stehen auf einer Zeile. */
  vertical-align: baseline;
}

.ticket-list tbody tr:last-child td {
  border-bottom: 0;
}

.ticket-list tbody tr:last-child td:first-child { border-bottom-left-radius: var(--radius-l); }
.ticket-list tbody tr:last-child td:last-child { border-bottom-right-radius: var(--radius-l); }

.ticket-list tbody tr:hover td {
  background: var(--hover);
}

/* Gewählt: Fläche und ein Strich links, wie die gewählte Karte. */
.ticket-list tr.selected td,
.ticket-list tbody tr.selected:hover td {
  background: var(--accent-bg);
}

.ticket-list tr.selected td:first-child {
  box-shadow: inset 2px 0 0 var(--accent);
}

.ticket-list tr:has(.card-title:focus-visible) td {
  background: var(--hover);
}

.ticket-list tr.archive td {
  opacity: 0.7;
}

.ticket-list .number {
  width: 1%;
  white-space: nowrap;
}

.ticket-list .title {
  min-width: 200px;
}

.ticket-list .title .card-title {
  line-height: 1.5;
}

.ticket-list .title .card-description {
  margin: 2px 0 0;
  -webkit-line-clamp: 1;
}

.row-hints {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 4px;
}

.ticket-list .type,
.ticket-list .stage,
.ticket-list .state-cell {
  width: 1%;
  white-space: nowrap;
}

.ticket-list td.type,
.ticket-list td.stage {
  font-size: var(--text-s);
}

.ticket-list .kind {
  margin-left: 0;
}

.column-name {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
}

.row-state {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 26px;
}

/* Schmal: Typ steht dann nicht in eigener Spalte. */
@media (width <= 720px) {
  .ticket-list .type { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .column,
  .card {
    transition: none;
  }
}
</style>
