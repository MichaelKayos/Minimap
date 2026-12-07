<script setup lang="ts">
/**
 * Das Board eines Features: Kopf mit Zählern, Suche und Filtern, darunter die
 * Spalten mit ihren Karten oder dieselben Tickets als Liste. Karten, deren
 * Session dich braucht, stehen oben und tragen den gelben Rahmen der Kachel.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { columnOf, countTickets, isArchived, isClosed, matchesQuery, openBlockers, type Blocker, type MoveRefusal } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { useExplorerStore } from '../../stores/explorer'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import BoardNewMenu from './BoardNewMenu.vue'
import { columnInfo, keyboardMove } from './BoardRules'
import TemplateSplitButton from './TemplateSplitButton.vue'
import TicketState from './TicketState.vue'

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const explorer = useExplorerStore()
const t = useMessages()

const page = ref<HTMLElement>()
const search = ref<HTMLInputElement>()
const columnsEl = ref<HTMLElement>()

const all = computed(() => workflow.featureTickets)
const issuesFolder = computed(() => (workflow.feature ? `${workflow.feature.path}/issues` : ''))
/** Eingestellt: keine neue Arbeit, nur Lesen, Archivieren und Wiederbeleben. */
const sunset = computed(() => !!workflow.feature?.sunset)
/** „Neue Session“ startet die Standard-Vorlage des Einstiegs `feature-session` (session-templates/05). */
const boardTemplate = computed(() => workflow.defaultTemplate('feature-session'))
const canWork = (ticket: Ticket): boolean => !sunset.value && !isClosed(ticket) && !isArchived(ticket)

/** Die Zähler „braucht dich“ und „läuft“ filtern die Karten, wie im Raster. */
type Attention = 'needs-you' | 'running'
const attention = ref<Attention>()
watch(() => workflow.featureId, () => (attention.value = undefined))
const attentionCounts = computed(() => workflow.boardAttention)
const attentionItems = computed(() => ([
  { status: 'needs-you' as const, count: attentionCounts.value.needsYou, text: t.value.workflow.needsYou.count(attentionCounts.value.needsYou) },
  { status: 'running' as const, count: attentionCounts.value.running, text: t.value.workflow.needsYou.running(attentionCounts.value.running) }
]).filter(({ status, count }) => count > 0 || attention.value === status))
function toggleAttention(status: Attention): void {
  attention.value = attention.value === status ? undefined : status
}

const filtersActive = computed(() => !!workflow.query.trim() || workflow.openOnly || !!attention.value)
const matching = computed(() => all.value.filter((ticket) =>
  !(workflow.openOnly && isClosed(ticket)) &&
  (!attention.value || workflow.sessionState(ticket) === attention.value) &&
  matchesQuery(ticket, workflow.query, workflow.typeName(ticket.type))))
/** Archivierte nur mit „Archiv zeigen“, dann in ihrer eigenen Spalte. */
const shown = computed(() => matching.value.filter((ticket) => workflow.showArchived || !isArchived(ticket)))
const counts = computed(() => countTickets(all.value, workflow.tickets))
/** Wie viele geschlossene „Nur offene“ gerade ausblendet, für den Zähler. */
const closedHidden = computed(() => (workflow.openOnly ? all.value.filter(isClosed).length : 0))

function resetFilters(): void {
  workflow.query = ''
  attention.value = undefined
  if (workflow.openOnly) workflow.setOpenOnly(false)
}

const fallbackTitle = computed(() => (workflow.config ? workflow.columnTitle(workflow.config.fallback) : ''))

const columns = computed(() => {
  const config = workflow.config
  if (!config) return []
  const active = shown.value.filter((ticket) => !isArchived(ticket))
  const columns = config.columns.map((column) => ({
    ...column,
    archive: false,
    cards: workflow.sortForColumn(active.filter((ticket) => columnOf(ticket, config) === column.id))
  // „Nur offene“ blendet die geschlossene Spalte aus, solange darin nichts Offenes steht.
  })).filter((column) => !(workflow.openOnly && column.id === config.mapping.resolved && !column.cards.length))
  // Ohne Archivierte auch keine Spalte: Den Schalter dafür gibt es dann nicht.
  if (!workflow.showArchived || !counts.value.archived) return columns
  // Keine Spalte der Einstellungen (deren IDs beginnen nie mit `_`): Hierher lässt sich nichts ziehen.
  const archived = { id: '_archive', title: t.value.workflow.board.archiveColumn, color: 'slate' as const, archive: true }
  return [...columns, { ...archived, cards: shown.value.filter(isArchived) }]
})

const blockersOf = (ticket: Ticket): Blocker[] => openBlockers(ticket, workflow.tickets)
/** Der Typ steht nur, wenn er nicht der übliche ist: „Bau-Ticket“ auf jeder Karte sagt nichts. */
const showKind = (ticket: Ticket): boolean => ticket.type !== 'task'

