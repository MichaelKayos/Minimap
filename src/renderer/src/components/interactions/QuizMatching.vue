<script setup lang="ts">
/**
 * Eine Zuordnung im Quiz (agent-driven-interactions/39): je Vorgabe eine native Auswahl mit den Zielen, bedienbar
 * mit der Tastatur. „Nicht zugeordnet“ nimmt die Zuordnung einer Vorgabe zurück; der Wert liegt im Lauf.
 */
import { computed, useId } from 'vue'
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
const base = useId()
const pairs = computed<Record<string, string>>(() =>
  typeof props.value === 'object' && !Array.isArray(props.value) ? props.value : {}
)

function pick(promptId: string, event: Event): void {
  if (!(event.target instanceof HTMLSelectElement)) return
  const { [promptId]: _old, ...rest } = pairs.value
  const next = event.target.value ? { ...rest, [promptId]: event.target.value } : rest
  emit('answer', Object.keys(next).length ? next : null)
}
</script>

<template>
  <fieldset class="quiz-matching" :disabled="disabled" :aria-describedby="errorId" data-test="quiz-answer">
    <legend class="visually-hidden">{{ task.question }}</legend>
    <div v-for="prompt in task.prompts ?? []" :key="prompt.id" class="pair" :data-prompt="prompt.id">
      <label :for="`${base}-${prompt.id}`" dir="auto">{{ prompt.label }}</label>
      <select :id="`${base}-${prompt.id}`" :value="pairs[prompt.id] ?? ''" @change="pick(prompt.id, $event)">
        <option value="">{{ t.interactions.quizKinds.unassigned }}</option>
        <option v-for="option in task.options ?? []" :key="option.id" :value="option.id">{{ option.label }}</option>
      </select>
    </div>
  </fieldset>
</template>

<style scoped>
.quiz-matching {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 8px 12px;
  padding: 6px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.pair label {
  overflow-wrap: anywhere;
}

@container (max-width: 420px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
