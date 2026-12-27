<script setup lang="ts">
/**
 * Eine Reihenfolge im Quiz (agent-driven-interactions/39) mit dem Blatt „Ranking“ aus 11: Knöpfe und Alt+Pfeil
 * verschieben einen Eintrag, ohne Zeigegerät. Die gezeigte Reihenfolge des Autors ist keine Antwort; erst ein
 * Verschieben oder „Reihenfolge übernehmen“ setzt sie.
 */
import { computed } from 'vue'
import type { QuizFrameTask } from '../../../../shared/interactions/quick/quiz'
import { useMessages } from '../../composables/use-i18n'
import type { QuizValue } from '../../interactions/quiz-view'
import RankingField from './RankingField.vue'

const props = defineProps<{
  task: QuizFrameTask
  value?: QuizValue | undefined
  disabled?: boolean
  errorId?: string | undefined
}>()
const emit = defineEmits<{ answer: [value: QuizValue | null] }>()

const t = useMessages()
const leaf = computed(() => ({
  kind: 'ranking' as const,
  id: props.task.id,
  label: t.value.interactions.quizKinds.order,
  items: props.task.options ?? []
}))
const values = computed(() => (Array.isArray(props.value) ? { [props.task.id]: props.value } : undefined))
</script>

<template>
  <div
    class="quiz-ordering"
    role="group"
    :aria-label="task.question"
    :aria-describedby="errorId"
    data-test="quiz-answer"
  >
    <RankingField :leaf="leaf" :values="values" :disabled="disabled" @pick="(order) => emit('answer', order)" />
  </div>
</template>
