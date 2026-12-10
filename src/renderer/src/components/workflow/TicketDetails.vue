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
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { shortcutsFor } from '../../shell/shortcuts'
import { useOverlaysStore } from '../../stores/overlays'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../frame/AppIcon.vue'
import { useTicketNextStep } from '../../composables/use-ticket-next-step'
import { detailsKey, ticketAccess } from '../../workflow/ticket-view'
import TicketBrief from './TicketBrief.vue'
import TicketComments from './TicketComments.vue'
import TicketConfirmDialog from './TicketConfirmDialog.vue'
import TicketCriteria from './TicketCriteria.vue'
import TicketFields from './TicketFields.vue'
import TicketFooter from './TicketFooter.vue'
import TicketNotices from './TicketNotices.vue'
import TicketReferences from './TicketReferences.vue'

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()
const shortcut = shortcutsFor(api.host)
const panel = useTemplateRef('panel')
const heading = useTemplateRef('heading')

const ticket = computed(() => workflow.ticket)
const sunset = computed(() => !!ticket.value && workflow.isSunset(ticket.value.feature))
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
const busy = computed(() => !!ticket.value && workflow.isBusy(ticket.value.path))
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
  const done = kind === 'resolve' ? workflow.resolveTicket(current.path) : workflow.archiveTicket(current.path)
  // Der Knopf, der fragte, verschwindet danach: Der Fokus geht auf die Überschrift, nicht verloren.
  void done.then(async (written) => {
    if (!written) return
    await nextTick()
    if (!opener?.isConnected) heading.value?.focus()
  })
}

// Ein anderes Ticket: oben anfangen, Fokus auf die Überschrift (workflow-board/25: Sie steht im Kopf, nicht im Inhalt).
watch(
  () => workflow.ticketPath,
  async (path) => {
    if (!path) return
    confirming.value = undefined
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
    workflow.closeTicket()
    void nextTick(() => document.querySelector<HTMLElement>('.card-title[aria-current], #board-title')?.focus())
  } else primary()
}
</script>

<template>
  <aside v-if="ticket" class="ticket-details" :aria-label="t.workflow.ticket.label" @keydown="keydown">
    <header class="head">
      <div class="heading">
        <p class="meta">
          <span class="feature-name">{{ workflow.feature?.title }}</span>
          <span class="kind" :class="{ bug: isBug }">
            <AppIcon v-if="isBug" name="bug" /> {{ workflow.typeName(ticket.type) }}
          </span>
          <span class="saving" aria-live="polite">{{ savingText }}</span>
        </p>
        <h2 ref="heading" tabindex="-1"><span class="number">#{{ ticket.number }}</span> {{ ticket.title }}</h2>
      </div>
      <div class="head-actions">
        <button
          type="button"
          class="icon-button"
          :aria-label="t.workflow.ticket.close"
          :title="t.workflow.ticket.close"
          @click="workflow.closeTicket()"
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

    <div class="tools">
      <button
        type="button"
        class="button quiet open-file"
        :title="t.workflow.ticket.openFile(ticket.path)"
        @click="terminals.showFile(ticket.path)"
      >
        <AppIcon name="file" /> {{ t.workflow.ticket.openAsFile }}
      </button>
    </div>

    <TicketNotices :ticket="ticket" :busy="busy" />

    <div ref="panel" class="panel-body">
      <!-- Was als Nächstes zu entscheiden ist: Spalte, Status, Blocker, Sessions. -->
      <TicketFields :ticket="ticket" :read-only="closed" :busy="busy" />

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
  <aside v-else-if="workflow.ticketPath" class="ticket-details" :aria-label="t.workflow.ticket.label">
    <header class="head gone">
      <p class="muted">{{ t.workflow.ticket.gone }}</p>
      <button
        type="button"
        class="icon-button close"
        :aria-label="t.workflow.ticket.close"
        :title="t.workflow.ticket.close"
        @click="workflow.closeTicket()"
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

/* Unter dem Kopf: die Ticketdatei selbst, in der Vorschau. */
.tools {
  padding: 0 20px 12px;
  border-bottom: 1px solid var(--line);
}

/* Ein leiser Knopf: das Symbol bündig mit dem Titel darüber. */
.tools .open-file {
  margin-left: -12px;
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 16px 20px;
  overflow: auto;
  scrollbar-gutter: stable;
}

.muted {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>

<style>
/* Gemeinsam für die Teile der Ticket-Details (Auftrag, Dateien). Nicht `scoped`: eigene Komponenten. */
.ticket-details .section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px 0;
  border-top: 1px solid var(--line);
}

.ticket-details .section:last-child {
  padding-bottom: 0;
}

.ticket-details .section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.ticket-details h3 {
  margin: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.ticket-details .count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ticket-details .mono {
  min-width: 0;
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Zeilen: Kriterien und Dateien. Hover hebt die ganze Zeile. */
.ticket-details .rows {
  display: flex;
  flex-direction: column;
  margin: 0 -6px;
  padding: 0;
  list-style: none;
}

.ticket-details .rows li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  min-height: 32px;
  padding: 0 6px;
  border-radius: var(--radius-s);
}

.ticket-details .rows li:hover,
.ticket-details .rows li:focus-within {
  background: var(--hover);
}

.ticket-details .rows li > .row-action {
  color: var(--hidden);
}

.ticket-details .rows li:hover > .row-action,
.ticket-details .rows li:focus-within > .row-action {
  color: var(--muted);
}

.ticket-details .rows li > .row-action:hover:not(:disabled) {
  color: var(--text);
  background: var(--line);
}

.ticket-details .rows .reference {
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 6px 0;
  line-height: 20px;
}

.ticket-details .rows .reference .ui-icon {
  margin-top: 2px;
  color: var(--muted);
}

.ticket-details .manual {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.ticket-details .manual input {
  flex: 1;
  min-width: 0;
}
</style>
