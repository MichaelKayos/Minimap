<script setup lang="ts">
/**
 * Eine Quizaufgabe im Lauf (agent-driven-interactions/28). Lernen: Hinweis auf Wunsch, „Antwort prüfen“ zeigt
 * Rückmeldung mit Lösung, Erklärung und Beleg, danach weiter. Selbsttest: Antwort ändern, markieren, zurück und
 * weiter bis zur Übersicht; Lösungen erst nach der Abgabe. Beim Wechsel der Aufgabe bekommt ihre Frage den Fokus.
 */
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import type { QuizFrame } from '../../../../shared/interactions/quick/quiz'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import { useMessages } from '../../composables/use-i18n'
import { neighbours, runTask, type QuizValue } from '../../interactions/quiz-view'
import QuizAnswer from './QuizAnswer.vue'
import QuizFeedback from './QuizFeedback.vue'
import QuizTaskActions from './QuizTaskActions.vue'

const props = defineProps<{
  frame: QuizFrame
  attempt: NonNullable<QuizRunView['attempt']>
  errors: ReadonlySet<string>
  locked?: boolean | undefined
}>()
const emit = defineEmits<{ act: [action: QuizAction] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const heading = useTemplateRef<HTMLElement>('heading')
const errorId = useId()

const learn = computed(() => props.attempt.mode === 'learn')
const place = computed(() => neighbours(props.attempt))
const taskId = computed(() => props.attempt.at ?? props.attempt.order[0])
const task = computed(() => props.frame.tasks.find((each) => each.id === taskId.value))
const state = computed(() => runTask(props.attempt, taskId.value))
const checked = computed(() => state.value?.feedback !== undefined)
const marked = computed(() => taskId.value !== undefined && props.attempt.marks.includes(taskId.value))
const failed = computed(() => taskId.value !== undefined && props.errors.has(taskId.value))
const position = computed(() =>
  words.value.position(
    words.value.mode[props.attempt.mode],
    place.value.index + 1,
    props.attempt.order.length,
    props.attempt.retryOf !== undefined
  )
)

watch(taskId, async () => {
  await nextTick()
  heading.value?.focus()
})

function answer(value: QuizValue | null): void {
  if (taskId.value) emit('act', { type: 'answer', taskId: taskId.value, value })
}

function go(target: string | undefined): void {
  if (target) emit('act', { type: 'go', taskId: target })
}

/** Die Hauptaktion: prüfen, weiter, zur Übersicht oder (Lernen, letzte Aufgabe) auswerten. */
function main(): void {
  const id = taskId.value
  if (!id) return
  if (learn.value && !checked.value) return emit('act', { type: 'check', taskId: id })
  if (place.value.next) return go(place.value.next)
  emit('act', learn.value ? { type: 'submit' } : { type: 'review' })
}

/** Hinweis und Rückmeldung zeigt nur das Lernen. */
const hint = computed(() => (learn.value ? state.value?.hint : undefined))
const feedback = computed(() => (learn.value ? state.value?.feedback : undefined))
const canHint = computed(() => learn.value && Boolean(task.value?.hint) && !state.value?.hint && !checked.value)
const reviewable = computed(() => !learn.value && Boolean(place.value.next))
const answerDisabled = computed(() => props.locked || checked.value)
const answerError = computed(() => (failed.value ? errorId : undefined))

function act(type: 'hint' | 'mark'): void {
  if (taskId.value) emit('act', { type, taskId: taskId.value })
}

const mainLabel = computed(() => {
  if (learn.value && !checked.value) return words.value.check
  if (place.value.next) return words.value.next
  return learn.value ? words.value.finish : words.value.toReview
})
</script>

<template>
  <section v-if="task && taskId" class="quiz-task" data-test="quiz-task" :data-task="taskId">
    <p class="position">
      <span data-test="quiz-position">{{ position }}</span>
      <span class="points">{{ words.points(String(task.points)) }}</span>
      <span v-if="marked" class="tag">{{ words.marked }}</span>
    </p>
    <h3 ref="heading" tabindex="-1" dir="auto">{{ task.question }}</h3>
    <QuizAnswer
      :task="task"
      :value="state?.answer"
      :disabled="answerDisabled"
      :error-id="answerError"
      @answer="answer"
    />
    <p v-if="failed" :id="errorId" class="error" role="alert" data-test="quiz-error">
      {{ words.missing }}
    </p>
    <p v-if="hint" class="hint" data-test="quiz-hint">
      <strong>{{ words.hint }}</strong> · <span dir="auto">{{ hint }}</span>
    </p>
    <QuizFeedback v-if="feedback" :task="task" :feedback="feedback" />
    <QuizTaskActions
      :locked="locked"
      :back="Boolean(place.previous)"
      :hint="canHint"
      :markable="!learn"
      :marked="marked"
      :reviewable="reviewable"
      :main-label="mainLabel"
      @back="go(place.previous)"
      @hint="act('hint')"
      @mark="act('mark')"
      @review="emit('act', { type: 'review' })"
      @main="main"
    />
  </section>
</template>

<style scoped>
.quiz-task {
  display: grid;
  gap: 10px;
}

.position {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.tag {
  color: var(--accent);
}

h3 {
  margin: 0;
  overflow-wrap: anywhere;
}

.error {
  margin: 0;
  color: var(--red);
}

.hint {
  margin: 0;
}
</style>
