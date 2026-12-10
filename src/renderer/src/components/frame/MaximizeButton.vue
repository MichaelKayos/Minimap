<script setup lang="ts">
/**
 * Vergrößern in der Kopfzeile eines Feldes (app-rahmen/42): Das Feld füllt den
 * ganzen Hauptbereich, derselbe Knopf stellt die Anordnung wieder her. Er steht
 * nur da, wenn es mehr als ein Feld gibt. Sein Name nennt, was ein Klick tut;
 * den Zustand zeigt außerdem die Kopfzeile des vergrößerten Feldes selbst.
 */
import { computed } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { useViewStore } from '../../stores/view'

const props = defineProps<{ pane: PaneId | undefined }>()
const view = useViewStore()
const t = useMessages()

const restoring = computed(() => view.maximized !== undefined && view.maximized === props.pane)
const label = computed(() => (restoring.value ? t.value.environment.pane.restore : t.value.environment.pane.maximize))
</script>

<template>
  <button
    v-if="view.isSplit && pane !== undefined"
    type="button"
    class="button quiet maximize-pane"
    :title="shortcut.titled(label, 'maximize')"
    :aria-label="label"
    @click="view.toggleMaximized(pane)"
  >
    <svg v-if="restoring" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 2v4H2m8-4v4h4M6 14v-4H2m8 4v-4h4" />
    </svg>
    <svg v-else viewBox="0 0 16 16" aria-hidden="true">
      <path d="M10 2h4v4m0-4-5 5M6 14H2v-4m0 4 5-5" />
    </svg>
  </button>
</template>

<style scoped>
.maximize-pane {
  flex-shrink: 0;
  width: 30px;
  min-height: 30px;
  padding: 0;
  border-color: transparent;
  background: transparent;
}

svg {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
