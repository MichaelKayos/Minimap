<script setup lang="ts">
/**
 * Die zweite Hälfte des geteilten Hauptbereichs (EnvironmentView.vue): eine
 * Datei, eine Session mit Terminal oder eine Session als Leseansicht. Es ist
 * immer höchstens eins davon, darum genau eine Wurzel; sie trägt auch den Scope
 * von EnvironmentView, dessen Regeln für Lage und Anteil hier gelten.
 */
import { computed, useTemplateRef, type ClassValue } from 'vue'
import type { Session } from '../../../shared/session'
import type { Build } from '../start-steps'
import { useTerminalsStore } from '../stores/terminals'
import FilePreview from './FilePreview.vue'
import ReadingView from './ReadingView.vue'
import TerminalHalf from './TerminalHalf.vue'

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
const terminal = useTemplateRef('terminal')

/** Die Session in der zweiten Hälfte, wenn sie ein Terminal zeigt. */
const terminalId = computed(() => terminals.secondTerminalId)
/** Die Session in der zweiten Hälfte, wenn sie als Leseansicht offen ist. */
const readingId = computed(() => (terminals.secondSession?.reading ? terminals.secondSession.id : undefined))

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
    v-if="terminals.secondPath"
    :key="`second:${terminals.secondPath}`"
    :path="terminals.secondPath"
    half="secondary"
    :class="placement"
    :style="placementStyle"
    split
    :active="!terminals.primaryHasKeys"
    shared-toolbar
    @pointerdown.capture="terminals.activateHalf('secondary')"
    @focusin="terminals.activateHalf('secondary')"
    @back="emit('back')"
    @close="terminals.closeHalf('secondary')"
  />
  <TerminalHalf
    v-else-if="terminalId"
    ref="terminal"
    :placement="['second-half', placement]"
    :placement-style="placementStyle"
    headed
    :session-id="terminalId"
    :sessions="sessions"
    half="secondary"
    :build="build"
    :fade="fade"
    @pointerdown.capture="terminals.activateHalf('secondary')"
    @focusin="terminals.activateHalf('secondary')"
    @retry="retry"
    @key="typeAhead"
  />
  <ReadingView
    v-else-if="readingId"
    :key="`second:${readingId}`"
    :session-id="readingId"
    :sessions="sessions"
    secondary
    split
    :active="!terminals.primaryHasKeys"
    :class="placement"
    :style="placementStyle"
    @pointerdown.capture="terminals.activateHalf('secondary')"
    @focusin="terminals.activateHalf('secondary')"
    @back="emit('back')"
    @close="terminals.closeHalf('secondary')"
  />
</template>