/** Die Liste: dieselben Tickets in derselben Reihenfolge wie in den Spalten. */
const rows = computed(() => columns.value.flatMap((column) => column.cards.map((ticket) => ({ ticket, column }))))

/* Was eine Spalte bedeutet: Status, Auffang, was eine Session dort tut. Aufklappbar im Spaltenkopf. */
const infoOpen = ref<string>()
function infoText(column: string): string {
  const config = workflow.config
  if (!config) return ''
  const text = t.value.workflow.board
  const info = columnInfo(column, config)
  if (info.closed) return text.columnClosed
  const parts: string[] = []
  if (info.statuses.length) parts.push(text.columnStatuses(info.statuses.map((status) => `${workflow.statusLabel(status)} (${status})`).join(', ')))
  if (info.fallback) parts.push(text.columnFallback)
  if (info.phases.length) parts.push(text.columnSession(info.phases.map((phase) => workflow.phaseAction(phase)).join(', ')))
  if (info.target) parts.push(text.columnTarget)
  return parts.join(' ')
}

/* Ziehen zwischen Spalten. Nur innerhalb dieses Boards: Die Marke trägt den Pfad nicht. */
const DRAG_TYPE = 'application/x-minimap-ticket'
const dragged = ref<string>()
const over = ref<string>()
const draggedTicket = computed(() => all.value.find(({ path }) => path === dragged.value))
const draggedFrom = computed(() => (draggedTicket.value && workflow.config ? columnOf(draggedTicket.value, workflow.config) : undefined))

function dragStart(event: DragEvent, ticket: Ticket): void {
  if (!event.dataTransfer || !canWork(ticket)) return
  dragged.value = ticket.path
  event.dataTransfer.setData(DRAG_TYPE, '1')
  event.dataTransfer.effectAllowed = 'move'
}

/** Warum die gezogene Karte nicht in diese Spalte darf; die Archiv-Spalte nimmt nie etwas. */
function refusalOf(column: string): MoveRefusal | undefined {
  const ticket = draggedTicket.value
  if (!ticket || column === draggedFrom.value) return undefined
  if (column.startsWith('_')) return 'column'
  return workflow.moveRefusalOf(ticket, column)
}
const droppable = (column: string): boolean => !!draggedTicket.value && column !== draggedFrom.value && !refusalOf(column)
const refused = (column: string): boolean => !!draggedTicket.value && !!refusalOf(column)

