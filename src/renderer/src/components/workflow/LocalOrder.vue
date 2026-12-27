<script setup lang="ts">
/**
 * „lokal gespeichert“ neben einer Liste, die sich ordnen lässt (workflow-board/61, Q93): Ohne
 * `.minimap/workflow.json` gilt die lokale Konfiguration, die Reihenfolge reist nicht mit.
 * `inline` für den Kopf eines Abschnitts, sonst eine Zeile über der Liste.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'

defineProps<{ inline?: boolean | undefined }>()

const board = useWorkflowStateStore()
const t = useMessages()
const local = computed(() => !!board.config && board.configSource === 'local')
</script>

<template>
  <component :is="inline ? 'span' : 'p'" v-if="local" class="local-order" :class="{ inline }">
    {{ t.workflow.features.priority.local }}
  </component>
</template>

<style scoped>
.local-order {
  color: var(--muted);
  font-size: var(--text-s);
}

.local-order:not(.inline) {
  margin: 0 0 8px;
}
</style>
