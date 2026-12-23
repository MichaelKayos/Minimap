<script setup lang="ts">
/**
 * Der Start eines Quiz (agent-driven-interactions/28): Lernziel, Anzahl der Aufgaben, Grenze zum Bestehen und die
 * Wahl zwischen Lernen und Selbsttest. Erst „Quiz starten“ legt einen Versuch an. Ab Ticket 32 auch die Lernziele,
 * wie viele Aufgaben ein Versuch aus dem Pool zieht, und die Zeitgrenze des Selbsttests.
 */
import { computed, ref } from 'vue'
import type { QuizFrame } from '../../../../shared/interactions/quick/quiz'
import type { QuizMode } from '../../../../shared/interactions/quiz-attempt'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import { useMessages } from '../../composables/use-i18n'
import ChoiceField from './ChoiceField.vue'

const props = defineProps<{ frame: QuizFrame; locked?: boolean | undefined }>()
const emit = defineEmits<{ act: [action: QuizAction] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quiz)
const mode = ref<QuizMode>('learn')
const modes = computed(() => [
  { id: 'learn', label: words.value.mode.learn },
  { id: 'test', label: words.value.mode.test }
])
const pick = (id: string) => (mode.value = id === 'test' ? 'test' : 'learn')
const pool = computed(() => t.value.interactions.quizPool)
const objectives = computed(() => props.frame.objectives?.map((objective) => objective.label).join(', '))
</script>

<template>
  <section class="quiz-start" data-test="quiz-start">
    <dl class="facts">
      <template v-if="frame.goal">
        <dt>{{ words.goal }}</dt>
        <dd dir="auto">{{ frame.goal }}</dd>
      </template>
      <template v-if="objectives">
        <dt>{{ pool.objectives }}</dt>
        <dd dir="auto" data-test="quiz-objectives">{{ objectives }}</dd>
      </template>
      <dd v-if="frame.pool" class="plain" data-test="quiz-pool">
        {{ pool.drawn(frame.pool.draw, frame.pool.groups, frame.pool.tasks) }}
      </dd>
      <dd v-else class="plain">{{ words.tasks(frame.tasks.length) }}</dd>
      <dd v-if="frame.timeLimit && mode === 'test'" class="plain" data-test="quiz-time-limit">
        {{ pool.timeLimit(frame.timeLimit.minutes) }}
      </dd>
      <dd v-if="frame.passPercent !== undefined" class="plain">{{ words.passAt(frame.passPercent) }}</dd>
    </dl>
    <ChoiceField :legend="words.modeLabel" :options="modes" :value="mode" :disabled="locked" @pick="pick" />
    <div class="actions">
      <button
        type="button"
        class="button primary"
        :disabled="locked"
        data-test="quiz-start-button"
        @click="emit('act', { type: 'start', mode })"
      >
        {{ words.start }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.quiz-start {
  display: grid;
  gap: 12px;
}

.facts {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
}

.facts dd {
  margin: 0;
}

.facts .plain {
  grid-column: 1 / -1;
  color: var(--muted);
}

.actions {
  display: flex;
  justify-content: flex-end;
}
</style>
