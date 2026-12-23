<script setup lang="ts">
/**
 * Die Details eines Tickets neben dem Board. Kein modaler Dialog: Explorer und
 * Board bleiben bedienbar, Dateien lassen sich aus dem Explorer hierher ziehen.
 *
 * Aufgebaut als Entscheidung, nicht als Liste von Eigenschaften: oben Spalte,
 * Status, Blocker und verknüpfte Sessions (`TicketFields`); dann der Auftrag (bei einem Bug
 * dessen Abschnitte), die Abnahmekriterien, die Dateien und eingeklappt die
 * Kommentare. Unten eine Zeile Aktionen mit dem, was sie bewirken (`TicketFooter`).
 */
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRunbook } from '../../composables/use-runbook'
import RunbookPanel from './RunbookPanel.vue'
import { isClosed } from '../../../../shared/workflow/board'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { shortcutsFor } from '../../menus/shortcuts'
import { useOverlaysStore } from '../../stores/overlays'
import { useEnvironmentStore } from '../../stores/environment'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { ticketRef } from '../../../../shared/workflow/ticket-ref'
import TicketTools from './TicketTools.vue'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import { useTicketNextStep } from '../../composables/use-ticket-next-step'
import { detailsKey, ticketAccess } from '../../workflow/ticket-view'
import BugLinks from './BugLinks.vue'
import TicketBrief from './TicketBrief.vue'
import TicketComments from './TicketComments.vue'
import TicketConfirmDialog from './TicketConfirmDialog.vue'
import TicketCriteria from './TicketCriteria.vue'
import TicketFields from './TicketFields.vue'
import TicketFooter from './TicketFooter.vue'
import TicketNotices from './TicketNotices.vue'
import TicketReferences from './TicketReferences.vue'
import './ticket-sections.css'

const board = useWorkflowStateStore()
const navigation = useWorkflowNavigationStore()
const writes = useWorkflowWritesStore()
const t = useMessages()
const slots = usePluginSlotsStore()
const shortcut = shortcutsFor(api.host)
const panel = useTemplateRef('panel')
const heading = useTemplateRef('heading')

const ticket = computed(() => board.ticket)
const environment = useEnvironmentStore()
/** Was die Hinweise der Erweiterungen bekommen (erweiterungen/26): die gezeigte Fassung, im Worktree oder hier. */
const reference = computed(
  () =>
    ticket.value &&
    ticketRef(ticket.value.path, ticket.value.worktree ?? environment.environment?.path ?? '', 'details')
)
const book = useRunbook(() => ticket.value)
const showBook = ref(false)
const sunset = computed(() => !!ticket.value && board.isSunset(ticket.value.feature))
/** Was die Details erlauben (`ticketAccess`): nur lesen, und warum; „Wieder öffnen“. */
const access = computed(() => (ticket.value ? ticketAccess(ticket.value, sunset.value) : undefined))
const archived = computed(() => !!access.value?.archived)
/**
 * Geschlossen, archiviert oder im eingestellten Feature: nur lesen.
 * Archivieren und Wiederherstellen gehen trotzdem, Wieder öffnen bei geschlossenen.
 */
const closed = computed(() => !!access.value?.readOnly)
const reopenable = computed(() => !!access.value?.reopenable)
/** Nur zur Anzeige: warum das Ticket nur zu lesen ist. */
const readOnlyReason = computed(() => access.value?.reason)
const busy = computed(() => !!ticket.value && writes.isBusy(ticket.value.path))
const isBug = computed(() => ticket.value?.type === 'bug')

/* Der nächste Schritt (für Strg/Cmd+Enter); die Knöpfe dazu zeigt `TicketFooter`. */
const { next, openFirst, primary } = useTicketNextStep(ticket, { closed, busy })

/* „Speichert …“ erst, wenn das Schreiben länger dauert: Kurze Schreibvorgänge flackern sonst. */
const showSaving = ref(false)
let savingTimer: ReturnType<typeof setTimeout> | undefined
watch(busy, (now) => {
  clearTimeout(savingTimer)
  if (!now) showSaving.value = false
  else savingTimer = setTimeout(() => (showSaving.value = true), 300)
})
onBeforeUnmount(() => clearTimeout(savingTimer))
const savingText = computed(() => (showSaving.value ? t.value.workflow.ticketDetails.saving : ''))