function dragOver(event: DragEvent, column: string): void {
  if (!event.dataTransfer?.types.includes(DRAG_TYPE) || !droppable(column)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  over.value = column
}

function drop(event: DragEvent, column: string): void {
  const path = dragged.value
  const allowed = droppable(column)
  dragEnd()
  if (!path || !allowed || !event.dataTransfer?.types.includes(DRAG_TYPE)) return
  event.preventDefault()
  void workflow.moveTicket(path, column)
}

/** Leere Spalte: beim Ziehen „Hier ablegen“, sonst der Hinweis aufs Ziehen, wo das geht. */
function emptyText(column: string, archive: boolean): string {
  const text = t.value.workflow.board
  if (droppable(column)) return text.dropHere
  const closed = column === workflow.config?.mapping.resolved
  return archive || closed || sunset.value ? text.noCards : text.dropHint
}

function dragEnd(): void {
  dragged.value = undefined
  over.value = undefined
}

/* Mit der Tastatur: Alt+←/→ auf dem Titel schiebt die Karte in die nächste erlaubte Spalte. */
const refocus = ref<string>()
function refusalText(refusal: MoveRefusal | 'edge' | 'sunset', id: string): string {
  const text = t.value.workflow
  if (refusal === 'edge') return text.board.moveEdge(id)
  if (refusal === 'sunset') return text.board.moveRefused(id, text.startRefusal.sunset)
  if (refusal === 'triage') return text.board.moveRefused(id, `${text.moveRefusal.triage}. ${text.moveRefusalHint.triage}`)
  return text.board.moveRefused(id, text.moveRefusal[refusal])
}

async function keyMove(event: KeyboardEvent, ticket: Ticket): Promise<void> {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  const config = workflow.config
  if (!direction || !config) return
  event.preventDefault()
  const id = `#${ticket.number}`
  if (!canWork(ticket)) {
    workflow.notifyBoard(refusalText(sunset.value ? 'sunset' : 'closed', id))
    return
  }
  const result = keyboardMove(config.columns.map((column) => column.id), columnOf(ticket, config), direction,
    (column) => workflow.moveRefusalOf(ticket, column))
  if (!('target' in result)) {
    workflow.notifyBoard(refusalText(result.refusal, id))
    return
  }
  refocus.value = ticket.path
  const moved = await workflow.moveTicket(ticket.path, result.target)
  if (!moved) refocus.value = undefined
  // Kommt der neue Stand nie, soll ein späteres Neuzeichnen den Fokus nicht mehr verschieben.
  else setTimeout(() => refocus.value === ticket.path && (refocus.value = undefined), 3_000)
}

/** Die Karte wandert in eine andere Spalte und wird neu gebaut; der Fokus geht mit. */
watch(columns, () => {
  const path = refocus.value
  if (!path) return
  const title = page.value?.querySelector<HTMLElement>(`.card-title[data-path="${CSS.escape(path)}"]`)
  // Hat der Titel den Fokus noch, steht die Karte noch in der alten Spalte: weiter warten.
  if (title && document.activeElement !== title) {
    title.focus()
    refocus.value = undefined
  }
}, { flush: 'post' })

/** In der Liste: die Spalte als Auswahl, nur mit den erlaubten Zielen. */
function choicesOf(ticket: Ticket, current: string): { id: string; title: string }[] {
  const config = workflow.config
  if (!config) return []
  return config.columns.filter(({ id }) => id === current || !workflow.moveRefusalOf(ticket, id))
}

async function moveFromList(event: Event, ticket: Ticket, current: string): Promise<void> {
  const select = event.target as HTMLSelectElement
  const moved = await workflow.moveTicket(ticket.path, select.value)
  if (!moved) select.value = current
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

/* Das geöffnete Ticket rollt ins Bild, etwa ein eben angelegtes unten in einer langen Spalte (workflow-board/39). */
watch(() => workflow.ticketPath, async (path) => {
  if (!path) return
  await nextTick()
  const title = page.value?.querySelector<HTMLElement>(`.card-title[data-path="${CSS.escape(path)}"]`)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  title?.closest('.card, tr')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
})

/* „Archiv zeigen“ hängt die Spalte rechts an: Sie rollt ins Bild. */
watch(() => workflow.showArchived, async (now) => {
  if (!now || workflow.layout !== 'board') return
  await nextTick()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  columnsEl.value?.querySelector('.column.archive')?.scrollIntoView({ inline: 'end', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
})

/* Stehen rechts weitere Spalten, blendet der Rand sanft aus: Da kommt noch etwas. */
const moreRight = ref(false)
function measure(): void {
  const el = columnsEl.value
  moreRight.value = !!el && el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}
const resize = new ResizeObserver(measure)
watch(columnsEl, (el, before) => {
  if (before) resize.unobserve(before)
  if (el) resize.observe(el)
  measure()
})
watch(() => columns.value.length, () => void nextTick(measure))

/* Wiederbeleben gleich im Hinweis des eingestellten Features. */
const restorable = computed(() => (workflow.featureId ? workflow.restorableOf(workflow.featureId).length : 0))
const restoreTickets = ref(true)
const reviving = ref(false)
const reviveError = ref<string>()
watch(() => workflow.featureId, () => {
  restoreTickets.value = true
  reviveError.value = undefined
})
async function revive(): Promise<void> {
  const id = workflow.featureId
  if (!id || reviving.value) return
  reviving.value = true
  reviveError.value = undefined
  const result = await workflow.revive(id, { restoreTickets: restoreTickets.value && restorable.value > 0 })
  reviving.value = false
  if (!result.ok) reviveError.value = result.message
}

function showIssues(): void {
  if (issuesFolder.value) explorer.reveal(issuesFolder.value)
}

/*
 * Tasten im Board: N legt ein Ticket an, / springt in die Suche. Nicht in
 * Eingabefeldern und im Terminal, nicht unter einem Dialog, und nur, solange
 * das Board zu sehen ist.
 */
function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
  const key = event.key
  if (key !== 'n' && key !== 'N' && key !== '/') return
  const target = event.target instanceof HTMLElement ? event.target : undefined
  if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
  if (target && target !== document.body && !target.closest('.workflow')) return
  if (document.querySelector('dialog:modal') || terminals.dialogOpen || terminals.searchOpen || terminals.pickerOpen) return
  if (!page.value || page.value.offsetParent === null) return
  if (key === '/') {
    event.preventDefault()
    search.value?.focus()
    return
  }
  if (!workflow.feature || sunset.value) return
  event.preventDefault()
  workflow.newTicketOpen = true
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  resize.disconnect()
})
</script>

<template>
  <section ref="page" class="workflow-page board-page" aria-labelledby="board-title">
    <header>
      <button type="button" class="button quiet back" @click="workflow.showFeatures()">
        <AppIcon name="back" /> {{ t.workflow.board.back }}
      </button>
      <div class="title-row">
        <div class="heading">
          <div class="name">
            <h1 id="board-title" tabindex="-1">{{ workflow.feature?.title ?? workflow.featureId }}</h1>
            <button
              v-if="workflow.feature"
              type="button"
              class="icon-button edit"
              :aria-label="t.workflow.board.editFeatureLabel"
              :title="t.workflow.board.editFeatureLabel"
              @click="workflow.editFeatureOpen = true"
            >
              <AppIcon name="rename" />
            </button>
          </div>
          <button v-if="workflow.feature" type="button" class="path" :title="t.workflow.board.showInExplorer" @click="showIssues">{{ issuesFolder }}/</button>
        </div>
        <div v-if="workflow.feature && !sunset" class="actions">
          <TemplateSplitButton
            v-if="boardTemplate"
            entry="feature-session"
            :subject="() => workflow.feature && { kind: 'board', feature: workflow.feature }"
            :context="t.workflow.templates.picker.forFeature(workflow.feature.title)"
            @start="(choice) => workflow.featureId && workflow.startBoardSession(workflow.featureId, choice)"
          >
            <button
              type="button"
              class="button new-session main"
              :title="[t.workflow.templates.picker.startWith(boardTemplate.name), boardTemplate.description, t.workflow.templates.picker.altHint].filter(Boolean).join('. ')"
              :aria-label="boardTemplate.name"
              @click="(event: MouseEvent) => workflow.featureId && workflow.startBoardSession(workflow.featureId, event.altKey ? workflow.optionsChoice('feature-session') : undefined)"
            >
              <AppIcon name="terminal" /><span class="label">{{ boardTemplate.name }}</span>
            </button>
          </TemplateSplitButton>
          <BoardNewMenu
            :light="!workflow.ticketPath"
            :disabled="false"
            @ticket="workflow.newTicketOpen = true"
            @bug="workflow.newBugOpen = true"
          />
        </div>
      </div>
      <div v-if="workflow.feature && all.length" class="summary-row">
        <ul class="summary" :aria-label="t.workflow.counts.label">
          <li v-for="item in attentionItems" :key="item.status" :class="`status-${item.status}`">
            <button
              type="button"
              class="count-filter"
              :aria-pressed="attention === item.status"
              :title="t.workflow.board.attentionFilter"
              @click="toggleAttention(item.status)"
            >
              <span class="status-dot" aria-hidden="true"></span><span class="status-word">{{ item.text }}</span>
            </button>
          </li>
          <li><strong>{{ counts.open }}</strong> {{ t.workflow.counts.open }}</li>
          <li v-if="counts.blocked"><AppIcon name="lock" /><strong>{{ counts.blocked }}</strong> {{ t.workflow.counts.blocked }}</li>
          <li v-if="counts.closed"><AppIcon name="check" /><strong>{{ counts.closed }}</strong> {{ t.workflow.counts.closed }}</li>
          <li v-if="counts.archived"><AppIcon name="archive" /><strong>{{ counts.archived }}</strong> {{ t.workflow.counts.archived }}</li>
        </ul>
        <span class="result-count" role="status">
          {{ t.workflow.board.shown(shown.length, all.length) }}<template v-if="closedHidden"> · {{ t.workflow.board.closedHidden(closedHidden) }}</template>
        </span>
      </div>
      <div v-if="workflow.feature && all.length" class="filters">
        <input
          ref="search"
          v-model="workflow.query"
          type="search"
          class="search"
          :placeholder="t.workflow.board.search"
          :aria-label="t.workflow.board.search"
          :title="t.workflow.board.shortcut(t.workflow.board.search, '/')"
          aria-keyshortcuts="/"
        />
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
      </div>
    </header>

    <!-- Immer da, damit Bildschirmleser jeden neuen Hinweis ansagen. -->
    <div class="board-notices" role="status">
      <p v-if="workflow.boardNotice" class="notice board-notice result" :class="{ error: workflow.boardNotice.error }">
        <span class="notice-text">{{ workflow.boardNotice.text }}</span>
        <button
          v-if="workflow.boardNotice.action"
          type="button"
          class="text-button notice-action"
          @click="workflow.boardNotice?.action?.run()"
        >{{ workflow.boardNotice.action.label }}</button>
        <button type="button" class="text-button dismiss" @click="workflow.boardNotice = undefined">{{ t.workflow.board.closeNotice }}</button>
      </p>
    </div>

    <section v-if="workflow.feature && sunset" class="board-notice sunset" aria-labelledby="sunset-title">
      <p id="sunset-title" class="sunset-title">{{ t.workflow.board.sunsetNotice(workflow.feature.sunsetReason ?? '') }}</p>
      <p class="sunset-hint">{{ t.workflow.board.sunsetHint }}</p>
      <div class="sunset-actions">
        <button type="button" class="button" :class="{ primary: !workflow.ticketPath }" :disabled="reviving" @click="revive">
          {{ reviving ? t.workflow.restore.busy : t.workflow.board.revive }}
        </button>
        <label v-if="restorable" class="check"><input v-model="restoreTickets" type="checkbox" :disabled="reviving" /> {{ t.workflow.restore.option(restorable) }}</label>
      </div>
      <p v-if="reviveError" class="sunset-error" role="alert">{{ reviveError }}</p>
    </section>

    <p v-if="!workflow.feature" class="notice board-notice">{{ t.workflow.board.gone }}</p>
    <div v-else-if="!all.length" class="board-empty">
      <template v-if="!sunset">
        <p class="empty-title">{{ t.workflow.board.empty }}</p>
        <p class="empty-hint">{{ t.workflow.board.emptyHint(fallbackTitle) }}</p>
        <button type="button" class="button" @click="workflow.newTicketOpen = true">
          <AppIcon name="plus" /> {{ t.workflow.board.firstTicket }}
        </button>
      </template>
      <p v-else class="empty-hint">{{ t.workflow.board.empty }}</p>
    </div>
    <p v-else-if="!shown.length" class="notice board-notice no-match">
      {{ t.workflow.board.noMatch }}
      <button v-if="filtersActive" type="button" class="text-button reset" @click="resetFilters">{{ t.workflow.board.resetFilters }}</button>
    </p>

    <div
      v-if="workflow.feature && all.length && workflow.layout === 'board'"
      ref="columnsEl"
      class="columns"
      :class="{ dragging: !!dragged, 'more-right': moreRight }"
      role="group"
      :aria-label="t.workflow.board.columns"
      aria-describedby="board-drag-hint"
      @scroll.passive="measure"
    >
      <span id="board-drag-hint" class="visually-hidden">{{ t.workflow.board.dragHint }}</span>
      <section
        v-for="column in columns"
        :key="column.id"
        class="column"
        :class="{ over: over === column.id, droppable: droppable(column.id), refused: refused(column.id), source: !!dragged && column.id === draggedFrom, archive: column.archive }"
        :aria-labelledby="`column-${column.id}`"
        @dragover="dragOver($event, column.id)"
        @dragleave="over === column.id && (over = undefined)"
        @drop="drop($event, column.id)"
      >
        <div class="column-head">
          <span class="dot" :class="`stage-${column.color}`" aria-hidden="true"></span>
          <h2 :id="`column-${column.id}`">{{ column.title }}</h2>
          <button
            v-if="!column.archive"
            type="button"
            class="icon-button info"
            :aria-label="t.workflow.board.columnInfo(column.title)"
            :title="infoText(column.id)"
            :aria-expanded="infoOpen === column.id"
            :aria-controls="`column-info-${column.id}`"
            @click="infoOpen = infoOpen === column.id ? undefined : column.id"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="M10 9v4.5M10 6.5v.01" /></svg>
          </button>
          <span class="count">{{ column.cards.length }}</span>
        </div>
        <p v-if="infoOpen === column.id" :id="`column-info-${column.id}`" class="column-info">{{ infoText(column.id) }}</p>
        <p v-if="refused(column.id)" class="column-refusal">
          <AppIcon name="lock" /> {{ t.workflow.moveRefusal[refusalOf(column.id)!] }}
        </p>
        <div class="cards">
          <article
            v-for="ticket in column.cards"
            :key="ticket.path"
            class="card"
            :class="{
              selected: ticket.path === workflow.ticketPath,
              dragging: ticket.path === dragged,
              done: isClosed(ticket) || isArchived(ticket),
              'needs-you': workflow.sessionState(ticket) === 'needs-you'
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
              <span class="card-top-end">
                <span v-if="showKind(ticket)" class="kind" :class="{ bug: ticket.type === 'bug' }"><AppIcon v-if="ticket.type === 'bug'" name="bug" />{{ workflow.typeName(ticket.type) }}</span>
                <svg v-if="canWork(ticket)" class="grip" viewBox="0 0 12 12" aria-hidden="true">
                  <circle cx="4" cy="2.5" r="1" /><circle cx="8" cy="2.5" r="1" />
                  <circle cx="4" cy="6" r="1" /><circle cx="8" cy="6" r="1" />
                  <circle cx="4" cy="9.5" r="1" /><circle cx="8" cy="9.5" r="1" />
                </svg>
              </span>
            </div>
            <h3>
              <button
                type="button"
                class="card-title"
                :data-path="ticket.path"
                :aria-current="ticket.path === workflow.ticketPath || undefined"
                :aria-keyshortcuts="canWork(ticket) ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined"
                @click="workflow.openTicket(ticket.path)"
                @keydown="keyMove($event, ticket)"
              >
                {{ ticket.title }}
              </button>
            </h3>
            <p v-if="ticket.description" class="card-description" :title="ticket.description">{{ ticket.description }}</p>
            <div class="card-footer">
              <TicketState :ticket="ticket" :blockers="blockersOf(ticket)" />
            </div>
          </article>
          <p v-if="!column.cards.length" class="empty">
            {{ emptyText(column.id, column.archive) }}
          </p>
        </div>
      </section>
    </div>
    <div v-else-if="workflow.feature && all.length" class="list-wrap">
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
            :class="{
              selected: ticket.path === workflow.ticketPath,
              archive: column.archive,
              done: isClosed(ticket) || isArchived(ticket),
              'needs-you': workflow.sessionState(ticket) === 'needs-you'
            }"
          >
            <td class="number"><span class="ticket-id">#{{ ticket.number }}</span></td>
            <td class="title">
              <span v-if="ticket.type === 'bug'" class="bug-mark"><AppIcon name="bug" />{{ workflow.typeName('bug') }}</span>
              <button
                type="button"
                class="card-title"
                :data-path="ticket.path"
                :aria-current="ticket.path === workflow.ticketPath || undefined"
                :aria-keyshortcuts="canWork(ticket) ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined"
                @click="workflow.openTicket(ticket.path)"
                @keydown="keyMove($event, ticket)"
              >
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
            <td class="stage">
              <span class="column-cell">
                <span class="dot" :class="`stage-${column.color}`" aria-hidden="true"></span>
                <select
                  v-if="canWork(ticket) && !column.archive"
                  class="column-select"
                  :value="column.id"
                  :aria-label="t.workflow.board.listMove(`#${ticket.number}`)"
                  @change="moveFromList($event, ticket, column.id)"
                >
                  <option v-for="choice in choicesOf(ticket, column.id)" :key="choice.id" :value="choice.id">{{ choice.title }}</option>
                </select>
                <span v-else class="column-name">{{ column.title }}</span>
              </span>
            </td>
            <td class="state-cell"><div class="row-state"><TicketState :ticket="ticket" :blockers="blockersOf(ticket)" /></div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
/*
 * Board und Liste eines Features. Abstände nach der Skala 4 / 6 / 8 / 12 / 16 / 24,
 * Farben nur aus den Variablen in App.vue. Spalten tragen ihren Stufen-Ton nur
 * als Punkt; Gelb nur, wo eine Session dich braucht.
 */
.board-page {
  --page-x: clamp(14px, 3.2vw, 48px);
  container: board / inline-size;
  min-width: 0;
}

/* Kopf: kompakt, damit die Karten früh beginnen. */
.board-page > header {
  gap: 4px;
  padding-top: 14px;
  padding-bottom: 10px;
}

.board-page > header > .back {
  min-height: 28px;
  margin-left: -8px;
  padding: 0 8px;
}

.board-page .title-row {
  align-items: flex-start;
}

.heading {
  flex: 1 1 240px;
  min-width: 0;
}

.name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.name .edit {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
}

.name .edit .ui-icon {
  width: 16px;
  height: 16px;
}

/* Der Ordner der Tickets: ruhig, ein Klick zeigt ihn im Explorer. */
.path {
  display: inline-block;
  max-width: 100%;
  margin: 2px 0 0;
  padding: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
  overflow-wrap: anywhere;
}

.path:hover {
  color: var(--text);
  text-decoration: underline;
  text-decoration-color: var(--line-hover);
  text-underline-offset: 3px;
}

/* Die Aktionen brechen nur als Gruppe um, nie ein einzelner Knopf. */
.board-page .actions {
  flex: none;
  flex-wrap: nowrap;
  align-items: center;
  margin-top: 2px;
}

.new-session .label {
  white-space: nowrap;
}

@container board (max-width: 520px) {
  .new-session .label { display: none; }
  .new-session { width: 34px; padding: 0; }
}

/* Zähler und Treffer in einer Zeile, die Treffer rechts. */
.summary-row {
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin-top: 8px;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin: 0;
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

/* „braucht dich“ und „läuft“: Zähler, die filtern, wie im Raster. */
.count-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -3px -7px;
  padding: 3px 7px;
  color: inherit;
  font: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-round);
  cursor: pointer;
}

