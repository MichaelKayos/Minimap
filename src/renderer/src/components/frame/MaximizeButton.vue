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
import { useViewPanesStore } from '../../stores/view-panes'

const props = defineProps<{ pane: PaneId | undefined }>()
const view = useViewStore()
const viewPanes = useViewPanesStore()
const t = useMessages()

const restoring = computed(() => viewPanes.maximized !== undefined && viewPanes.maximized === props.pane)
const label = computed(() => (restoring.value ? t.value.environment.pane.restore : t.value.environment.pane.maximize))
</script>

<template>
  <button
    v-if="view.isSplit && pane !== undefined"
    type="button"
    class="button quiet square maximize-pane"
    :title="shortcut.titled(label, 'go-maximize')"
    :aria-label="label"
    @click="viewPanes.toggleMaximized(pane)"
  >
    <svg v-if="restoring" class="line-icon small" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 2v4H2m8-4v4h4M6 14v-4H2m8 4v-4h4" />
    </svg>
    <svg v-else class="line-icon small" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M10 2h4v4m0-4-5 5M6 14H2v-4m0 4 5-5" />
    </svg>
  </button>
</template>
