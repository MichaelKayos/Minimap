<script setup lang="ts">
/**
 * Das Board eines Features: Kopf mit Zählern, Suche und Filtern, darunter die
 * Spalten mit ihren Karten oder dieselben Tickets als Liste. Karten, deren
 * Session dich braucht, stehen oben und tragen den gelben Rahmen der Kachel.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { columnOf, countTickets, isArchived, isClosed, matchesQuery, type MoveRefusal } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import BoardActions from './BoardActions.vue'
import BoardColumns from './BoardColumns.vue'
import BoardEmpty from './BoardEmpty.vue'
import BoardFilters from './BoardFilters.vue'
import BoardHeading from './BoardHeading.vue'
import BoardNotice from './BoardNotice.vue'
import { keyboardMove } from './BoardRules'
import BoardSummary from './BoardSummary.vue'
import BoardSunset from './BoardSunset.vue'
import BoardTicketList from './BoardTicketList.vue'
import { boardShortcut, canWorkOn, type Attention, type BoardColumn } from './board-view'

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()

const page = ref<HTMLElement>()
const filters = ref<InstanceType<typeof BoardFilters>>()

const all = computed(() => workflow.featureTickets)
/** Eingestellt: keine neue Arbeit, nur Lesen, Archivieren und Wiederbeleben. */
const sunset = computed(() => !!workflow.feature?.sunset)
/** Ein aktives Feature: Nur dann gibt es „Neue Session“, „Neu“ und die Taste N. */
const canAdd = computed(() => !!workflow.feature && !sunset.value)
const hasTickets = computed(() => !!workflow.feature && all.value.length > 0)
const canWork = (ticket: Ticket): boolean => canWorkOn(ticket, workflow.feature)

/** Die Zähler „braucht dich“ und „läuft“ filtern die Karten, wie im Raster. */
const attention = ref<Attention>()
watch(() => workflow.featureId, () => (attention.value = undefined))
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

function resetFilters(): void {
  workflow.query = ''
  attention.value = undefined
  if (workflow.openOnly) workflow.setOpenOnly(false)
}

const columns = computed((): BoardColumn[] => {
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
const showColumns = computed(() => hasTickets.value && workflow.layout === 'board')

/** Die Liste: dieselben Tickets in derselben Reihenfolge wie in den Spalten. */
const rows = computed(() => columns.value.flatMap((column) => column.cards.map((ticket) => ({ ticket, column }))))

/* Mit der Tastatur: Alt+←/→ auf dem Titel schiebt die Karte in die nächste erlaubte Spalte. */
const refocus = ref<string>()
/** Welche Spalte ihre Erklärung zeigt; hier statt in BoardColumns, damit ein Wechsel zur Liste sie nicht schließt. */
const infoOpen = ref<string>()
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

/* Das geöffnete Ticket rollt ins Bild, etwa ein eben angelegtes unten in einer langen Spalte (workflow-board/39). */
watch(() => workflow.ticketPath, async (path) => {
  if (!path) return
  await nextTick()
  const title = page.value?.querySelector<HTMLElement>(`.card-title[data-path="${CSS.escape(path)}"]`)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  title?.closest('.card, tr')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
})

/** Liegt das Board vorn: kein Dialog und keine Suche darüber, und es ist zu sehen. */
const overlayOpen = (): boolean => !!document.querySelector('dialog:modal') || terminals.dialogOpen || terminals.searchOpen || terminals.pickerOpen
const boardInFront = (): boolean => !overlayOpen() && !!page.value?.offsetParent

/* Tasten im Board: N legt ein Ticket an, / springt in die Suche (Regeln in `boardShortcut`). */
function onKeydown(event: KeyboardEvent): void {
  const target = event.target instanceof HTMLElement ? event.target : undefined
  const shortcut = boardShortcut(event, { target, body: document.body, inFront: boardInFront, canAdd: canAdd.value })
  if (!shortcut) return
  event.preventDefault()
  if (shortcut === 'search') filters.value?.focus()
  else workflow.newTicketOpen = true
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <section ref="page" class="workflow-page board-page" aria-labelledby="board-title">
    <header>
      <button type="button" class="button quiet back" @click="workflow.showFeatures()">
        <AppIcon name="back" /> {{ t.workflow.board.back }}
      </button>
      <div class="title-row">
        <BoardHeading />
        <BoardActions v-if="canAdd" />
      </div>
      <BoardSummary v-if="hasTickets" :attention="attention" :counts="counts" :shown="shown.length" @toggle="toggleAttention" />
      <BoardFilters v-if="hasTickets" ref="filters" :archived="counts.archived" />
    </header>

    <!-- Immer da, damit Bildschirmleser jeden neuen Hinweis ansagen. -->
    <div class="board-notices" role="status">
      <BoardNotice />
    </div>

    <BoardSunset />

    <p v-if="!workflow.feature" class="notice board-notice">{{ t.workflow.board.gone }}</p>
    <BoardEmpty v-else-if="!all.length" />
    <p v-else-if="!shown.length" class="notice board-notice no-match">
      {{ t.workflow.board.noMatch }}
      <button v-if="filtersActive" type="button" class="text-button reset" @click="resetFilters">{{ t.workflow.board.resetFilters }}</button>
    </p>

    <BoardColumns v-if="showColumns" v-model:info-open="infoOpen" :columns="columns" @key-move="keyMove" />
    <div v-else-if="hasTickets" class="list-wrap">
      <BoardTicketList v-if="rows.length" :rows="rows" @key-move="keyMove" />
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
</style>