.count-filter:hover {
  background: var(--hover);
}

.count-filter[aria-pressed='true'] {
  color: var(--text);
  background: var(--surface);
  border-color: var(--status-color, var(--line));
}

.count-filter .status-word {
  font-variant-numeric: tabular-nums;
}

.status-dot {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
}

.result-count {
  margin-left: auto;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: var(--stage-color, var(--muted));
  flex-shrink: 0;
}

/* Werkzeugleiste. */
.filters {
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

/* Feste Breite: Sonst rutscht der Filter beim Umschalten unter der Maus weg. */
.filters .search {
  flex: 0 1 300px;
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

/* Hinweise: eingerückt wie Kopf und Spalten; schlägt die allgemeine Regel für `.notice` in WorkflowView. */
.board-page .board-notice {
  margin: 0 var(--page-x) 12px;
}

.board-page .board-notice.result {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  color: var(--text);
}

.board-page .board-notice.result .dismiss {
  color: var(--muted);
}

.board-page .board-notice.result .notice-action {
  color: var(--accent);
  font-weight: 600;
}

.board-page .board-notice.result .notice-action:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.board-page .board-notice.error {
  color: var(--red);
}

.board-page .board-notice.no-match {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}

.board-page .board-notice .reset {
  color: var(--accent);
}

/* Eingestellt: ein gerahmter Hinweis mit dem einen Weg hinaus. */
.board-page .board-notice.sunset {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.sunset-title {
  margin: 0;
  color: var(--text);
  font-weight: 650;
  overflow-wrap: anywhere;
}

.sunset-hint {
  margin: 0;
}

.sunset-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 8px;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--text);
  cursor: pointer;
}

.check input {
  margin: 0;
}

.sunset-error {
  margin: 4px 0 0;
  color: var(--red);
}

/* Ein Feature ohne Tickets: ein Hinweis mit dem ersten Schritt statt leerer Spalten. */
.board-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  margin: 4px var(--page-x) 16px;
  padding: 24px;
  border: 1px dashed var(--line);
  border-radius: var(--radius-l);
}

