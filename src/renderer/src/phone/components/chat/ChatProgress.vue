<script setup lang="ts">
/** Die eine Zeile am Ende des Verlaufs: was gerade lädt (remote-control/339), sonst was der Agent oder deine Nachricht tut (358). */
import { computed } from 'vue'
import type { RemoteHistory, RemoteView } from '../../../../../shared/remote'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import { comes, type ChatWait } from '../../sessions/chat-wait'
import ChatActivity from './ChatActivity.vue'
import LoadingRow from './LoadingRow.vue'

const props = defineProps<{
  view: RemoteView
  history: RemoteHistory | undefined
  /** Was gerade geladen wird; fehlt, sobald der Stand vom Rechner dasteht. */
  wait: ChatWait | undefined
  /** Deine Nachricht ist unterwegs; `joins`: Sie geht an den laufenden Auftrag oder beginnt einen. */
  sending: boolean
  joins: boolean
  awaited: boolean
  received: boolean
  /** Im Verlauf steht darunter nichts mehr. */
  last: boolean
}>()
defineEmits<{ retry: [] }>()
const t = useRemoteText()
const { online } = useConnection()
const running = computed(() => props.view.status === 'running')
const entry = computed(() => props.history?.entries.at(-1))
/** Dann lädt es im freien Rand des Verlaufs: So verschiebt es nichts. */
const beneath = computed(() => comes(props.wait) && !running.value && props.last)
/** Ob der Agent noch arbeitet, sagt der alte Stand nicht. */
const active = computed(() => !props.wait && (running.value || props.awaited || props.joins))
/** Wo deine Nachricht ist, bis ihr Auftrag beginnt. */
const way = computed(() => {
  if (props.received || props.awaited) return 'starting'
  return online.value ? 'sending' : 'offline'
})
const step = computed(() => {
  if (!running.value) return way.value
  const last = entry.value
  const silent = props.history && (!last || (last.kind === 'message' && last.role === 'user'))
  return silent ? 'thinking' : 'working'
})
</script>

<template>
  <LoadingRow v-if="wait" :class="{ beneath }" :wait="wait" @retry="$emit('retry')" />
  <ChatActivity v-if="active" :step="step" :sending="joins ? way : undefined" :last="entry" :run-ms="view.runMs" />
  <!-- „Arbeitet“ sagt schon der Kopf des Chats an. -->
  <span class="visually-hidden" role="status">{{ sending && received ? t.steps.received : '' }}</span>
</template>

<style scoped>
/* So hoch wie der untere Rand des Verlaufs (`ScreenContent.vue`), ohne eigenen Platz. */
.beneath {
  min-height: 24px;
  margin: 0 0 -24px;
}
</style>