/** Das Feld für ein neues Kriterium; hier, damit es einen Wechsel des Reiters übersteht. */
const newCriterion = ref('')

/* Rückfragen im App-Dialog: Schließen immer, Archivieren bei einem offenen Ticket. */
const confirming = ref<'resolve' | 'archive'>()
let opener: HTMLElement | undefined
function ask(kind: 'resolve' | 'archive'): void {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
  confirming.value = kind
}
function closeQuestion(): void {
  confirming.value = undefined
  void nextTick(() => (opener?.isConnected ? opener : heading.value)?.focus())
}
function confirmed(): void {
  const current = ticket.value
  const kind = confirming.value
  closeQuestion()
  if (!current || !kind) return
  const done = kind === 'resolve' ? writes.resolveTicket(current.path) : writes.archiveTicket(current.path)
  // Der Knopf, der fragte, verschwindet danach: Der Fokus geht auf die Überschrift, nicht verloren.
  void done.then(async (written) => {
    if (!written) return
    await nextTick()
    if (!opener?.isConnected) heading.value?.focus()
  })
}

// Ein anderes Ticket: oben anfangen, Fokus auf die Überschrift (workflow-board/25: Sie steht im Kopf, nicht im Inhalt).
watch(
  () => board.ticketPath,
  async (path) => {
    if (!path) return
    confirming.value = undefined
    showBook.value = false
    await nextTick()
    panel.value?.scrollTo({ top: 0 })
    heading.value?.focus({ preventScroll: true })
  },
  { immediate: true }
)

/* Tastatur: Esc blendet aus, Strg/Cmd+Enter startet. */
const choosing = ref(false)
const overlays = useOverlaysStore()
function keydown(event: KeyboardEvent): void {
  const action = detailsKey(event, {
    modifier: event[shortcut.modifier],
    // Ein Overlay, als die Taste ankam: Ein Menü in den Details schließt bei Esc schon vorher.
    covered: choosing.value || !!overlays.topAt(event),
    canPrimary: !!openFirst.value || !!next.value?.canStart
  })
  if (!action) return
  event.preventDefault()
  if (action === 'close') {
    navigation.closeTicket()
    void nextTick(() => document.querySelector<HTMLElement>('.card-title[aria-current], #board-title')?.focus())
  } else primary()
}
</script>

