<script setup lang="ts">
/**
 * Die Übersicht vor der Abgabe im Selbsttest (agent-driven-interactions/28; fuehrung.md: „Die Übersicht zeigt fehlende
 * Pflichtfragen“): je aktiver Aufgabe die Antwort, Markierung und ob sie fehlt, mit „Ändern“ zurück an die Aufgabe.
 * Lösungen stehen hier nicht. Abgeben mit fehlenden Antworten zeigt den Fehler an jeder fehlenden Aufgabe.
 */
import { computed, useId } from 'vue'
import type { QuizFrame } from '../../../../shared/interactions/quick/quiz'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import { useMessages } from '../../composables/use-i18n'
import { runTask, valueText } from '../../interactions/quiz-view'

const props = defineProps<{
  frame: QuizFrame
  attempt: NonNullable<QuizRunView['attempt']>
  errors: ReadonlySet<string>
  locked?: boolean | undefined
}>()
const emit = defineEmits<{ act: [action: QuizAction]; missing: [ids: readonly string[]] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const base = useId()
const rows = computed(() =>
  props.attempt.order.map((id, index) => {
    const task = props.frame.tasks.find((each) => each.id === id)
    return {
      id,
      number: index + 1,
      question: task?.question ?? id,
      answer: valueText(task, runTask(props.attempt, id)?.answer, words.value),
      missing: props.attempt.missing.includes(id),
      flagged: props.errors.has(id),
      marked: props.attempt.marks.includes(id)
    }
  })
)
const last = computed(() => props.attempt.order.at(-1))

function submit(): void {
  if (props.attempt.missing.length) emit('missing', props.attempt.missing)
  emit('act', { type: 'submit' })
}
</script>

<template>
  <section class="quiz-review" data-test="quiz-review">
    <h3>{{ words.review }}</h3>
    <ol class="rows">
      <li v-for="row in rows" :key="row.id" class="row" :class="{ flagged: row.flagged }" :data-task="row.id">
        <div class="text">
          <span class="question" dir="auto">{{ row.number }}. {{ row.question }}</span>
          <span class="answer" dir="auto">{{ row.answer }}</span>
          <span v-if="row.marked" class="tag">{{ words.marked }}</span>
          <span v-if="row.missing" :id="`${base}-${row.id}`" class="missing" :role="row.flagged ? 'alert' : undefined">
            {{ words.missing }}
          </span>
        </div>
        <button
          type="button"
          class="button quiet"
          :disabled="locked"
          :aria-describedby="row.missing ? `${base}-${row.id}` : undefined"
          data-test="quiz-edit"
          @click="emit('act', { type: 'go', taskId: row.id })"
        >
          {{ words.edit }}
        </button>
      </li>
    </ol>
    <div class="actions">
      <span v-if="attempt.missing.length" class="count" data-test="quiz-missing">
        {{ words.missingCount(attempt.missing.length) }}
      </span>
      <button
        v-if="last"
        type="button"
        class="button quiet"
        :disabled="locked"
        @click="emit('act', { type: 'go', taskId: last })"
      >
        {{ words.back }}
      </button>
      <button type="button" class="button primary" :disabled="locked" data-test="quiz-submit" @click="submit">
        {{ words.submit }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.quiz-review {
  display: grid;
  gap: 10px;
}

h3 {
  margin: 0;
}

.rows {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.row.flagged {
  border-color: var(--red);
}

.text {
  display: grid;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.question,
.tag {
  color: var(--muted);
  font-size: var(--text-s);
}

.missing {
  color: var(--red);
  font-size: var(--text-s);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.count {
  margin-inline-end: auto;
  color: var(--muted);
}
</style>
