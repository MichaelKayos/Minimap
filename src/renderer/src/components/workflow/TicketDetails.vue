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
import { isArchived, isClosed } from '../../../../shared/workflow/board'
import { api } from '../../app/api'
import { useMessages } from '../../i18n'
import { shortcutsFor } from '../../shortcuts'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import { useTicketNextStep } from './ticket-next-step'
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
const archived = computed(() => !!ticket.value && isArchived(ticket.value))
const sunset = computed(() => !!ticket.value && workflow.isSunset(ticket.value.feature))
/**
 * Geschlossen, archiviert oder im eingestellten Feature: nur lesen.
 * Archivieren und Wiederherstellen gehen trotzdem, Wieder öffnen bei geschlossenen.
 */
const closed = computed(() => !!ticket.value && (isClosed(ticket.value) || archived.value || sunset.value))
/** Geschlossen, aber nicht archiviert und das Feature läuft noch: „Wieder öffnen“. */
const reopenable = computed(() => !!ticket.value && isClosed(ticket.value) && !archived.value && !sunset.value)
/** Nur zur Anzeige: warum das Ticket nur zu lesen ist. */
const readOnlyReason = computed<'archived' | 'sunset' | 'closed' | undefined>(() => {
  if (archived.value) return 'archived'
  if (sunset.value) return 'sunset'
  return closed.value ? 'closed' : undefined
})
const busy = computed(() => !!ticket.value && workflow.isBusy(ticket.value.path))
const isBug = computed(() => ticket.value?.type === 'bug')

/* Der nächste Schritt (für Strg/Cmd+Enter); die Knöpfe dazu zeigt `TicketFooter`. */
const { next, openFirst, primary } = useTicketNextStep(ticket, { closed, reopenable, busy })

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
watch(() => workflow.ticketPath, async (path) => {
  if (!path) return
  confirming.value = undefined
  await nextTick()
  panel.value?.scrollTo({ top: 0 })
  heading.value?.focus({ preventScroll: true })
}, { immediate: true })

/* Tastatur: Esc blendet aus, Strg/Cmd+Enter startet, Strg/Cmd+1 und 2 wechseln die Ansicht. */
const choosing = ref(false)
function keydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || choosing.value || document.querySelector('dialog:modal')) return
  if (event.key === 'Escape') {
    event.preventDefault()
    workflow.closeTicket()
    void nextTick(() => document.querySelector<HTMLElement>('.card-title[aria-current], #board-title')?.focus())
    return
  }
  if (!event[shortcut.modifier] || event.shiftKey || event.altKey) return
  if (event.key === 'Enter' && (openFirst.value || next.value?.canStart)) {
    event.preventDefault()
    primary()
  } else if (event.key === '1' || event.key === '2') {
    event.preventDefault()
    workflow.tab = event.key === '1' ? 'overview' : 'markdown'
  }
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
      <button type="button" class="icon-button close" :aria-label="t.workflow.ticket.close" :title="t.workflow.ticket.close" @click="workflow.closeTicket()">
        <AppIcon name="close" />
      </button>
    </header>

    <p v-if="readOnlyReason" class="read-only">
      <AppIcon name="lock" />
      <span><strong>{{ t.workflow.ticketDetails.readOnly }}</strong> {{ t.workflow.ticketDetails.readOnlyReason[readOnlyReason] }}</span>
    </p>

    <nav class="tabs" :aria-label="t.workflow.ticket.view">
      <div class="segmented">
        <button type="button" :aria-pressed="workflow.tab === 'overview'" :title="`${t.workflow.ticket.overview} (${shortcut.label('1')})`" @click="workflow.tab = 'overview'">
          {{ t.workflow.ticket.overview }}
        </button>
        <button type="button" :aria-pressed="workflow.tab === 'markdown'" :title="`${t.workflow.ticket.markdown} (${shortcut.label('2')})`" @click="workflow.tab = 'markdown'">
          {{ t.workflow.ticket.markdown }}
        </button>
      </div>
    </nav>

    <TicketNotices :ticket="ticket" :busy="busy" />

    <div ref="panel" class="panel-body">
      <template v-if="workflow.tab === 'overview'">
        <!-- Was als Nächstes zu entscheiden ist: Spalte, Status, Blocker, Sessions. -->
        <TicketFields :ticket="ticket" :read-only="closed" :busy="busy" />

        <TicketBrief :ticket="ticket" />

        <TicketCriteria v-model:draft="newCriterion" :ticket="ticket" :read-only="closed" :busy="busy" />

        <TicketReferences v-model:choosing="choosing" :ticket="ticket" :read-only="closed" :busy="busy" />

        <TicketComments :ticket="ticket" />
      </template>
      <div v-else class="markdown">
        <button type="button" class="text-button path" :title="t.workflow.ticket.openReference(ticket.path)" @click="terminals.showFile(ticket.path)">
          <AppIcon name="file" /> <span class="mono">{{ ticket.path }}</span>
        </button>
        <pre>{{ ticket.markdown }}</pre>
      </div>
    </div>

    <TicketFooter :ticket="ticket" :busy="busy" :archived="archived" :closed="closed" :reopenable="reopenable" @ask="ask" />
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
      <button type="button" class="icon-button close" :aria-label="t.workflow.ticket.close" :title="t.workflow.ticket.close" @click="workflow.closeTicket()">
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
  padding: 16px 16px 12px;
}

.head.gone {
  align-items: center;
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

.close {
  margin: -4px -4px 0 0;
}

/* Nur lesen: ein ruhiger Hinweis, kein Fehler. */
.read-only {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 16px 12px;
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

/* Übersicht und Markdown als Segmente, wie Board und Liste im Kopf des Boards. */
.tabs {
  padding: 0 16px 12px;
  border-bottom: 1px solid var(--line);
}

.segmented {
  display: inline-flex;
  max-width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.segmented button {
  min-height: 28px;
  padding: 4px 12px;
  font: inherit;
  font-size: var(--text-m);
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
  outline-offset: -2px;
}

.segmented button + button {
  border-left: 1px solid var(--line);
}

.segmented button:hover {
  color: var(--text);
  background: var(--hover);
}

.segmented button[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 16px;
  overflow: auto;
  scrollbar-gutter: stable;
}

.muted {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Markdown: der Pfad öffnet die Datei in der Vorschau. */
.markdown .path {
  align-items: flex-start;
  margin: 0 0 8px;
  color: var(--muted);
}

.markdown .path:hover {
  color: var(--text);
}

.markdown .path .ui-icon {
  margin-top: 1px;
}

.markdown pre {
  margin: 0;
  padding: 12px 16px;
  font-family: var(--mono);
  font-size: var(--text-s);
  line-height: 1.6;
  color: var(--text);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 2;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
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
