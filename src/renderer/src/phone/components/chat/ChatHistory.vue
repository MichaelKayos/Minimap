<script setup lang="ts">
/**
 * Der Verlauf einer Session, ob das Handy darin schreibt oder nur liest: deine Aufträge rechts, die Antworten und
 * aufklappbaren Werkzeuge des Agenten links, am Ende, was gerade läuft, wie es endete oder worauf die Session wartet.
 * Der Rechner schickt nur das Ende; Älteres kommt auf Antippen davor.
 */
import { computed } from 'vue'
import type { RemoteHistory, RemoteRow, RemoteView, RemoteQueued } from '../../../../../shared/remote'
import ReadingTools from '../../../components/sessions/ReadingTools.vue'
import WaitingCard from '../../../components/sessions/WaitingCard.vue'
import { useMessages } from '../../../composables/use-i18n'
import { besideRequest, waitingRequest } from '../../../sessions/reading'
import { providerShortName } from '../../../sessions/session-identity'
import type { Attached } from '../../api/sessions'
import { chatRows } from '../../chat/chat-rows'
import { branchesIn, turnAt } from '../../chat/chat-tree'
import type { ChatPlace, Spot } from '../../composables/use-branches'
import { useRemoteText } from '../../composables/use-remote-text'
import BranchOff from './BranchOff.vue'
import BranchRows from './BranchRows.vue'
import ChatActivity from './ChatActivity.vue'
import ChatMessage from './ChatMessage.vue'
import ChatOrigins from './ChatOrigins.vue'
import WaitingMessages from './WaitingMessages.vue'

const props = defineProps<{
  view: RemoteView
  /** Fehlt, solange der Rechner keinen Verlauf lesen konnte. */
  history: RemoteHistory | undefined
  loading: boolean
  provider: string
  /** Eine Anfrage steht schon als Karte darunter, mit Knöpfen am unteren Rand. */
  asked: boolean
  /** Dein Text, solange er unterwegs ist. */
  sending: string | undefined
  /** Was mit ihm geht. */
  carried: Attached
  /** Was an ihm hängt: Zweige, Ursprung und die Stelle, ab der die nächste Nachricht abzweigt. */
  tree: ChatPlace
  /** Ein Auftrag ist unterwegs, oder der Rechner ist nicht erreichbar. */
  locked: boolean
}>()
defineEmits<{
  earlier: []
  open: [row: RemoteRow]
  spot: [spot: Spot]
  withdraw: [message: RemoteQueued['messages'][number]]
  'go-on': []
}>()
const t = useRemoteText()
const messages = useMessages()
const author = computed(() => providerShortName(props.provider, messages.value.providerSettings) || t.value.agent)
const entries = computed(() => props.history?.entries ?? [])
const request = computed(() => (props.asked ? undefined : waitingRequest(props.view, entries.value)))
const running = computed(() => props.view.status === 'running')
const rows = computed(() =>
  chatRows(
    besideRequest(entries.value, request.value),
    props.history?.from,
    running.value || props.asked || !!request.value
  )
)
const placed = computed(() =>
  branchesIn(
    rows.value.map(({ key }) => key),
    props.history?.turns,
    props.tree.branches
  )
)
/** Vor dieser Zeile beginnt das Eigene; ohne bekannte Stelle steht der Ursprung ganz oben. */
const begins = computed(
  () => props.history?.own ?? (props.history?.from === 0 && props.tree.origins.length > 0 ? 0 : -1)
)
const ending = computed(() => {
  const end = props.view.ending
  if (!end || props.sending !== undefined) return undefined
  const words = t.value.ending
  return [words[end.kind], end.reason && words.reason[end.reason]].filter(Boolean).join(' · ')
})
</script>

<template>
  <div class="history">
    <button v-if="history?.from" type="button" class="button earlier" :disabled="loading" @click="$emit('earlier')">
      {{ t.earlier }}
    </button>
    <p v-if="!rows.length && !request && !asked && !running && sending === undefined" class="empty">{{ t.empty }}</p>
    <template v-for="row in rows" :key="row.key">
      <ChatOrigins v-if="row.key === begins" :rows="tree.origins" @open="$emit('open', $event)" />
      <ReadingTools v-if="row.kind === 'tools'" :row="row" />
      <ChatMessage
        v-else-if="row.entry.role === 'user'"
        :text="row.entry.text"
        :images="row.entry.images"
        :files="row.entry.files"
      />
      <ChatMessage v-else :text="row.entry.text" :author="author" :follows="!row.leads" :copyable="row.closes">
        <BranchOff
          v-if="tree.splits"
          :turn="turnAt(history?.turns, row.key)"
          :text="row.entry.text"
          :chosen="tree.spot?.turn"
          @pick="$emit('spot', $event)"
        />
      </ChatMessage>
      <BranchRows
        v-if="placed.after.has(row.key)"
        :rows="placed.after.get(row.key) ?? []"
        @open="$emit('open', $event)"
      />
    </template>
    <BranchRows v-if="placed.rest.length" :rows="placed.rest" @open="$emit('open', $event)" />
    <ChatMessage
      v-if="sending !== undefined"
      :text="sending"
      :images="carried.images.length"
      :files="carried.files.map(({ name }) => name)"
      pending
    />
    <p v-if="ending" class="ending" :class="{ bad: view.ending?.kind !== 'interrupted' }">{{ ending }}</p>
    <ChatActivity v-if="running && sending === undefined" :last="entries.at(-1)" :run-ms="view.runMs" />
    <WaitingCard v-if="request" :request="request" />
    <WaitingMessages
      v-if="view.waiting"
      :waiting="view.waiting"
      :locked="locked"
      @withdraw="$emit('withdraw', $event)"
      @go-on="$emit('go-on')"
    />
  </div>
</template>

<style scoped>
.history {
  --reading-gutter: 0px;

  container-type: inline-size;
}

.earlier {
  display: block;
  margin: 12px auto 0;
}

.ending {
  margin: 14px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
}

.history :deep(.tools) {
  margin-top: 6px;
}

.history :deep(.tools + .message) {
  margin-top: 4px;
}

/* Fingerbreit wie die Knöpfe (`phone.css`), der Pfeil an der Textkante. */
.history :deep(summary.tool) {
  min-height: 44px;
  margin-left: 0;
  box-sizing: border-box;
}
</style>
