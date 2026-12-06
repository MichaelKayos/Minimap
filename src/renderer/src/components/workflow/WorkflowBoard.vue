<script setup lang="ts">
/** Das Board eines Features: Zähler, Suche, Filter und die Spalten mit ihren Karten. */
import { computed, ref } from 'vue'
import type { Session } from '../../../../shared/session'
import { canMove, canStartSession, columnOf, countTickets, isClosed, matchesQuery, openBlockers } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { statusClass, statusWord } from '../../status'
import { useSessionsStore } from '../../stores/sessions'
import { canOpen, useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()

const all = computed(() => workflow.featureTickets)
const issuesFolder = computed(() => (workflow.feature ? `${workflow.feature.path}/issues/` : ''))
const shown = computed(() => all.value.filter((ticket) =>
  !(workflow.openOnly && isClosed(ticket)) && matchesQuery(ticket, workflow.query, workflow.typeName(ticket.type))))
const counts = computed(() => countTickets(all.value, workflow.tickets))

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
  return config.columns.map((column) => ({
    ...column,
    cards: shown.value.filter((ticket) => columnOf(ticket, config) === column.id)
  }))
})

const blockersOf = (ticket: Ticket): string[] => openBlockers(ticket, workflow.tickets).map(({ number }) => number)

function openSession(session: Session): void {
  if (canOpen(session)) terminals.openSession(session)
}

/* Ziehen zwischen Spalten. Nur innerhalb dieses Boards: Die Marke trägt den Pfad nicht. */
const DRAG_TYPE = 'application/x-minimap-ticket'
const dragged = ref<string>()
const over = ref<string>()

function dragStart(event: DragEvent, ticket: Ticket): void {
  if (!event.dataTransfer || isClosed(ticket)) return
  dragged.value = ticket.path
  event.dataTransfer.setData(DRAG_TYPE, '1')
  event.dataTransfer.effectAllowed = 'move'
}

function canDropOn(column: string): boolean {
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
          <button type="button" class="button primary" :disabled="!workflow.feature" @click="workflow.newTicketOpen = true">
            <AppIcon name="plus" /> {{ t.workflow.board.newTicket }}
          </button>
        </div>
      </div>
      <ul class="summary" :aria-label="t.workflow.counts.label">
        <li><span class="dot open"></span><strong>{{ counts.open }}</strong> {{ t.workflow.counts.open }}</li>
        <li><span class="dot blocked"></span><strong>{{ counts.blocked }}</strong> {{ t.workflow.counts.blocked }}</li>
        <li><span class="dot closed"></span><strong>{{ counts.closed }}</strong> {{ t.workflow.counts.closed }}</li>
        <li><AppIcon name="terminal" /><strong>{{ withSession }}</strong> {{ t.workflow.counts.withSession }}</li>
      </ul>
      <div class="filters">
        <input v-model="workflow.query" type="search" class="search" :placeholder="t.workflow.board.search" :aria-label="t.workflow.board.search" />
        <label class="toggle"><input v-model="workflow.openOnly" type="checkbox" /> {{ t.workflow.board.openOnly }}</label>
        <span class="result-count" role="status">{{ t.workflow.board.shown(shown.length, all.length) }}</span>
      </div>
    </header>
    <p v-if="!workflow.feature" class="notice board-notice">{{ t.workflow.board.gone }}</p>
    <p v-else-if="!all.length" class="notice board-notice">{{ t.workflow.board.empty }}</p>
    <div class="columns" role="group" :aria-label="t.workflow.board.columns" :aria-describedby="'board-drag-hint'">
      <span id="board-drag-hint" class="visually-hidden">{{ t.workflow.board.dragHint }}</span>
      <section
        v-for="column in columns"
        :key="column.id"
        class="column"
        :class="[`color-${column.color}`, { over: over === column.id }]"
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
            :draggable="!isClosed(ticket)"
            @dragstart="dragStart($event, ticket)"
            @dragend="dragEnd"
          >
            <div class="card-top">
              <span class="ticket-id">#{{ ticket.number }}</span>
              <span class="kind">{{ workflow.typeName(ticket.type) }}</span>
            </div>
            <h3>
              <button type="button" class="card-title" :aria-current="ticket.path === workflow.ticketPath || undefined" @click="workflow.openTicket(ticket.path)">
                {{ ticket.title }}
              </button>
            </h3>
            <p v-if="ticket.description" class="card-description">{{ ticket.description }}</p>
            <div class="card-footer">
              <span v-if="isClosed(ticket)" class="state closed"><AppIcon name="check" /> {{ t.workflow.board.resolved }}</span>
              <span v-else-if="blockersOf(ticket).length" class="state blocked"><AppIcon name="lock" /> {{ t.workflow.board.blocked(blockersOf(ticket)) }}</span>
              <span v-else-if="sessionOf(ticket)" class="state" :class="statusClass(sessionOf(ticket)!.status)">
                <span class="status-dot"></span> {{ statusWord(sessionOf(ticket)!.status) }}
              </span>
              <span v-else class="state">{{ ticket.status || t.workflow.board.noStatus }}</span>
              <button
                v-if="!isClosed(ticket) && sessionOf(ticket)"
                type="button"
                class="icon-button"
                :aria-label="t.workflow.board.openSession(`#${ticket.number}`)"
                :title="t.workflow.board.openSession(`#${ticket.number}`)"
                @click="openSession(sessionOf(ticket)!)"
              >
                <AppIcon name="terminal" />
              </button>
              <button
                v-else-if="canStartSession(ticket, workflow.tickets)"
                type="button"
                class="icon-button"
                :aria-label="t.workflow.board.startSession(`#${ticket.number}`)"
                :title="t.workflow.board.startSession(`#${ticket.number}`)"
                @click="workflow.startSession(ticket.path)"
              >
                <AppIcon name="play" />
              </button>
            </div>
          </article>
          <p v-if="!column.cards.length" class="empty">{{ t.workflow.board.noCards }}</p>
        </div>
      </section>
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

.column.color-slate { --stage-color: var(--muted); }
.column.color-violet { --stage-color: var(--violet); }
.column.color-blue { --stage-color: var(--blue); }
.column.color-amber { --stage-color: var(--amber); }
.column.color-teal { --stage-color: var(--teal); }
.column.color-green { --stage-color: var(--green); }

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

.state {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.state.closed { color: var(--green); }
.state.blocked { color: var(--amber); }

.state .status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color, var(--muted));
}

.empty {
  margin: 4px 4px 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