.empty-title {
  margin: 0;
  color: var(--text);
  font-weight: 650;
}

.empty-hint {
  margin: 0 0 8px;
  color: var(--muted);
}

.board-empty > .empty-hint:only-child {
  margin: 0;
}

/* Spalten: nebeneinander, bei Bedarf seitlich rollend; schmal fast so breit wie das Fenster. */
.columns {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(min(232px, 82cqi), 1fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
  padding: 4px var(--page-x) 16px;
  overflow: auto;
  overscroll-behavior-x: contain;
  scroll-padding-inline: var(--page-x);
  scroll-snap-type: x proximity;
}

/* Rechts geht es weiter: Der Rand blendet aus, statt hart abzuschneiden. */
.columns.more-right {
  mask-image: linear-gradient(to right, black calc(100% - 40px), transparent);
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
  transition: border-color 120ms ease, background-color 120ms ease, opacity 120ms ease;
}

/* Beim Ziehen: mögliche Ziele gestrichelt, das Ziel unter der Maus deutlich, abgelehnte gedämpft mit Grund. */
.column.refused {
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
  padding: 10px 10px 6px 12px;
}

.column-head h2 {
  min-width: 0;
  margin: 0;
  font-size: var(--text-m);
  font-weight: 650;
  overflow-wrap: anywhere;
}

.column-head .info {
  width: 24px;
  height: 24px;
  color: var(--hidden);
}

.column-head .info[aria-expanded='true'] {
  color: var(--text);
  background: var(--hover);
}

.column-head .info svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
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

.column-info,
.column-refusal {
  margin: 0 12px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.45;
}

.column-refusal {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text);
  font-weight: 600;
}

