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
        <div class="layout" role="group" :aria-label="t.workflow.board.layout">
          <button type="button" :aria-pressed="workflow.layout === 'board'" @click="workflow.setLayout('board')">
            <AppIcon name="board" /> {{ t.workflow.board.layoutBoard }}
          </button>
          <button type="button" :aria-pressed="workflow.layout === 'list'" @click="workflow.setLayout('list')">
            <AppIcon name="list" /> {{ t.workflow.board.layoutList }}
          </button>
        </div>
        <span class="result-count" role="status">
          {{ t.workflow.board.shown(shown.length, all.length) }}<template v-if="closedHidden"> · {{ t.workflow.board.closedHidden(closedHidden) }}</template>
        </span>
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
    <div v-if="workflow.layout === 'board'" class="columns" role="group" :aria-label="t.workflow.board.columns" :aria-describedby="'board-drag-hint'">
      <span id="board-drag-hint" class="visually-hidden">{{ t.workflow.board.dragHint }}</span>
      <section
        v-for="column in columns"
        :key="column.id"
        class="column"
        :class="[`color-${column.color}`, { over: over === column.id, archive: column.archive }]"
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
            :class="{ selected: ticket.path === workflow.ticketPath, dragging: ticket.path === dragged }"
            :draggable="canWork(ticket)"
            @dragstart="dragStart($event, ticket)"
            @dragend="dragEnd"
          >
            <div class="card-top">
              <span class="ticket-id">#{{ ticket.number }}</span>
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
          <p v-if="!column.cards.length" class="empty">{{ t.workflow.board.noCards }}</p>
        </div>
      </section>
    </div>
    <div v-else class="list-wrap">
      <table class="ticket-list" :aria-label="t.workflow.board.listLabel">
        <thead>
          <tr>
            <th scope="col" class="number">{{ t.workflow.board.listNumber }}</th>
            <th scope="col">{{ t.workflow.board.listTitle }}</th>
            <th scope="col" class="type">{{ t.workflow.board.listType }}</th>
            <th scope="col">{{ t.workflow.board.listColumn }}</th>
            <th scope="col">{{ t.workflow.board.listState }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ ticket, column } in rows"
            :key="ticket.path"
            :class="[`color-${column.color}`, { selected: ticket.path === workflow.ticketPath, archive: column.archive }]"
          >
            <td class="number"><span class="ticket-id">#{{ ticket.number }}</span></td>
            <td class="title">
              <button type="button" class="card-title" :aria-current="ticket.path === workflow.ticketPath || undefined" @click="workflow.openTicket(ticket.path)">
                {{ ticket.title }}
              </button>
              <p v-if="ticket.description" class="card-description">{{ ticket.description }}</p>
            </td>
            <td class="type">
              <span class="kind" :class="{ bug: ticket.type === 'bug' }"><AppIcon v-if="ticket.type === 'bug'" name="bug" />{{ workflow.typeName(ticket.type) }}</span>
            </td>
            <td><span class="column-name"><span class="dot"></span> {{ column.title }}</span></td>
            <td><div class="row-state"><TicketState :ticket="ticket" :session="sessionOf(ticket)" :blockers="blockersOf(ticket)" :sunset="sunset" /></div></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="empty">{{ t.workflow.board.noCards }}</p>
    </div>
  </section>
</template>

<style scoped>
.board-page {
  min-width: 0;
}

.heading {
  min-width: 0;
}

.path {
  margin: 2px 0 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
  overflow-wrap: anywhere;
}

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
  gap: 5px;
}

.summary strong {
  color: var(--text);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--stage-color, var(--muted));
  flex-shrink: 0;
}

.dot.open { --stage-color: var(--blue); }
.dot.blocked { --stage-color: var(--amber); }
.dot.closed { --stage-color: var(--green); }

.filters {
  /* Volle Breite: Sonst wächst die Zeile mit dem Zähler, und der Schalter springt beim Umschalten in die Zeile darüber. */
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 8px;
}

.search {
  width: min(320px, 100%);
}

.toggle {
  display: flex;
  align-items: center;
  gap: 6px;
}

.result-count {
  color: var(--muted);
  font-size: var(--text-s);
}

/* Eingerückt wie Kopf und Spalten; schlägt die allgemeine Regel für `.notice` in WorkflowView. */
.board-page .board-notice {
  margin: 0 clamp(14px, 3.2vw, 48px) 10px;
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

.column.archive {
  border-style: dashed;
}

.columns {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(220px, 1fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
  padding: 4px clamp(14px, 3.2vw, 48px) 18px;
  overflow: auto;
}

.column {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.column.over {
  border-color: var(--accent);
}

.column.color-slate, tr.color-slate { --stage-color: var(--muted); }
.column.color-violet, tr.color-violet { --stage-color: var(--violet); }
.column.color-blue, tr.color-blue { --stage-color: var(--blue); }
.column.color-amber, tr.color-amber { --stage-color: var(--amber); }
.column.color-teal, tr.color-teal { --stage-color: var(--teal); }
.column.color-green, tr.color-green { --stage-color: var(--green); }

.column-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 6px;
}

.column-head h2 {
  margin: 0;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.count {
  margin-left: auto;
  color: var(--muted);
  font-size: var(--text-s);
}

.cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 8px 10px;
  overflow: auto;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 10px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-left: 3px solid var(--stage-color);
  border-radius: var(--radius-s);
  min-width: 0;
}

.card[draggable='true'] {
  cursor: grab;
}

.card.selected {
  border-color: var(--accent);
  border-left-color: var(--stage-color);
}

.card.dragging {
  opacity: 0.5;
}

.card-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.kind.bug {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--red);
  font-weight: 600;
}

.ticket-id {
  font-family: var(--mono);
}

.card h3 {
  margin: 0;
  font-size: var(--text-m);
}

.card-title {
  padding: 0;
  font: inherit;
  font-weight: 630;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.card-title:hover {
  color: var(--accent);
}

.card-description {
  display: -webkit-box;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 26px;
  font-size: var(--text-s);
  color: var(--muted);
}

/* Board oder Liste. */
.layout {
  display: flex;
  margin-left: auto;
  border: 1px solid var(--line);
  border-radius: 7px;
  overflow: hidden;
}

.layout button {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  cursor: pointer;
}

.layout button + button {
  border-left: 1px solid var(--line);
}

.layout button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--text);
}

.list-wrap {
  flex: 1;
  min-height: 0;
  padding: 4px clamp(14px, 3.2vw, 48px) 18px;
  overflow: auto;
}

.ticket-list {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-s);
}

.ticket-list th {
  padding: 6px 10px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}

.ticket-list td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.ticket-list tr.selected td {
  background: var(--selected);
}

.ticket-list tr.archive td {
  opacity: 0.7;
}

.ticket-list .number,
.ticket-list .type,
.ticket-list .column-name,
.row-state {
  white-space: nowrap;
}

.ticket-list .title {
  min-width: 200px;
}

.ticket-list tbody tr:hover td {
  background: var(--hover);
}

.ticket-list .title .card-description {
  margin: 2px 0 0;
}

.column-name {
  display: flex;
  align-items: center;
  gap: 6px;
}

.column-name .dot {
  background: var(--stage-color, var(--muted));
}

.row-state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 26px;
  color: var(--muted);
}

/* Schmal: Typ steht dann nicht in eigener Spalte. */
@media (width <= 720px) {
  .ticket-list .type { display: none; }
}

.empty {
  margin: 4px 4px 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
