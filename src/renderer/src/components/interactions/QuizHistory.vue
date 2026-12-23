<script setup lang="ts">
/**
 * Die abgegebenen Versuche eines Quiz (agent-driven-interactions/28): je Versuch Modus oder Wiederholung, Punkte mit
 * eigenem Nenner und Statuswort. Eine Wiederholung steht neben dem Versuch, den sie wiederholt; der bleibt, wie er war.
 */
import { computed } from 'vue'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { attemptNumber, scoreText, verdictText } from '../../interactions/quiz-view'

const props = defineProps<{ history: QuizRunView['history'] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const rows = computed(() =>
  props.history.map((entry) => ({
    id: entry.attemptId,
    name: words.value.attemptName(attemptNumber(entry.attemptId, props.history)),
    kind:
      entry.retryOf === undefined
        ? words.value.mode[entry.mode]
        : words.value.retryOf(attemptNumber(entry.retryOf, props.history)),
    score: scoreText(entry, words.value, currentLocale()),
    verdict: verdictText(entry, words.value),
    // Ticket 32: Ein neu bewerteter Versuch zeigt hier die Bewertung bei der Abgabe und dass es eine neue gibt.
    regraded: entry.regradedTo === undefined ? '' : ` · ${t.value.interactions.quizPool.regradedTo(entry.regradedTo)}`
  }))
)
</script>

<template>
  <details class="quiz-history" data-test="quiz-history">
    <summary>{{ words.attempts(history.length) }}</summary>
    <ol>
      <li v-for="row in rows" :key="row.id" :data-attempt="row.id">
        {{ row.name }} · {{ row.kind }} · {{ row.score }} · {{ row.verdict }}{{ row.regraded }}
      </li>
    </ol>
  </details>
</template>

<style scoped>
.quiz-history ol {
  margin: 6px 0 0;
  padding-inline-start: 20px;
  color: var(--muted);
}
</style>
