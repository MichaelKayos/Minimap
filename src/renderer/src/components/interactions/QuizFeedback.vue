<script setup lang="ts">
/**
 * Die Rückmeldung zu einer bewerteten Quizaufgabe (agent-driven-interactions/28): Statuswort mit Punkten, die eigene
 * Antwort und, soweit der Hauptprozess sie freigab, Lösung, Erklärung und Beleg. Im Lernmodus nach „Prüfen“, im
 * Selbsttest erst in der Auswertung.
 */
import { computed } from 'vue'
import type { QuizFrameTask } from '../../../../shared/interactions/quick/quiz'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { pointsText, valueText } from '../../interactions/quiz-view'

type Feedback = NonNullable<QuizRunView['result']>['tasks'][number]

const props = defineProps<{ task: QuizFrameTask | undefined; feedback: Feedback }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const points = computed(() =>
  words.value.ofPoints(
    pointsText(props.feedback.score, currentLocale()),
    pointsText(props.feedback.possible, currentLocale())
  )
)
</script>

<template>
  <section class="quiz-feedback" :class="feedback.status" data-test="quiz-feedback">
    <p class="status"><strong data-test="quiz-status">{{ words.status[feedback.status] }}</strong> · {{ points }}</p>
    <dl>
      <dt>{{ words.yourAnswer }}</dt>
      <dd dir="auto">{{ valueText(task, feedback.answer, words) }}</dd>
      <template v-if="feedback.solution !== undefined && feedback.status !== 'correct'">
        <dt>{{ words.solution }}</dt>
        <dd dir="auto" data-test="quiz-solution">{{ valueText(task, feedback.solution, words) }}</dd>
      </template>
      <template v-if="feedback.explanation">
        <dt>{{ words.explanation }}</dt>
        <dd dir="auto" data-test="quiz-explanation">{{ feedback.explanation }}</dd>
      </template>
      <template v-if="feedback.evidence">
        <dt>{{ words.evidence }}</dt>
        <dd dir="auto" data-test="quiz-evidence">{{ feedback.evidence }}</dd>
      </template>
    </dl>
  </section>
</template>

<style scoped>
.quiz-feedback {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-inline-start-width: 3px;
  border-radius: var(--radius-m);
}

.quiz-feedback.correct,
.quiz-feedback.graded {
  border-inline-start-color: var(--green);
}

.quiz-feedback.wrong,
.quiz-feedback.empty {
  border-inline-start-color: var(--red);
}

.quiz-feedback.partial,
.quiz-feedback.pending {
  border-inline-start-color: var(--amber);
}

.status,
dl {
  margin: 0;
}

dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 12px;
}

dt {
  color: var(--muted);
}

dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
