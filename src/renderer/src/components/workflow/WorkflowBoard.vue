<script setup lang="ts">
/**
 * Das Board eines Features: Kopf mit Zählern, Suche und Filtern, darunter die
 * Spalten mit ihren Karten oder dieselben Tickets als Liste. Karten, deren
 * Session dich braucht, stehen oben und tragen den gelben Rahmen der Kachel.
 * Was gezeigt wird und wohin eine Karte darf, entscheidet `board-view.ts`.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { countTickets } from '../../../../shared/workflow/board'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { api } from '../../app/api'
import { useKeys, type KeyContext } from '../../composables/use-keys'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import BoardActions from './BoardActions.vue'
import BoardColumns from './BoardColumns.vue'
import BoardEmpty from './BoardEmpty.vue'
import BoardFilters from './BoardFilters.vue'
import BoardHeading from './BoardHeading.vue'
import BoardNotice from './BoardNotice.vue'
import BoardSummary from './BoardSummary.vue'
import BoardSunset from './BoardSunset.vue'
import BoardTicketList from './BoardTicketList.vue'
import {
  boardColumns,
  boardTakesShortcut,
  filterTickets,
  filtersActive as filtersActiveOf,
  keyMoveDirection,
  keyMovePlan,
  listRows,
  moveRefusalText,
  type Attention
} from '../../workflow/board-view'

const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const boardNotices = useWorkflowNoticesStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const page = ref<HTMLElement>()
const filters = ref<InstanceType<typeof BoardFilters>>()

const all = computed(() => board.featureTickets)
/** Eingestellt: keine neue Arbeit, nur Lesen, Archivieren und Wiederbeleben. */
const sunset = computed(() => !!board.feature?.sunset)
/** Ein aktives Feature: Nur dann gibt es „Neue Session“, „Neu“ und die Taste N. */
const canAdd = computed(() => !!board.feature && !sunset.value)
const hasTickets = computed(() => !!board.feature && all.value.length > 0)

/** Die Zähler „braucht dich“ und „läuft“ filtern die Karten, wie im Raster. */
const attention = ref<Attention>()
watch(
  () => board.featureId,
  () => (attention.value = undefined)
)
function toggleAttention(status: Attention): void {
  attention.value = attention.value === status ? undefined : status
}

const filter = computed(() => ({
  query: navigation.query,
  openOnly: navigation.openOnly,
  attention: attention.value,
  showArchived: navigation.showArchived
}))
const filtersActive = computed(() => filtersActiveOf(filter.value))
/** Archivierte nur mit „Archiv zeigen“, dann in ihrer eigenen Spalte. */
const shown = computed(() => filterTickets(all.value, filter.value, boardSessions.sessionState, board.typeName).shown)
const counts = computed(() => countTickets(all.value, board.tickets))

function resetFilters(): void {
  navigation.query = ''
  attention.value = undefined
  if (navigation.openOnly) navigation.setOpenOnly(false)
}

const columns = computed(() =>
  board.config
    ? boardColumns(
        board.config,
        shown.value,
        {
          openOnly: navigation.openOnly,
          showArchived: navigation.showArchived,
          archivedCount: counts.value.archived,
          archiveTitle: t.value.workflow.board.archiveColumn
        },
        boardSessions.sortForColumn
      )
    : []
)
const showColumns = computed(() => hasTickets.value && navigation.layout === 'board')

/** Die Liste: dieselben Tickets in derselben Reihenfolge wie in den Spalten. */
const rows = computed(() => listRows(columns.value))

/* Mit der Tastatur: Alt+←/→ auf dem Titel schiebt die Karte in die nächste erlaubte Spalte. */
const refocus = ref<string>()
/** Welche Spalte ihre Erklärung zeigt; hier statt in BoardColumns, damit ein Wechsel zur Liste sie nicht schließt. */
const infoOpen = ref<string>()
async function keyMove(event: KeyboardEvent, ticket: Ticket): Promise<void> {
  const direction = keyMoveDirection(event, api.host.id)
  const config = board.config
  if (!direction || !config) return
  event.preventDefault()
  const plan = keyMovePlan(ticket, config, sunset.value, direction, (column) => board.moveRefusalOf(ticket, column))
  if (!('target' in plan)) {
    boardNotices.notifyBoard(moveRefusalText(plan.refusal, `#${ticket.number}`, t.value.workflow))
    return
  }
  refocus.value = ticket.path
  const moved = await writes.moveTicket(ticket.path, plan.target)
  if (!moved) refocus.value = undefined
  // Kommt der neue Stand nie, soll ein späteres Neuzeichnen den Fokus nicht mehr verschieben.
  else setTimeout(() => refocus.value === ticket.path && (refocus.value = undefined), 3_000)
}

