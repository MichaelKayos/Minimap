<script setup lang="ts">
/**
 * Ein Lückentext im Quiz (agent-driven-interactions/39): der Text mit einem Textfeld je Lücke, benannt als „Lücke n“.
 * Wie das Textfeld aus 28 hält es den Text während des Tippens selbst und folgt dem Lauf nur beim Wechsel der Aufgabe;
 * so bleiben Eingaben beim Zurückgehen und Fortsetzen erhalten.
 */
import { computed, ref, watch } from 'vue'
import type { QuizFrameTask } from '../../../../shared/interactions/quick/quiz'
import { useMessages } from '../../composables/use-i18n'
import type { QuizValue } from '../../interactions/quiz-view'

const props = defineProps<{
  task: QuizFrameTask
  value?: QuizValue | undefined
  disabled?: boolean
  errorId?: string | undefined
}>()
const emit = defineEmits<{ answer: [value: QuizValue | null] }>()

const t = useMessages()
const stored = (): Record<string, string> =>
  typeof props.value === 'object' && !Array.isArray(props.value) ? { ...props.value } : {}
const drafts = ref<Record<string, string>>(stored())
watch(
  () => props.task.id,
  () => (drafts.value = stored())
)

/** Die Lücken in der Reihenfolge des Textes, mit ihrer Nummer. */
const numbers = computed(() => {
  const gaps = (props.task.segments ?? []).flatMap((segment) => ('gap' in segment ? [segment.gap] : []))
  return new Map(gaps.map((gap, index) => [gap, index + 1]))
})

function typed(gap: string, event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return
  drafts.value = { ...drafts.value, [gap]: event.target.value }
  const filled = Object.entries(drafts.value).filter(([, text]) => text.trim())
  emit('answer', filled.length ? Object.fromEntries(filled) : null)
}
</script>

<template>
  <p class="quiz-cloze" dir="auto" data-test="quiz-answer">
    <template v-for="(segment, index) in task.segments ?? []" :key="index">
      <span v-if="'text' in segment">{{ segment.text }}</span>
      <input
        v-else
        type="text"
        class="gap"
        :value="drafts[segment.gap] ?? ''"
        maxlength="2000"
        :aria-label="t.interactions.quizKinds.gap(numbers.get(segment.gap) ?? 0)"
        :aria-describedby="errorId"
        :disabled="disabled"
        :data-gap="segment.gap"
        @input="typed(segment.gap, $event)"
      />
    </template>
  </p>
</template>

<style scoped>
.quiz-cloze {
  margin: 0;
  line-height: 2.2;
  overflow-wrap: anywhere;
}

.gap {
  width: 14ch;
  max-width: 100%;
  margin: 0 4px;
}
</style>