<template>
  <aside v-if="ticket" class="ticket-details" :aria-label="t.workflow.ticket.label" @keydown="keydown">
    <header class="head">
      <div class="heading">
        <p class="meta">
          <span class="feature-name">{{ board.feature?.title }}</span>
          <span class="kind" :class="{ bug: isBug }">
            <AppIcon v-if="isBug" name="bug" /> {{ board.typeName(ticket.type) }}
          </span>
          <span class="saving" aria-live="polite">{{ savingText }}</span>
          <!-- Abhaken, Verschieben und Verknüpfen schreiben dorthin (worktree-management/23, Q10); der Hinweis
               darauf kommt aus den Erweiterungen (`ticketHints`, erweiterungen/08). -->
          <component
            :is="hint"
            v-for="(hint, index) in slots.ticketHints"
            :key="`plugin-hint-${index}`"
            :ticket="reference"
          />
        </p>
        <h2 ref="heading" tabindex="-1"><span class="number">#{{ ticket.number }}</span> {{ ticket.title }}</h2>
      </div>
      <div class="head-actions">
        <button
          type="button"
          class="icon-button"
          :aria-label="t.workflow.ticket.close"
          :title="t.workflow.ticket.close"
          @click="navigation.closeTicket()"
        >
          <AppIcon name="close" />
        </button>
      </div>
    </header>

    <p v-if="readOnlyReason" class="read-only">
      <AppIcon name="lock" />
      <span
        ><strong>{{ t.workflow.ticketDetails.readOnly }}</strong>
        {{ t.workflow.ticketDetails.readOnlyReason[readOnlyReason] }}</span
      >
    </p>

    <TicketTools v-model="showBook" :ticket="ticket" />
    <TicketNotices :ticket="ticket" :busy="busy" />

    <div ref="panel" class="panel-body">
      <RunbookPanel v-if="showBook && isClosed(ticket)" :model="book" />
      <!-- Was als Nächstes zu entscheiden ist: Spalte, Status, Blocker, Sessions. -->
      <TicketFields :ticket="ticket" :read-only="closed" :busy="busy" />

      <BugLinks :ticket="ticket" />
      <TicketBrief :ticket="ticket" />

      <TicketCriteria v-model:draft="newCriterion" :ticket="ticket" :read-only="closed" :busy="busy" />

      <TicketReferences v-model:choosing="choosing" :ticket="ticket" :read-only="closed" :busy="busy" />

      <TicketComments :ticket="ticket" />
    </div>

    <TicketFooter
      :ticket="ticket"
      :busy="busy"
      :archived="archived"
      :closed="closed"
      :reopenable="reopenable"
      @ask="ask"
    />
    <TicketConfirmDialog
      v-if="confirming === 'resolve'"
      :title="t.workflow.ticket.resolveDialog.title(`#${ticket.number}`)"
      :text="t.workflow.ticket.resolveDialog.text"
      :confirm="t.workflow.ticket.resolveDialog.confirm"
      icon="check"
      @close="closeQuestion"
      @confirm="confirmed"
    />
    <TicketConfirmDialog
      v-else-if="confirming === 'archive'"
      :title="t.workflow.ticket.archiveDialog.title(`#${ticket.number}`)"
      :text="t.workflow.ticket.archiveDialog.text(`#${ticket.number}`)"
      :confirm="t.workflow.ticket.archiveDialog.confirm"
      icon="archive"
      @close="closeQuestion"
      @confirm="confirmed"
    />
  </aside>
  <aside v-else-if="board.ticketPath" class="ticket-details" :aria-label="t.workflow.ticket.label">
    <header class="head gone">
      <p class="muted">{{ t.workflow.ticket.gone }}</p>
      <button
        type="button"
        class="icon-button close"
        :aria-label="t.workflow.ticket.close"
        :title="t.workflow.ticket.close"
        @click="navigation.closeTicket()"
      >
        <AppIcon name="close" />
      </button>
    </header>
  </aside>
</template>

<style scoped>
/* Ruhig und dicht: eine Fläche, klare Abschnitte, Aktionen unten fest. */
.ticket-details {
  container: details / inline-size;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  background: var(--surface);
  border-left: 1px solid var(--line);
}

/* Kopf: Feature und Typ klein darüber, Nummer und Titel als Überschrift. */
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px 12px;
}

.head.gone {
  align-items: center;
}

.head.gone .close {
  margin: -4px -4px 0 0;
}

.heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

.feature-name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.kind {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  color: var(--muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
  white-space: nowrap;
}

.kind .ui-icon {
  width: 12px;
  height: 12px;
}

.kind.bug {
  color: var(--red);
  background: var(--red-bg);
  border-color: var(--red-line);
}

.saving:empty {
  display: none;
}

h2 {
  margin: 0;
  font-size: var(--text-l);
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.number {
  margin-right: 2px;
  color: var(--muted);
  font-family: var(--mono);
  font-weight: 400;
  font-size: 0.875em;
}

/* Datei öffnen und ausblenden, oben rechts; bündig mit der Kante des Inhalts. */
.head-actions {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  margin: -4px -4px 0 0;
}

/* Die Überschrift bekommt den Fokus nur, damit Vorleser dort weiterlesen; sie ist kein Bedienelement. */
h2:focus {
  outline: none;
}

/* Nur lesen: ein ruhiger Hinweis, kein Fehler. */
.read-only {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 20px 12px;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.read-only .ui-icon {
  margin-top: 1px;
}

.read-only strong {
  color: var(--text);
  font-weight: 600;
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px;
  overflow: auto;
  scrollbar-gutter: stable;
}
</style>