/** Die Karte wandert in eine andere Spalte und wird neu gebaut; der Fokus geht mit. */
watch(
  columns,
  () => {
    const path = refocus.value
    if (!path) return
    const title = page.value?.querySelector<HTMLElement>(`.card-title[data-path="${CSS.escape(path)}"]`)
    // Hat der Titel den Fokus noch, steht die Karte noch in der alten Spalte: weiter warten.
    if (title && document.activeElement !== title) {
      title.focus()
      refocus.value = undefined
    }
  },
  { flush: 'post' }
)

/* Das geöffnete Ticket rollt ins Bild, etwa ein eben angelegtes unten in einer langen Spalte (workflow-board/39). */
watch(
  () => board.ticketPath,
  async (path) => {
    if (!path) return
    await nextTick()
    const title = page.value?.querySelector<HTMLElement>(`.card-title[data-path="${CSS.escape(path)}"]`)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    title
      ?.closest('.card, tr')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }
)

/** Liegt das Board vorn: Es ist zu sehen. Unter einem Overlay kommt die Taste gar nicht an (`useKeys`). */
const boardInFront = (): boolean => !!page.value && page.value.offsetParent !== null

/* Tasten im Board: N legt ein Ticket an, / springt in die Suche (Regeln in `boardTakesShortcut`). */
const takes = (shortcut: 'board-filter' | 'board-new-ticket', { target }: KeyContext): boolean =>
  boardTakesShortcut(shortcut, {
    target: target instanceof HTMLElement ? target : undefined,
    body: document.body,
    inFront: boardInFront,
    canAdd: canAdd.value
  })
useKeys({
  'board-filter': (context) => {
    if (!takes('board-filter', context)) return false
    filters.value?.focus()
  },
  'board-new-ticket': (context) => {
    if (!takes('board-new-ticket', context)) return false
    workflowDialogs.show({ kind: 'new-ticket' })
  }
})
</script>

<template>
  <section ref="page" class="page board-page" aria-labelledby="board-title">
    <header>
      <!-- Aus einem Epic geöffnet, führt „zurück“ ins Epic; sonst ins Feature Backlog (workflow-board/49). -->
      <button
        v-if="navigation.backEpic"
        type="button"
        class="button quiet back back-link"
        :title="t.workflow.board.backToEpic(navigation.backEpic.title)"
        @click="navigation.showEpic(navigation.backEpic.id)"
      >
        <AppIcon name="back" /> {{ navigation.backEpic.title }}
      </button>
      <button
        v-else
        type="button"
        class="button quiet back back-link"
        :title="t.workflow.board.backTitle"
        @click="navigation.showFeatures()"
      >
        <AppIcon name="back" /> {{ t.workflow.board.back }}
      </button>
      <div class="title-row">
        <BoardHeading />
        <BoardActions v-if="canAdd" />
      </div>
      <BoardSummary
        v-if="hasTickets"
        :attention="attention"
        :counts="counts"
        :shown="shown.length"
        @toggle="toggleAttention"
      />
      <BoardFilters v-if="hasTickets" ref="filters" :archived="counts.archived" />
    </header>

    <!-- Immer da, damit Bildschirmleser jeden neuen Hinweis ansagen. -->
    <div class="board-notices" role="status">
      <BoardNotice />
    </div>

    <BoardSunset />

    <p v-if="!board.feature" class="notice board-notice">{{ t.workflow.board.gone }}</p>
    <BoardEmpty v-else-if="!all.length" />
    <p v-else-if="!shown.length" class="notice board-notice no-match">
      {{ t.workflow.board.noMatch }}
      <button v-if="filtersActive" type="button" class="text-button reset" @click="resetFilters">
        {{ t.workflow.board.resetFilters }}
      </button>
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
 * Farben nur aus den Variablen in styles/tokens.css. Spalten tragen ihren Stufen-Ton nur
 * als Punkt; Gelb nur, wo eine Session dich braucht.
 */
.board-page {
  --page-x: var(--page-inline);
  container: board / inline-size;
  min-width: 0;
}

/* Kopf: kompakt, damit die Karten früh beginnen. */
.board-page > header {
  gap: 4px;
  padding-top: var(--page-top-back);
  padding-bottom: 10px;
}

/* Hinweise: eingerückt wie Kopf und Spalten; schlägt die allgemeine Regel für `.page .notice` in styles/pages.css. */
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
  /* Oben kein Innenabstand: Die Kopfzeile der Liste klebt sonst darunter, und die Zeilen scheinen darüber durch. */
  padding: 0 var(--page-x) 16px;
  overflow: auto;
  /* Die Liste richtet sich nach dem Platz, den sie hat, nicht nach dem Fenster:
     Neben den Ticket-Details ist er viel schmaler. */
  container: ticket-list / inline-size;
}

.list-wrap > :first-child {
  margin-top: 4px;
}
</style>
