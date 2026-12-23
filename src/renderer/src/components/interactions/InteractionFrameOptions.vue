<script setup lang="ts">
/**
 * Die Optionen einer Custom-Seite, deren Antwort der Rahmen wählt (agent-driven-interactions/20, `frameAnswer`):
 * etwa ein Studio-Stand mit „Übernehmen“ und „Verwerfen“ aus dem Katalog. Die Wahl bleibt lokal, bis die
 * Hauptaktion sendet; der Gast zeigt nur den Stand.
 */
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionsStore } from '../../stores/interactions'

defineProps<{ item: FrameItem; disabled?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
</script>

<template>
  <div
    v-if="item.frameAnswer && item.state === 'pending'"
    class="control-row"
    role="radiogroup"
    :aria-label="item.question.text ?? t.interactions.preview"
    data-test="frame-options"
  >
    <span v-if="item.question.text" class="frame-options-question">{{ item.question.text }}</span>
    <button
      v-for="option in item.question.options"
      :key="option.id"
      type="button"
      class="button"
      role="radio"
      :aria-checked="item.draft === option.id"
      :class="{ primary: item.draft === option.id }"
      :disabled="disabled"
      :data-test="`frame-option-${option.id}`"
      @click="store.select(item, { optionId: option.id })"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.frame-options-question {
  font-weight: 600;
}
</style>
