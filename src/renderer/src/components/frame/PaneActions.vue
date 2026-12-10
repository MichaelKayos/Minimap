<script setup lang="ts">
/**
 * Rechts in der Kopfzeile eines Feldes ohne Session (leeres Feld, Shell):
 * mit `beside` „Daneben“ (das Raster-Popup neben diesem Feld, wie bei einer
 * Session), Vergrößern, ⋯ und, wenn mehr als ein Feld offen ist, ✕ „Feld
 * schließen“ (app-rahmen/38, terminal/42 Entscheidung 21). Mit `close` schließt
 * ✕ statt des Feldes seinen Inhalt und steht auch ohne Teilung, etwa bei einer Shell (terminal/43).
 */
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import MaximizeButton from './MaximizeButton.vue'
import PaneMenu from './PaneMenu.vue'
import SplitSessionButton from '../sessions/SplitSessionButton.vue'

defineProps<{
  pane: PaneId
  beside?: boolean
  /** ✕ schließt den Inhalt statt des Feldes. */
  close?: { label: string; run: () => void } | undefined
}>()
const mainView = useViewStore()
const terminals = useTerminalsStore()
const t = useMessages()
</script>

<template>
  <div class="actions">
    <SplitSessionButton v-if="beside" :pane="pane" />
    <MaximizeButton :pane="pane" />
    <PaneMenu :pane="pane" :popup="beside" />
    <button
      v-if="close"
      type="button"
      class="button close-pane"
      :title="close.label"
      :aria-label="close.label"
      @click="close.run()"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
    </button>
    <button
      v-else-if="mainView.isSplit"
      type="button"
      class="button close-pane"
      :title="t.environment.pane.close"
      :aria-label="t.environment.pane.close"
      @click="terminals.closePane(pane)"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
    </button>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
}

.actions svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
}

.actions :deep(.split-session),
.close-pane {
  display: inline-flex;
  align-items: center;
  min-height: 29px;
  padding: 3px 7px;
}
</style>
