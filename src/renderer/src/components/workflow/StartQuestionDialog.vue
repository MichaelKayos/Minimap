<script setup lang="ts">
/**
 * Die Rückfrage vor einem neuen Start an einem Ticket, dessen Session noch
 * läuft (session-templates/11; `workflow.startQuestion`). Drei sichtbare
 * Knöpfe: „Zur Session wechseln“ (vorgewählt, auch Strg+Enter), „Trotzdem
 * neue starten“ und „Abbrechen“ (auch Esc). Abbrechen lässt alles, wie es
 * ist, und gibt den Fokus dem Knopf zurück, der fragte.
 */
import { computed, nextTick } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowBoardStore, type StartQuestion } from '../../stores/workflow-board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'
import { questionId, questionSession } from '../../workflow/start-question'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ question: StartQuestion }>()

const board = useWorkflowStateStore()
const workflow = useWorkflowBoardStore()
const sessions = useSessionsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.startQuestion)

const session = computed(() => questionSession(sessions.sessions, props.question.sessionId))
const id = computed(() => questionId(board.tickets, props.question.path))

// Beim Aufbau gemerkt, bevor der Rahmen den Fokus in den Dialog setzt.
const opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
/** Jede Frage wird genau einmal beantwortet (`once`): Ein spätes `close` des Rahmens zählt nicht mehr. */
function answer(kind: 'open' | 'new' | 'cancel'): void {
  workflow.answerStart(kind)
  // Erst wenn der modale Dialog weg ist: Solange er offen ist, nimmt nichts dahinter den Fokus.
  if (kind === 'cancel') void nextTick(() => opener?.isConnected && opener.focus())
}
</script>

<template>
  <WorkflowDialog once :title="words.title(id)" @close="answer('cancel')" @submit="answer('open')">
    <p class="start-question-text">{{ words.text(titleOf(session), sessionStatusWord(session?.status)) }}</p>
    <template #actions="{ keys, answer: once }">
      <button type="button" class="button quiet" @click="once(() => answer('cancel'))">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="button" class="button start-new" @click="once(() => answer('new'))">
        <AppIcon name="play" /> {{ words.startNew }}
      </button>
      <button type="submit" class="button primary" autofocus>
        <AppIcon name="terminal" /> {{ words.open }} <kbd>{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.start-question-text {
  margin: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
</style>
