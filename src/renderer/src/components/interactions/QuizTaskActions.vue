<script setup lang="ts">
/**
 * Die Aktionen einer Quizaufgabe (agent-driven-interactions/28): zurück, Hinweis (Lernen), markieren und zur Übersicht
 * (Selbsttest), dazu die Hauptaktion. Was sie tun, entscheidet `QuizTask`.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  locked: boolean | undefined
  back: boolean
  hint: boolean
  markable: boolean
  marked: boolean
  reviewable: boolean
  mainLabel: string
}>()
defineEmits<{ back: []; hint: []; mark: []; review: []; main: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const markLabel = computed(() => (props.marked ? words.value.unmark : words.value.mark))
</script>

<template>
  <div class="actions">
    <button v-if="back" type="button" class="button quiet" :disabled="locked" @click="$emit('back')">
      {{ words.back }}
    </button>
    <button
      v-if="hint"
      type="button"
      class="button quiet"
      :disabled="locked"
      data-test="quiz-show-hint"
      @click="$emit('hint')"
    >
      {{ words.showHint }}
    </button>
    <button
      v-if="markable"
      type="button"
      class="button quiet"
      :aria-pressed="marked"
      :disabled="locked"
      data-test="quiz-mark"
      @click="$emit('mark')"
    >
      {{ markLabel }}
    </button>
    <button v-if="reviewable" type="button" class="button quiet" :disabled="locked" @click="$emit('review')">
      {{ words.toReview }}
    </button>
    <button type="button" class="button primary" :disabled="locked" data-test="quiz-main" @click="$emit('main')">
      {{ mainLabel }}
    </button>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
