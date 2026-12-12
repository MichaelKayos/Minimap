<script setup lang="ts">
/**
 * Rechts in der Kopfzeile eines Feldes ohne Session (leeres Feld, Shell):
 * mit `beside` „Daneben“ (das Raster-Popup neben diesem Feld, wie bei einer
 * Session), Vergrößern, ⋯ und ✕ „Feld schließen“. Das ✕ steht in einer
 * geteilten Anordnung und in einem Shell-Feld auch ohne Teilung.
 */
import { useTemplateRef } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import MaximizeButton from './MaximizeButton.vue'
import PaneMenu from './PaneMenu.vue'
import PaneCloseButton from './PaneCloseButton.vue'
import SplitSessionButton from '../sessions/SplitSessionButton.vue'

defineProps<{
  pane: PaneId
  beside?: boolean
}>()
const mainView = useViewStore()
const terminals = useTerminalsStore()
const menu = useTemplateRef('menu')
defineExpose({ openMenuAt: (event: MouseEvent) => menu.value?.openAt(event) })
</script>

<template>
  <div class="actions">
    <SplitSessionButton v-if="beside" :pane="pane" />
    <MaximizeButton :pane="pane" />
    <PaneMenu ref="menu" :pane="pane" :popup="beside" />
    <PaneCloseButton
      :pane="pane"
      :show-close="mainView.isSplit || mainView.contentOf(pane)?.kind === 'shell'"
      @close="terminals.closePane(pane)"
    />
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
}

:is(.close-pane, .unlock-pane) {
  display: inline-flex;
  align-items: center;
  min-height: 29px;
  padding: 3px 7px;
}
</style>
