<script setup lang="ts">
/**
 * Die Matrix im App-Rahmen (agent-driven-interactions/44): oben die berechnete Rangfolge in der Datensicht aus 37
 * (Tabelle und Diagramm, nur Ansicht), darunter getrennt die persönliche Wahl ohne Vorauswahl. Die Varianten stehen
 * dort in der Reihenfolge des Agenten, ihr Platz als Wort daran; eine neue Rangfolge setzt oder ändert die Wahl nie.
 * Bestätigt ist die Entscheidung erst mit dem Senden über die Aktionen des Rahmens.
 */
import { computed } from 'vue'
import type { ComposeValues } from '../../../../shared/interactions/quick/compose-tree'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { choiceOptions, matrixDataset, rankingOf, type MatrixLeaves } from '../../interactions/matrix-view'
import NativeBlockData from '../sessions/NativeBlockData.vue'
import ChoiceField from './ChoiceField.vue'

const props = defineProps<{ leaves: MatrixLeaves; values: ComposeValues | undefined; disabled?: boolean }>()
const emit = defineEmits<{ pick: [variantId: string] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.review.matrix)
const dataset = computed(() => matrixDataset(props.leaves, props.values, words.value))
const ranked = computed(() => rankingOf(props.leaves, props.values) !== undefined)
const options = computed(() => choiceOptions(props.leaves, props.values, words.value, currentLocale()))
const chosen = computed(() => {
  const value = props.values?.[props.leaves.matrix.id]
  return typeof value === 'string' ? value : undefined
})
</script>

<template>
  <div class="matrix-field">
    <section class="ranking" data-test="matrix-ranking" :aria-label="words.ranking">
      <NativeBlockData :block="dataset" plain />
      <p v-if="!ranked" class="unranked" data-test="matrix-unranked">{{ words.unranked }}</p>
    </section>
    <ChoiceField
      data-test="matrix-choice"
      :legend="words.choice"
      :options="options"
      :value="chosen"
      :disabled="disabled"
      @pick="emit('pick', $event)"
    />
  </div>
</template>

<style scoped>
.matrix-field,
.ranking {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.ranking {
  gap: 8px;
}

.unranked {
  margin: 0;
  color: var(--amber);
}
</style>
