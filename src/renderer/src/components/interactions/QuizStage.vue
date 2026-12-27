<script setup lang="ts">
/**
 * Der gezeigte Schritt eines Quiz-Laufs (agent-driven-interactions/28), aus `QuizBlock` gelöst: Start, Aufgabe,
 * Übersicht oder Auswertung, je nach Stufe des Laufs. Aktionen und fehlende Antworten gehen an `QuizBlock`.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { QuizFrame } from '../../../../shared/interactions/quick/quiz'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import type { QuizRunView } from '../../../../shared/interactions/quiz-run-view'
import QuizResult from './QuizResult.vue'
import QuizReview from './QuizReview.vue'
import QuizStart from './QuizStart.vue'
import QuizTask from './QuizTask.vue'

const props = defineProps<{
  item: FrameItem
  run: QuizRunView
  frame: QuizFrame
  errors: ReadonlySet<string>
  locked?: boolean | undefined
}>()
const emit = defineEmits<{ act: [action: QuizAction]; missing: [ids: readonly string[]] }>()

/** Der Versuch einer gezeigten Aufgabe, der Übersicht und die gezeigte Auswertung; sonst `undefined`. */
const taskAttempt = computed(() => (props.run.stage === 'task' ? props.run.attempt : undefined))
const reviewAttempt = computed(() => (props.run.stage === 'review' ? props.run.attempt : undefined))
const result = computed(() => (props.run.stage === 'result' ? props.run.result : undefined))
</script>

<template>
  <QuizStart v-if="run.stage === 'start'" :frame="frame" :locked="locked" @act="emit('act', $event)" />
  <QuizTask
    v-else-if="taskAttempt"
    :frame="frame"
    :attempt="taskAttempt"
    :errors="errors"
    :locked="locked"
    @act="emit('act', $event)"
  />
  <QuizReview
    v-else-if="reviewAttempt"
    :frame="frame"
    :attempt="reviewAttempt"
    :errors="errors"
    :locked="locked"
    @act="emit('act', $event)"
    @missing="emit('missing', $event)"
  />
  <QuizResult
    v-else-if="result"
    :item="item"
    :frame="frame"
    :result="result"
    :history="run.history"
    :locked="locked"
    @act="emit('act', $event)"
  />
</template>
