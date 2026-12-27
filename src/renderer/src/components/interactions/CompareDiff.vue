<script setup lang="ts">
/**
 * Der Diff eines Vergleichs (agent-driven-interactions/36), aus `ComparePanes` gelöst: die Tabelle der Abschnitte
 * oder, ohne Abweichung, die Zählung null. Rahmen, Höhe und Fokus erbt die Wurzel aus `ComparePanes`.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { CompareSides } from '../../interactions/compare-view'
import DiffTable from '../ui/DiffTable.vue'

defineProps<{ diff: CompareSides['diff'] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.compare)
</script>

<template>
  <div class="compare-diff" tabindex="0" :aria-label="words.diff" data-test="compare-diff">
    <DiffTable v-if="diff.hunks.length" :view="diff" wrap />
    <p v-else class="quiet">{{ words.counts(0, 0) }}</p>
  </div>
</template>

<style scoped>
.quiet {
  margin: 0;
  padding: 8px 10px;
  color: var(--muted);
}
</style>
