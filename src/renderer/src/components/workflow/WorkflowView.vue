<script setup lang="ts">
/**
 * Features und Board statt des Session-Rasters, neben dem Explorer
 * (.scratch/workflow-board/issues/03-feature-uebersicht-und-board.md). Die
 * Ticket-Details stehen neben dem Board; bei schmaler Ansicht darüber.
 */
import { nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import EditFeatureDialog from './EditFeatureDialog.vue'
import EpicDialogs from './EpicDialogs.vue'
import FeatureList from './FeatureList.vue'
import NewFeatureDialog from './NewFeatureDialog.vue'
import NewTicketDialog from './NewTicketDialog.vue'
import StartQuestionDialog from './StartQuestionDialog.vue'
import SunsetFeatureDialog from './SunsetFeatureDialog.vue'
import TicketDetails from './TicketDetails.vue'
import WorkflowBoard from './WorkflowBoard.vue'
import WorkflowConfigDialog from './WorkflowConfigDialog.vue'


defineProps<{ environmentPath?: string | undefined }>()

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const root = useTemplateRef('root')

// Ein Wechsel der Ansicht setzt den Fokus auf ihre Überschrift. In der Übersicht wählt
// „Feature bearbeiten“ ein Feature, ohne dass sich die Ansicht ändert: kein Sprung.
// Das Öffnen und Verlassen eines Epics ist ein Wechsel (ein Epic ist eine eigene Seite).
watch(() => [workflow.view, workflow.view === 'board' ? workflow.featureId : undefined, workflow.view === 'features' ? workflow.backEpic?.id : undefined], async () => {
  await nextTick()
  const heading = document.querySelector<HTMLElement>(workflow.view === 'board' ? '#board-title' : '#features-title')
  heading?.focus({ preventScroll: true })
}, { immediate: true })

/**
 * Alt+← geht eine Ebene hoch (Entscheidung 18): vom Board ins Epic, aus dem es kam, sonst ins
 * Feature Backlog; vom Epic ins Feature Backlog. Nicht in Feldern und nicht, wo schon jemand
 * die Taste behandelt hat (Alt+← auf dem Titel einer Karte schiebt sie in die vorige Spalte).
 */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return
  // Die Ansicht bleibt unter einem Vollbild eingehängt, nur verborgen: Dann gehört die Taste dem Vollbild.
  const hidden = !root.value || root.value.style.display === 'none'
  if (hidden || document.querySelector('dialog:modal') || terminals.dialogOpen || terminals.searchOpen || terminals.pickerOpen) return
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return
  if (workflow.view !== 'board' && !workflow.backEpic) return
  event.preventDefault()
  workflow.showParent()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div ref="root" class="workflow" :class="{ 'with-details': workflow.view === 'board' && !!workflow.ticketPath }">
    <FeatureList v-if="workflow.view === 'features'" :environment-path="environmentPath" />
    <template v-else-if="workflow.view === 'board'">
      <WorkflowBoard />
      <TicketDetails />
    </template>
    <WorkflowConfigDialog v-if="workflow.configOpen" @close="workflow.configOpen = false" />
    <NewFeatureDialog v-if="workflow.newFeatureOpen" @close="workflow.newFeatureOpen = false" />
    <NewTicketDialog v-if="workflow.newTicketOpen" @close="workflow.newTicketOpen = false" />
    <NewTicketDialog v-if="workflow.newBugOpen" bug @close="workflow.newBugOpen = false" />
    <SunsetFeatureDialog v-if="workflow.sunsetOpen" @close="workflow.sunsetOpen = false" />
    <EditFeatureDialog v-if="workflow.editFeatureOpen" @close="workflow.editFeatureOpen = false" />
    <EpicDialogs />
    <StartQuestionDialog v-if="workflow.startQuestion" :key="workflow.startQuestion.path" :question="workflow.startQuestion" />
  </div>
</template>

<style>
/* Gemeinsam für Übersicht, Board und Details. Nicht `scoped`: Die Teile sind eigene Komponenten. */
.workflow {
  container: workflow / inline-size;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 0;
}

.workflow.with-details {
  /* Breit genug für Auftrag und eine Zeile Aktionen; mit dem Arbeitsbereich bis 640 px. */
  grid-template-columns: minmax(0, 1fr) minmax(380px, clamp(440px, 40cqw, 640px));
}

@container workflow (max-width: 820px) {
  .workflow.with-details {
    grid-template-columns: minmax(0, 1fr);
  }

  .workflow.with-details > .ticket-details {
    position: absolute;
    inset: 0;
    z-index: 2;
    border-left: 0;
  }
}

.workflow-page {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.workflow-page > header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: var(--page-top) var(--page-inline) 12px;
  /* Derselbe Platz für die Scrollleiste wie darunter: Die Knöpfe enden bündig mit der Liste. */
  overflow: hidden;
  scrollbar-gutter: stable;
}

.workflow-page .title-row {
  display: flex;
  flex-wrap: wrap;
  /* Die Knöpfe stehen auf der Höhe der Überschrift, wie bei „Sessions“ (OverviewTop.vue). */
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 16px;
  width: 100%;
}

.workflow-page h1 {
  margin: 0;
  font-size: var(--text-display);
  line-height: 1.2;
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;
}

.workflow-page .actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.workflow-page > .body {
  /* Bezug für absolut gesetzte Kinder (.visually-hidden): Sonst rollen sie nicht mit und verlängern die ganze Seite. */
  position: relative;
  flex: 1;
  min-height: 0;
  padding: 4px var(--page-inline) 18px;
  overflow: auto;
  scrollbar-gutter: stable;
}

.workflow .notice {
  margin: 0 0 10px;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.workflow .list-heading {
  margin: 6px 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.workflow .icon-button,
.workflow-dialog .icon-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.workflow .icon-button:hover:not(:disabled),
.workflow-dialog .icon-button:hover:not(:disabled) {
  color: var(--text);
  background: var(--hover);
}

.workflow .icon-button:disabled,
.workflow-dialog .icon-button:disabled {
  opacity: 0.4;
  cursor: default;
}

/* Eingabefelder wie im Dialog „Neue Session“, statt der Browser-Vorgabe. */
.workflow :is(input:not([type='checkbox'], [type='radio']), select, textarea),
.workflow-dialog :is(input:not([type='checkbox'], [type='radio']), select, textarea) {
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 8px;
  font: inherit;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.workflow :is(input, select, textarea)::placeholder,
.workflow-dialog :is(input, select, textarea)::placeholder {
  color: var(--muted);
}

.workflow :is(input, select, textarea):disabled,
.workflow-dialog :is(input, select, textarea):disabled {
  opacity: 0.6;
}

.workflow :is(input, select, textarea)[aria-invalid='true'],
.workflow-dialog :is(input, select, textarea)[aria-invalid='true'] {
  border-color: var(--red);
}

.workflow textarea,
.workflow-dialog textarea {
  resize: vertical;
}

.workflow :is(input[type='checkbox'], input[type='radio']),
.workflow-dialog :is(input[type='checkbox'], input[type='radio']) {
  accent-color: var(--accent);
}

.workflow .text-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 0;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.workflow .text-button:hover:not(:disabled) {
  color: var(--accent);
}

/*
 * Einträge der kleinen Menüs an einem Knopf: „Neues Ticket ▾“ im Board und das
 * Statuswort in den Details. Aufbau und Abstände setzt jedes Menü selbst.
 */
.workflow .menu-item {
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.workflow .menu-item:hover,
.workflow .menu-item:focus-visible {
  background: var(--hover);
}

.workflow .menu-item:focus-visible {
  outline-offset: -2px;
}
</style>
