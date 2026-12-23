<script setup lang="ts">
/**
 * Das Antwortfeld einer Quizaufgabe (agent-driven-interactions/28) nach ihrer Art: Einzelwahl und Wahr/Falsch als
 * Optionsfelder, Mehrfachwahl als Kontrollkästchen, Kurztext, Zahl mit Einheit und Freitext als Textfeld; Zuordnung,
 * Reihenfolge, Lückentext und Bildmarkierung (Ticket 39) in eigenen Bausteinen mit demselben Wertweg. Der Wert
 * liegt im Lauf des Hauptprozesses; Text hält das Feld während des Tippens selbst, damit eine spätere Antwort des
 * Hauptprozesses keine Eingabe überschreibt. Eine fehlende Antwort steht als Fehler am Feld (`errorId`).
 */
import { computed, ref, useId, watch, type Component } from 'vue'
import type { QuizFrameTask } from '../../../../shared/interactions/quick/quiz'
import { useMessages } from '../../composables/use-i18n'
import type { QuizValue } from '../../interactions/quiz-view'
import ChoiceField from './ChoiceField.vue'
import QuizCloze from './QuizCloze.vue'
import QuizHotspot from './QuizHotspot.vue'
import QuizMatching from './QuizMatching.vue'
import QuizOrdering from './QuizOrdering.vue'

const props = defineProps<{
  task: QuizFrameTask
  value?: QuizValue | undefined
  disabled?: boolean
  errorId?: string | undefined
}>()
const emit = defineEmits<{ answer: [value: QuizValue | null] }>()

const t = useMessages()
const fieldId = useId()
const unitId = useId()
const words = computed(() => t.value.interactions.quiz)
const trueFalse = computed(() => [
  { id: 'true', label: words.value.yes },
  { id: 'false', label: words.value.no }
])
const options = computed(() => props.task.options ?? [])
const chosenId = computed(() => (typeof props.value === 'string' ? props.value : undefined))
const chosenBool = computed(() => (typeof props.value === 'boolean' ? String(props.value) : undefined))
const inputMode = computed(() => (props.task.kind === 'number' ? 'decimal' : 'text'))
/** Die Einheit hinter dem Textfeld; das Feld nennt sie und den Fehler als Beschreibung. */
const unit = computed(() => (props.task.units?.length ? props.task.units[0] : undefined))
const textDescribedBy = computed(
  () => [props.errorId, unit.value === undefined ? undefined : unitId].filter(Boolean).join(' ') || undefined
)
const picked = computed(() => (Array.isArray(props.value) ? props.value : []))
/** Die Bausteine der Arten aus Ticket 39; sie nehmen dieselben Eigenschaften wie dieses Feld. */
const EXTENDED: Partial<Record<QuizFrameTask['kind'], Component>> = {
  matching: QuizMatching,
  ordering: QuizOrdering,
  cloze: QuizCloze,
  hotspot: QuizHotspot
}
const extended = computed(() => EXTENDED[props.task.kind])

/** Der Text im Feld; er folgt dem Lauf nur beim Wechsel der Aufgabe. */
const draft = ref(typeof props.value === 'string' ? props.value : '')
watch(
  () => props.task.id,
  () => (draft.value = typeof props.value === 'string' ? props.value : '')
)

function typed(event: Event): void {
  if (!(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) return
  draft.value = event.target.value
  emit('answer', draft.value.trim() ? draft.value : null)
}

function toggle(optionId: string, event: Event): void {
  const on = event.target instanceof HTMLInputElement && event.target.checked
  const next = (props.task.options ?? [])
    .map((option) => option.id)
    .filter((id) => (id === optionId ? on : picked.value.includes(id)))
  emit('answer', next.length ? next : null)
}
</script>

<template>
  <ChoiceField
    v-if="task.kind === 'single'"
    :legend="task.question"
    legend-hidden
    :options="options"
    :value="chosenId"
    :disabled="disabled"
    :aria-describedby="errorId"
    data-test="quiz-answer"
    @pick="(optionId) => emit('answer', optionId)"
  />
  <ChoiceField
    v-else-if="task.kind === 'true_false'"
    :legend="task.question"
    legend-hidden
    :options="trueFalse"
    :value="chosenBool"
    :disabled="disabled"
    :aria-describedby="errorId"
    data-test="quiz-answer"
    @pick="(optionId) => emit('answer', optionId === 'true')"
  />
  <fieldset
    v-else-if="task.kind === 'multiple'"
    class="quiz-many"
    :disabled="disabled"
    :aria-describedby="errorId"
    data-test="quiz-answer"
  >
    <legend class="visually-hidden">{{ task.question }}</legend>
    <label v-for="option in options" :key="option.id" class="option" :class="{ chosen: picked.includes(option.id) }">
      <input
        type="checkbox"
        :value="option.id"
        :checked="picked.includes(option.id)"
        @change="toggle(option.id, $event)"
      />
      <span dir="auto">{{ option.label }}</span>
    </label>
  </fieldset>
  <component
    :is="extended"
    v-else-if="extended"
    :key="task.id"
    :task="task"
    :value="value"
    :disabled="disabled"
    :error-id="errorId"
    @answer="(next: QuizValue | null) => emit('answer', next)"
  />
  <div v-else class="quiz-text">
    <label class="label" :for="fieldId">{{ words.answer }}</label>
    <span class="row">
      <textarea
        v-if="task.kind === 'free_text'"
        :id="fieldId"
        :value="draft"
        rows="4"
        maxlength="2000"
        :disabled="disabled"
        :aria-describedby="errorId"
        data-test="quiz-answer"
        @input="typed"
      />
      <input
        v-else
        :id="fieldId"
        type="text"
        :inputmode="inputMode"
        :value="draft"
        maxlength="2000"
        :disabled="disabled"
        :aria-describedby="textDescribedBy"
        data-test="quiz-answer"
        @input="typed"
      />
      <span v-if="unit !== undefined" :id="unitId" class="unit">{{ unit }}</span>
    </span>
  </div>
</template>

<style scoped>
.quiz-many {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.option {
  display: flex;
  align-items: start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  overflow-wrap: anywhere;
}

.option:hover {
  border-color: var(--line-hover);
}

.option.chosen {
  border-color: var(--line-accent);
  background: var(--selected);
}

.option input {
  margin: 2px 0 0;
}

.quiz-text {
  display: grid;
  gap: 4px;
}

.label,
.unit {
  color: var(--muted);
}

.row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.row input,
.row textarea {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
}
</style>
