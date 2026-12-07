<script setup lang="ts">
/**
 * Die Rückfrage vor einem neuen Start an einem Ticket, dessen Session noch
 * läuft (session-templates/11; `workflow.startQuestion`). Drei sichtbare
 * Knöpfe: „Zur Session wechseln“ (vorgewählt, auch Strg+Enter), „Trotzdem
 * neue starten“ und „Abbrechen“ (auch Esc). Abbrechen lässt alles, wie es
 * ist, und gibt den Fokus dem Knopf zurück, der fragte.
 */
import { computed, nextTick } from 'vue'
import { useMessages } from '../../i18n'
import { sessionStatusWord, titleOf } from '../../status'
import { useSessionsStore } from '../../stores/sessions'
import { useWorkflowStore, type StartQuestion } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import WorkflowDialog from './WorkflowDialog.vue'

const props = defineProps<{ question: StartQuestion }>()

const workflow = useWorkflowStore()
const sessions = useSessionsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.startQuestion)

const ticket = computed(() => workflow.tickets.find(({ path }) => path === props.question.path))
const session = computed(() => sessions.sessions?.find(({ id }) => id === props.question.sessionId))
const id = computed(() => (ticket.value ? `#${ticket.value.number}` : props.question.path))

// Beim Aufbau gemerkt, bevor der Rahmen den Fokus in den Dialog setzt.
const opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
/** Jede Frage wird genau einmal beantwortet; ein spätes `close` des Rahmens zählt nicht mehr. */
let answered = false

function answer(kind: 'open' | 'new' | 'cancel'): void {
  if (answered) return
  answered = true
  workflow.answerStart(kind)
  // Erst wenn der modale Dialog weg ist: Solange er offen ist, nimmt nichts dahinter den Fokus.
  if (kind === 'cancel') void nextTick(() => opener?.isConnected && opener.focus())
}
</script>

<template>
  <WorkflowDialog :title="words.title(id)" @close="answer('cancel')" @submit="answer('open')">
    <p class="start-question-text">{{ words.text(titleOf(session), sessionStatusWord(session?.status)) }}</p>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" @click="answer('cancel')">{{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd></button>
      <button type="button" class="button start-new" @click="answer('new')">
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