.column-refusal .ui-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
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
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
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
  background: var(--selected);
  border-color: var(--line-accent);
}

/* Die Session braucht dich: wie die Kachel, warmer Grund und gelber Rahmen, dazu das Wort. */
.card.needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

.card.needs-you.selected {
  background: var(--selected);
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
  min-height: 20px;
  color: var(--muted);
  font-size: var(--text-s);
}

.card-top-end {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

/* Anfasser: erst bei Zeiger oder Fokus, damit Karten in Ruhe ruhig bleiben. */
.grip {
  width: 12px;
  height: 12px;
  fill: var(--hidden);
  opacity: 0;
  transition: opacity 120ms ease;
}

.card:hover .grip,
.card:focus-within .grip {
  opacity: 1;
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
  color: var(--muted);
}

.kind {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  white-space: nowrap;
}

.kind .ui-icon,
.bug-mark .ui-icon {
  width: 12px;
  height: 12px;
}

.kind.bug,
.bug-mark {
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

/* Eine Zeile Beschreibung; der ganze Text steht im Tooltip und in den Details. */
.card-description {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.45;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.card-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-height: 30px;
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.card.needs-you .card-footer {
  border-top-color: var(--amber-line);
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
  /* Die Liste richtet sich nach dem Platz, den sie hat, nicht nach dem Fenster:
     Neben den Ticket-Details ist er viel schmaler. */
  container: ticket-list / inline-size;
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

/*
 * Oben ausgerichtet: Bricht ein Titel um, bleiben Nummer, Typ, Spalte und Stand
 * auf seiner ersten Zeile. Jede Zelle hat dafür oben eine 30 px hohe Zeile.
 */
.ticket-list td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}

.ticket-list td.number,
.ticket-list td.type {
  padding-top: 13px;
  line-height: 20px;
}

.ticket-list tbody tr:last-child td {
  border-bottom: 0;
}

.ticket-list tbody tr:last-child td:first-child { border-bottom-left-radius: var(--radius-l); }
.ticket-list tbody tr:last-child td:last-child { border-bottom-right-radius: var(--radius-l); }

.ticket-list tbody tr:hover td {
  background: var(--hover);
}

/* Gewählt: Fläche und ein feiner Rahmen um die ganze Zeile, wie die gewählte Karte. */
.ticket-list tr.selected td,
.ticket-list tbody tr.selected:hover td {
  background: var(--selected);
}

.ticket-list tr.selected {
  outline: 1px solid var(--line-accent);
  outline-offset: -1px;
}

.ticket-list tr.needs-you:not(.selected) td {
  background: var(--amber-bg);
}

.ticket-list tr.needs-you {
  outline: 1px solid var(--amber-line-strong);
  outline-offset: -1px;
}

.ticket-list tr:has(.card-title:focus-visible) td {
  background: var(--hover);
}

/* Archiviert: nur der Titel tritt zurück, der Rest bleibt lesbar. */
.ticket-list tr.archive .card-title {
  color: var(--hidden);
}

.ticket-list .number {
  width: 1%;
  white-space: nowrap;
}

.ticket-list .title {
  min-width: 12em;
}

.ticket-list .title .card-title {
  display: block;
  padding: 5px 0;
  line-height: 20px;
}

.ticket-list .title .card-description {
  margin: 0;
  /* Anders als auf der Karte bricht die Beschreibung um, höchstens zwei Zeilen:
     Eine Zeile ohne Umbruch machte die Tabelle so breit wie der ganze Text. */
  display: -webkit-box;
  white-space: normal;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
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

/* Bug-Marke vor dem Titel: nur, wenn die Spalte Typ fehlt. */
.bug-mark {
  display: none;
  align-items: center;
  gap: 4px;
  float: left;
  margin: 6px 8px 0 0;
  font-size: var(--text-s);
  line-height: 18px;
}

.column-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  color: var(--text);
}

/* Schlägt die allgemeine Feldregel in WorkflowView: kompakt in der Zeile. */
.ticket-list .column-select {
  /* Alle Auswahlen gleich breit, damit die Spalte ruhig steht. */
  inline-size: 100%;
  min-inline-size: 8em;
  max-inline-size: 10.5em;
  min-height: 30px;
  padding: 2px 6px;
  font-size: var(--text-s);
  border-radius: var(--radius-m);
}

.row-state {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 30px;
}

/* Mittel: Typ steht nicht in eigener Spalte, der Bug bleibt vor dem Titel. */
@container ticket-list (width < 800px) {
  .ticket-list .type { display: none; }
  .bug-mark { display: inline-flex; }
}

/*
 * Schmal: jede Zeile in zwei Zeilen, nichts rollt seitlich. Oben Nummer und
 * Titel, darunter Spalte und Stand, bündig mit dem Titel. Die Kopfzeile bleibt
 * für Screenreader, die Zellen tragen ihre Bedeutung selbst (Auswahl, Wort).
 */
@container ticket-list (width < 600px) {
  .ticket-list,
  .ticket-list tbody {
    display: block;
  }

  .ticket-list {
    overflow: hidden;
  }

  .ticket-list thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .ticket-list tbody tr {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 4px 12px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--line);
  }

  .ticket-list tbody tr:last-child {
    border-bottom: 0;
  }

  .ticket-list td,
  .ticket-list td.number,
  .ticket-list td.title,
  .ticket-list td.type,
  .ticket-list td.stage,
  .ticket-list td.state-cell {
    display: block;
    width: auto;
    padding: 0;
    border: 0;
  }

  .ticket-list td.number {
    grid-area: 1 / 1;
    padding-top: 5px;
  }

  .ticket-list td.title {
    grid-area: 1 / 2 / auto / -1;
    min-width: 0;
  }

  .ticket-list td.stage {
    grid-area: 2 / 2;
  }

  .ticket-list td.state-cell {
    grid-area: 2 / 3;
    min-width: 0;
    white-space: normal;
  }

  .ticket-list td.type {
    display: none;
  }

  .row-state {
    flex-wrap: wrap;
    gap: 6px 12px;
  }

  .ticket-list .column-select {
    inline-size: 10.5em;
  }

  /* Die Flächen liegen jetzt auf der Zeile; die Zellen ziehen mit. */
  .ticket-list tbody tr:hover { background: var(--hover); }
  .ticket-list tr:has(.card-title:focus-visible) { background: var(--hover); }
  .ticket-list tr.needs-you:not(.selected) { background: var(--amber-bg); }
  .ticket-list tr.selected,
  .ticket-list tbody tr.selected:hover { background: var(--selected); }
}

@media (prefers-reduced-motion: reduce) {
  .column,
  .card,
  .grip {
    transition: none;
  }
}

@media (forced-colors: active) {
  .dot,
  .status-dot {
    border: 1px solid CanvasText;
  }

  .grip {
    fill: CanvasText;
  }
}
</style>
