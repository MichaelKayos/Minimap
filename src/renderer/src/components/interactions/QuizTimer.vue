<script setup lang="ts">
/**
 * Die Zeitgrenze eines Selbsttests (agent-driven-interactions/32): verbleibende Zeit als Wort in ganzen Minuten,
 * nach Ablauf „Zeit abgelaufen“, und die Verlängerung als gewöhnlicher Knopf, vor und nach Ablauf. Die Frist kommt aus
 * dem Hauptprozess; hier läuft nur die Anzeige mit, einmal je 15 Sekunden. Angesagt wird nur der Wechsel auf
 * „Zeit abgelaufen“, nicht jede Minute.
 */
import { computed, ref } from 'vue'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import { useInterval } from '../../composables/use-dom-event'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  time: NonNullable<NonNullable<QuizRunView['attempt']>['time']>
  locked?: boolean | undefined
}>()
const emit = defineEmits<{ act: [action: QuizAction] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.quizPool)
const now = ref(Date.now())
useInterval(() => (now.value = Date.now()), 15_000)

const left = computed(() => props.time.deadline - now.value)
const expired = computed(() => props.time.expired || left.value <= 0)
const status = computed(() =>
  expired.value ? words.value.timeUp : words.value.timeLeft(Math.ceil(left.value / 60_000))
)
</script>

<template>
  <div class="quiz-timer" data-test="quiz-timer" :data-expired="expired">
    <p class="status" data-test="quiz-time-left">{{ status }}</p>
    <p class="visually-hidden" aria-live="polite">{{ expired ? words.timeUp : '' }}</p>
    <p v-if="time.extensions" class="extended">{{ words.extended(time.extensions) }}</p>
    <button
      v-if="time.canExtend"
      type="button"
      class="button quiet"
      :disabled="locked"
      data-test="quiz-extend"
      @click="emit('act', { type: 'extend' })"
    >
      {{ words.extend(time.extendMinutes) }}
    </button>
  </div>
</template>

<style scoped>
.quiz-timer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.status,
.extended {
  margin: 0;
}

.extended {
  color: var(--muted);
}

.quiz-timer[data-expired='true'] .status {
  font-weight: 600;
}
</style>
