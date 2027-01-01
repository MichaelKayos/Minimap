<script setup lang="ts">
/** Was es in einer Session zu lesen gibt: den Bildschirm ihres Terminals oder den Verlauf. */
import type {
  RemoteHistory,
  RemoteLapsed,
  RemoteQueued,
  RemoteRequest,
  RemoteRow,
  RemoteView
} from '../../../../../shared/remote'
import type { Message } from '../../api/sessions'
import type { ChatPlace, Spot } from '../../composables/use-branches'
import { comes, type ChatWait } from '../../sessions/chat-wait'
import ChatHistory from '../chat/ChatHistory.vue'
import LoadingRow from '../chat/LoadingRow.vue'
import LoadingShape from '../ui/LoadingShape.vue'
import TerminalScreen from './TerminalScreen.vue'

defineProps<{
  /** Fehlt, bis die Session geladen ist. */
  view: RemoteView | undefined
  /** Die Kennung der Session. */
  session: string
  /** Was gerade geladen wird; fehlt, sobald der Stand vom Rechner dasteht. */
  wait: ChatWait | undefined
  /** Ab diesem Eintrag ist alles neu seit dem letzten Blick. */
  newFrom: number | undefined
  history: RemoteHistory | undefined
  /** Älteres ist unterwegs. */
  loading: boolean
  provider: RemoteRow['provider']
  /** Die offene Anfrage. */
  asked: RemoteRequest | undefined
  /** Die eigene Nachricht, solange sie unterwegs ist. */
  sending: Message | undefined
  /** Sie steht im Verlauf, ihr Auftrag hat aber noch nicht begonnen. */
  awaited: boolean
  /** Sie ist am Rechner, und ihr Agent startet. */
  received: boolean
  tree: ChatPlace
  locked: boolean
  /** Die letzte Antwort lässt sich mit einem Daumen beantworten. */
  judges: boolean
}>()
defineEmits<{
  earlier: []
  retry: []
  open: [row: RemoteRow]
  spot: [spot: Spot]
  withdraw: [message: RemoteQueued['messages'][number]]
  resend: [message: RemoteLapsed]
  judge: [text: string]
}>()
</script>

<template>
  <!-- Unten, wo die neueste Nachricht erscheinen wird. -->
  <div v-if="!view" class="flex min-h-full flex-col justify-end">
    <LoadingShape v-if="comes(wait)" class="comes" form="chat" />
    <LoadingRow v-if="wait" :wait="wait" @retry="$emit('retry')" />
  </div>
  <TerminalScreen v-else-if="view.terminal" :frame="view.terminal" />
  <ChatHistory
    v-else
    :view="view"
    :session="session"
    :history="history"
    :loading="loading"
    :provider="provider"
    :asked="asked"
    :sending="sending"
    :awaited="awaited"
    :received="received"
    :wait="wait"
    :new-from="newFrom"
    @retry="$emit('retry')"
    :tree="tree"
    :locked="locked"
    :judges="judges"
    @judge="$emit('judge', $event)"
    @withdraw="$emit('withdraw', $event)"
    @resend="$emit('resend', $event)"
    @earlier="$emit('earlier')"
    @open="$emit('open', $event)"
    @spot="$emit('spot', $event)"
  />
</template>

<style scoped>
/* Wie die Zeile darunter erst nach einem Augenblick. */
.comes {
  animation: appear 0.2s 0.25s both;
}

@keyframes appear {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .comes {
    animation-duration: 0.01ms;
  }
}
</style>
