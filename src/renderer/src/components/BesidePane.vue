<script setup lang="ts">
/**
 * Das Feld neben dem älteren im geteilten Hauptbereich (EnvironmentView.vue): eine
 * Datei, eine Session mit Terminal oder eine Session als Leseansicht. Es ist
 * immer höchstens eins davon, darum genau eine Wurzel; sie trägt auch den Scope
 * von EnvironmentView, dessen Regeln für Lage und Anteil hier gelten.
 */
import { computed, useTemplateRef, type ClassValue } from 'vue'
import type { Session } from '../../../shared/session'
import type { Build } from '../start-steps'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import FilePreview from './FilePreview.vue'
import ReadingView from './ReadingView.vue'
import PaneTerminal from './PaneTerminal.vue'

defineProps<{
  sessions: Session[]
  placement: ClassValue
  placementStyle: Record<string, string>
  /** Die Schritte des Aufbaus, solange er läuft oder scheiterte. */
  build: Build | undefined
  /** Name der Übergänge für die Schritte (`steps` oder `steps-switch`). */
  fade: string
}>()
const emit = defineEmits<{ back: [] }>()

const terminals = useTerminalsStore()

const mainView = useViewStore()
const terminal = useTemplateRef('terminal')

/** Das Feld daneben. */
const pane = computed(() => mainView.beside?.id)
/** Die Session im Feld, wenn sie ein Terminal zeigt. */
const terminalId = computed(() => mainView.besideTerminalId)
/** Die Session im Feld, wenn sie als Leseansicht offen ist. */
const readingId = computed(() => (mainView.besideSession?.reading ? mainView.besideSession.id : undefined))

function retry(): void {
  terminals.retryAttach(terminalId.value!)
}

/** Tasten während des Aufbaus gehen an das Terminal, sobald es steht. */
function typeAhead(event: KeyboardEvent): void {
  terminals.typeAhead(event, terminalId.value)
}

/** Die Stelle für das Terminal, an die EnvironmentView es hängt. */
defineExpose({ stage: computed(() => terminal.value?.stage ?? undefined) })
</script>

<template>
  <FilePreview
    v-if="mainView.besidePath && pane"
    :key="`beside:${pane}:${mainView.besidePath}`"
    :path="mainView.besidePath"
    :pane="pane"
    :class="placement"
    :style="placementStyle"
    split
    :active="!mainView.baseHasKeys"
    shared-toolbar
    @pointerdown.capture="mainView.activate(pane)"
    @focusin="mainView.activate(pane)"
    @back="emit('back')"
    @close="terminals.closePane(pane)"
  />
  <PaneTerminal
    v-else-if="terminalId"
    ref="terminal"
    :placement="['second-half', placement]"
    :placement-style="placementStyle"
    headed
    :session-id="terminalId"
    :sessions="sessions"
    :pane="pane"
    :build="build"
    :fade="fade"
    @pointerdown.capture="mainView.activate(pane)"
    @focusin="mainView.activate(pane)"
    @retry="retry"
    @key="typeAhead"
  />
  <ReadingView
    v-else-if="readingId"
    :key="`beside:${pane}:${readingId}`"
    :session-id="readingId"
    :sessions="sessions"
    :pane="pane"
    split
    :active="!mainView.baseHasKeys"
    :class="placement"
    :style="placementStyle"
    @pointerdown.capture="mainView.activate(pane)"
    @focusin="mainView.activate(pane)"
    @back="emit('back')"
    @close="terminals.closePane(pane)"
  />
</template>
