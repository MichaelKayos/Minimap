<script setup lang="ts">
/**
 * Die Auswertung eines abgegebenen Versuchs (agent-driven-interactions/28): Punkte mit dem Nenner dieses Versuchs,
 * Statuswort (Bestanden, Nicht bestanden, Vorläufig bei offener Bewertung, keine bewertbaren Aufgaben) und je Aufgabe
 * die Rückmeldung mit Lösung, Erklärung und Beleg. Die erste nicht gelöste Aufgabe ist aufgeklappt. „Fehler
 * wiederholen“ übt nur die nicht gelösten Aufgaben in einem eigenen Versuch; dieser bleibt stehen.
 *
 * Ab Ticket 32: Nach einer Korrektur des Agenten (neue Fassung) lässt sich der Versuch neu bewerten; dann stehen die
 * Bewertung bei der Abgabe und je Aufgabe ihr früherer Stand daneben. Zu jeder Aufgabe mit gezeigter Lösung lässt sich
 * widersprechen (`QuizObjection`).
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { QuizFrame } from '../../../../shared/interactions/quick/quiz'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { attemptNumber, scoreText, verdictText } from '../../interactions/quiz-view'
import QuizFeedback from './QuizFeedback.vue'
import QuizObjection from './QuizObjection.vue'
import QuizShare from './QuizShare.vue'

const props = defineProps<{
  /** Die Frage, deren Versuch geteilt werden kann (Ticket 29). */
  item: FrameItem
  frame: QuizFrame
  result: NonNullable<QuizRunView['result']>
  history: QuizRunView['history']
  locked?: boolean | undefined
}>()
const emit = defineEmits<{ act: [action: QuizAction] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const score = computed(() => scoreText(props.result, words.value, currentLocale()))
const verdict = computed(() => verdictText(props.result, words.value))
const name = computed(() => {
  const own = words.value.attemptName(attemptNumber(props.result.attemptId, props.history))
  const retryOf = props.result.retryOf
  const kind =
    retryOf === undefined
      ? words.value.mode[props.result.mode]
      : words.value.retryOf(attemptNumber(retryOf, props.history))
  return `${words.value.result} · ${own} · ${kind}`
})
const firstFailed = computed(() => props.result.failed[0])
const pool = computed(() => t.value.interactions.quizPool)
const regraded = computed(() => {
  const original = props.result.original
  return original && pool.value.regraded(props.item.version, scoreText(original, words.value, currentLocale()))
})
type Feedback = NonNullable<QuizRunView['result']>['tasks'][number]
/** Widersprechen lässt sich nur, wo die Lösung zu sehen ist. */
const revealed = (feedback: Feedback) =>
  feedback.solution !== undefined || feedback.explanation !== undefined || feedback.evidence !== undefined
const taskOf = (id: string) => props.frame.tasks.find((task) => task.id === id)
</script>

<template>
  <section class="quiz-result" data-test="quiz-result">
    <p class="name">{{ name }}</p>
    <h3 tabindex="-1" data-test="quiz-score">{{ score }}</h3>
    <p class="verdict" data-test="quiz-verdict">{{ verdict }}</p>
    <p v-if="regraded" class="verdict" data-test="quiz-regraded">{{ regraded }}</p>
    <button
      v-if="result.regradable"
      type="button"
      class="button quiet regrade"
      :disabled="locked"
      data-test="quiz-regrade"
      @click="emit('act', { type: 'regrade' })"
    >
      {{ pool.regrade(item.version) }}
    </button>
    <div class="tasks">
      <details
        v-for="feedback in result.tasks"
        :key="feedback.taskId"
        :open="feedback.taskId === firstFailed"
        :data-task="feedback.taskId"
      >
        <summary>
          <span dir="auto">{{ taskOf(feedback.taskId)?.question ?? feedback.taskId }}</span>
          · {{ words.status[feedback.status] }}
          <template v-if="feedback.before">· {{ pool.before(words.status[feedback.before]) }}</template>
        </summary>
        <QuizFeedback :task="taskOf(feedback.taskId)" :feedback="feedback" />
        <QuizObjection
          v-if="revealed(feedback)"
          :item="item"
          :task-id="feedback.taskId"
          :has-evidence="feedback.evidence !== undefined"
          :locked="locked"
        />
      </details>
    </div>
    <QuizShare :item="item" :frame="frame" :result="result" :locked="locked" />
    <div class="actions">
      <button
        type="button"
        class="button quiet"
        :disabled="locked"
        data-test="quiz-restart"
        @click="emit('act', { type: 'restart' })"
      >
        {{ words.restart }}
      </button>
      <button
        v-if="result.failed.length"
        type="button"
        class="button primary"
        :disabled="locked"
        data-test="quiz-retry"
        @click="emit('act', { type: 'retry' })"
      >
        {{ words.retry }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.quiz-result {
  display: grid;
  gap: 10px;
}

.name,
.verdict {
  margin: 0;
  color: var(--muted);
}

h3 {
  margin: 0;
}

.tasks {
  display: grid;
  gap: 6px;
}

summary {
  cursor: pointer;
  overflow-wrap: anywhere;
}

details[open] > summary {
  margin-bottom: 6px;
}

.regrade {
  justify-self: start;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
