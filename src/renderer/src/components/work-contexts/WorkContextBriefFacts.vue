<script setup lang="ts">
/**
 * Hindernisse und Prüfergebnisse der Kurzansicht (M15, Ticket 54); was nur ein Agent angibt, steht
 * als solche Angabe da, nie als Messung (Ticket 61). Ohne Hindernisse und Tests steht nichts da.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ blockers: number; tests: number; claims: number }>()

const t = useMessages()
const words = computed(() => t.value.workContextStructure.tasks)
/** Die Angaben, die etwas zählen, in ihrer Folge. */
const facts = computed(() =>
  [
    props.blockers && words.value.blockers(props.blockers),
    props.tests && words.value.tests(props.tests),
    props.claims && t.value.workContextSuggestions.claimedTests(props.claims)
  ].filter((fact) => typeof fact === 'string')
)
</script>

<template>
  <p v-if="blockers || tests" class="facts">
    <span v-for="fact in facts" :key="fact">{{ fact }}</span>
  </p>
</template>

<style scoped>
.facts {
  display: flex;
  gap: 12px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
