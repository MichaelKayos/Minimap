<script setup lang="ts">
/**
 * „Als Arbeitskopie wählen“ in der Ansicht eines Worktrees oder des Hauptordners (M15, Ticket 75;
 * Clickdummy Weg 02). Die Ansicht ist nur Vorschau; erst dieser Knopf wechselt die aktuelle
 * Arbeitskopie des Fensters. Ist sie es schon, steht das Wort. Ein fehlender Ordner lässt sich nicht
 * wählen. Laufende Sessions, Branch und Dateien bleiben unberührt.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useCheckoutSelectionStore } from '../../stores/checkout-selection'
import { checkoutPath } from '../../work-contexts/checkouts'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  environmentPath: string
  missing: boolean
}>()

const t = useMessages()
const selection = useCheckoutSelectionStore()
const folder = computed(() => checkoutPath(props.path, props.environmentPath))
</script>

<template>
  <span v-if="selection.isCurrent(folder)" class="current">{{ t.workContextAssignments.current }}</span>
  <button v-else type="button" class="button small" :disabled="missing" @click="selection.choose(folder)">
    {{ t.workContextAssignments.choose }}
  </button>
</template>

<style scoped>
.current {
  padding: 2px 8px;
  color: var(--text);
  background: var(--selected);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  white-space: nowrap;
}
</style>
