<script setup lang="ts">
/**
 * ⋯ in der Kopfzeile eines Feldes (app-rahmen/38, Plan „Kopfzeile eines
 * Feldes“): öffnet die Aktionen des Feldes als Menü in der Oberfläche
 * (`ContextMenu.vue`). Jedes Feld hat das Raster-Popup, Rechts teilen, Unten
 * teilen und, wenn mehr als eins offen ist, Feld schließen; was nur eine Session
 * kann (Umbenennen, Beenden), kommt über `before` davor. Schließt das Menü mit
 * Esc oder Tab, kommt der Fokus zurück an ⋯.
 */
import { computed, ref, useTemplateRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { appShortcut as shortcut } from '../app/shortcut'
import { useMessages } from '../i18n'
import { useDragStore } from '../stores/drag'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import AppIcon from './AppIcon.vue'
import ContextMenu, { type MenuItem } from './ContextMenu.vue'

const props = withDefaults(
  defineProps<{
    /** Das Feld; ohne (die Kopfzeile außerhalb der Anordnung) nur `before`. */
    pane?: PaneId | undefined
    before?: MenuItem[]
    /** Mit „Eine Session daneben öffnen“; nicht im leeren Feld. */
    popup?: boolean
  }>(),
  { pane: undefined, before: () => [], popup: true }
)
const view = useViewStore()
const drag = useDragStore()
const terminals = useTerminalsStore()
const t = useMessages()
const button = useTemplateRef('button')
const at = ref<{ x: number; y: number }>()

const items = computed<MenuItem[]>(() => {
  const { pane, before, popup } = props
  if (pane === undefined) return before
  const words = t.value.environment
  const split = (edge: 'right' | 'bottom'): void => view.dispatch({ type: 'split', pane, edge })
  const all: MenuItem[] = [
    ...before,
    ...(popup ? [{ label: words.split.openBeside, run: () => drag.openPicker(pane), separated: true }] : []),
    { label: words.pane.splitRight, run: () => split('right'), key: shortcut.command('splitRight'), separated: !popup },
    { label: words.pane.splitDown, run: () => split('bottom'), key: shortcut.command('splitDown') },
    ...(view.isSplit ? [{ label: words.pane.close, run: () => void terminals.closePane(pane), separated: true }] : [])
  ]
  // Kein Strich vor dem ersten Eintrag.
  return all.map((item, index) => (index === 0 ? { ...item, separated: false } : item))
})

function open(): void {
  const box = button.value?.getBoundingClientRect()
  at.value = box ? { x: box.right - 200, y: box.bottom + 4 } : { x: 0, y: 0 }
}

function close(restoreFocus: boolean): void {
  at.value = undefined
  if (restoreFocus) button.value?.focus({ preventScroll: true })
}
</script>

<template>
  <button
    ref="button"
    type="button"
    class="button quiet pane-more"
    :title="t.environment.pane.more"
    :aria-label="t.environment.pane.more"
    aria-haspopup="menu"
    :aria-expanded="!!at"
    @click="open"
  >
    <AppIcon name="more" />
  </button>
  <Teleport v-if="at" to="body">
    <ContextMenu :items="items" :x="at.x" :y="at.y" :label="t.environment.pane.menu" @close="close" />
  </Teleport>
</template>

<style scoped>
.pane-more {
  flex-shrink: 0;
  width: 30px;
  min-height: 30px;
  padding: 0;
  border-color: transparent;
  background: transparent;
}
</style>
