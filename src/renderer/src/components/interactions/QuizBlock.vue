<script setup lang="ts">
/**
 * Der Baustein `quiz` im App-Rahmen (agent-driven-interactions/28, Q89; Clickdummy `prototype/auswahlseiten/quiz.js`):
 * Start mit Wahl des Modus, eine Aufgabe nach der anderen, im Selbsttest die Übersicht vor der Abgabe, danach die
 * Auswertung mit Fehlerwiederholung und den Versuchen. Jeder Schritt ist eine Aktion an den Hauptprozess, der den
 * Lauf führt und Lösungen erst nach der passenden Aktion herausgibt; nichts davon sendet an den Agenten.
 *
 * Eine fehlende Antwort weist der Hauptprozess an der Aufgabe ab (`/tasks/<Aufgabe>`); der Fehler steht an ihr.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { QuizAction } from '../../../../shared/interactions/quiz-run'
import { useMessages } from '../../composables/use-i18n'
import { taskOfPath } from '../../interactions/quiz-view'
import { useInteractionsStore } from '../../stores/interactions'
import QuizHistory from './QuizHistory.vue'
import QuizStage from './QuizStage.vue'
import QuizTimer from './QuizTimer.vue'

/** `locked`: Eine Aktion läuft, ein anderes Fenster zeigt das Quiz, oder es ist nicht mehr veröffentlicht. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
const run = computed(() => props.item.quizRun)
const frame = computed(() => props.item.quiz)
/** Die Frist eines Selbsttests mit Zeitgrenze, über Aufgabe und Übersicht. */
const time = computed(() =>
  run.value?.stage === 'task' || run.value?.stage === 'review' ? run.value.attempt?.time : undefined
)
/** Die gezeigte Auswertung ist geteilt (Ticket 29): Dann ist sie nicht mehr nur lokal. */
const sharedShown = computed(() =>
  props.item.quizShared?.some((each) => each.attemptId === run.value?.result?.attemptId && run.value.stage === 'result')
)
/** Aufgaben mit Pflichtfehler; eine neue Eingabe an der Aufgabe nimmt ihn zurück. */
const errors = ref<ReadonlySet<string>>(new Set())
/** Aktionen laufen nacheinander: Eine Eingabe während einer laufenden Aktion geht nicht verloren. */
let queue: Promise<unknown> = Promise.resolve()

function act(action: QuizAction): Promise<boolean> {
  if (props.locked) return Promise.resolve(false)
  const next = queue.then(() => perform(action))
  queue = next.catch(() => undefined)
  return next
}

async function perform(action: QuizAction): Promise<boolean> {
  const refused = await store.quiz(props.item, action)
  const task = taskOfPath(refused?.path)
  if (action.type === 'answer') errors.value = without(errors.value, action.taskId)
  if (task) errors.value = new Set([...errors.value, task])
  if (!refused && (action.type === 'start' || action.type === 'retry' || action.type === 'restart'))
    errors.value = new Set()
  return !refused
}

function without(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(set)
  next.delete(id)
  return next
}

/** Mehrere fehlende Antworten in der Übersicht: alle an ihrer Aufgabe zeigen. */
function flagMissing(ids: readonly string[]): void {
  errors.value = new Set([...errors.value, ...ids])
}
</script>

<template>
  <div v-if="run && frame" class="quiz-block" data-test="block-quiz" :data-stage="run.stage">
    <!-- Die Zeit steht über Aufgabe und Übersicht, nicht an ihrer Stelle. -->
    <QuizTimer v-if="time" :time="time" :locked="locked" @act="act" />
    <QuizStage
      :item="item"
      :run="run"
      :frame="frame"
      :errors="errors"
      :locked="locked"
      @act="act"
      @missing="flagMissing"
    />
    <QuizHistory v-if="run.history.length" :history="run.history" />
    <p v-if="!sharedShown" class="local">{{ t.interactions.quiz.local }}</p>
  </div>
</template>

<style scoped>
.quiz-block {
  display: grid;
  gap: 14px;
  max-width: 72ch;
}

.local {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
