<script setup lang="ts">
/**
 * Die Arbeitskopie einer Session direkt am Eingabefeld (M15, D51, Ticket 75): „Session in main“ und,
 * nur wenn sie abweicht, die aktuelle Arbeitskopie des Fensters. Beides ist nur Anzeige: Weder Start
 * noch Versand wechseln Branch, Arbeitsordner oder aktuelle Arbeitskopie. Ticket 58 baut die volle
 * Ordneranzeige am Eingabefeld darauf auf.
 */
import { computed } from 'vue'
import { useCheckoutNames } from '../../composables/use-checkout-names'
import { useMessages } from '../../composables/use-i18n'
import { useCheckoutSelectionStore } from '../../stores/checkout-selection'
import AppIcon from '../ui/AppIcon.vue'

/** `cwd`: der Arbeitsordner der Session, ihr Schreibziel ab dem Start. */
const props = defineProps<{ cwd: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextAssignments)
const selection = useCheckoutSelectionStore()
const { nameOf } = useCheckoutNames()
const folder = computed(() => selection.folderOf(props.cwd))
</script>

<template>
  <p class="session-folder" :class="{ differs: folder.current }">
    <AppIcon name="branch" />
    <span class="truncate">
      {{ words.sessionIn }} <b><bdi>{{ nameOf(folder.target) }}</bdi></b>
      <template v-if="folder.current"> · {{ words.currentAt }} <bdi>{{ nameOf(folder.current) }}</bdi></template>
    </span>
  </p>
</template>

<style scoped>
.session-folder {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.session-folder :deep(svg) {
  flex: none;
  width: 12px;
  height: 12px;
}

.session-folder b {
  color: var(--text);
  font-weight: 600;
}

.session-folder.differs {
  color: var(--text);
}
</style>
