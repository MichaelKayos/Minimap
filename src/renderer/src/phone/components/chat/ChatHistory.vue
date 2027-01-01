<script setup lang="ts">
/**
 * Der Verlauf einer Session, ob das Handy darin schreibt oder nur liest: deine Aufträge rechts, die Antworten und
 * aufklappbaren Werkzeuge des Agenten links, am Ende, was gerade läuft, wie es endete oder worauf die Session wartet.
 * Der Rechner schickt nur das Ende; Älteres kommt auf Antippen davor.
 */
import { MessageCircle } from '@lucide/vue'
import { computed } from 'vue'
import type {
  RemoteHistory,
  RemoteRow,
  RemoteRequest,
  RemoteView,
  RemoteLapsed,
  RemoteQueued
} from '../../../../../shared/remote'
import WaitingCard from '../../../components/sessions/WaitingCard.vue'
import { useMessages } from '../../../composables/use-i18n'
import { besideRequest, waitingRequest } from '../../../sessions/reading'
import { providerShortName } from '../../../sessions/session-identity'
import type { Message } from '../../api/sessions'
import { chatRows } from '../../chat/chat-rows'
import { branchesIn, turnAt } from '../../chat/chat-tree'
import { marksIn, pagesIn } from '../../chat/chat-pages'
import { comes, type ChatWait } from '../../sessions/chat-wait'
import type { ChatPlace, Spot } from '../../composables/use-branches'
import { provideReferences } from '../../composables/use-references'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import BranchRows from './BranchRows.vue'
import ChatActivity from './ChatActivity.vue'
import ChatMessage from './ChatMessage.vue'
import ChatOrigins from './ChatOrigins.vue'
import EarlierRows from './EarlierRows.vue'
import ViewEmpty from '../ui/ViewEmpty.vue'
import HistoryEnding from './HistoryEnding.vue'
import HistoryRow from './HistoryRow.vue'
import LapsedMessages from './LapsedMessages.vue'
import LoadingRow from './LoadingRow.vue'
import WaitingMessages from './WaitingMessages.vue'
import RowTail from './RowTail.vue'

const props = defineProps<{
  view: RemoteView
  /** Die Kennung des Chats. */
  session: string
  /** Fehlt, solange der Rechner keinen Verlauf lesen konnte. */
  history: RemoteHistory | undefined
  loading: boolean
  provider: string
  /** Die offene Anfrage; eine Frage steht als Karte darunter, eine Freigabe am unteren Rand. */
  asked: RemoteRequest | undefined
  /** Deine Nachricht, solange sie unterwegs ist. */
  sending: Message | undefined
  /** Sie steht schon im Verlauf, aber der Rechner hat ihren Auftrag noch nicht als begonnen gemeldet. */
  awaited: boolean
  /** Sie ist am Rechner, und ihr Agent startet. */
  received: boolean
  /** Was gerade geladen wird; fehlt, sobald der Stand vom Rechner dasteht. */
  wait: ChatWait | undefined
  /** Ab diesem Eintrag ist alles neu seit dem letzten Blick (remote-control/357). */
  newFrom: number | undefined
  /** Was an ihm hängt: Zweige, Ursprung und die Stelle, ab der die nächste Nachricht abzweigt. */
  tree: ChatPlace
  /** Ein Auftrag ist unterwegs, oder der Rechner ist nicht erreichbar. */
  locked: boolean
  /** Unter der letzten Antwort stehen die Daumen. */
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
const t = useRemoteText()
const messages = useMessages()
const { online } = useConnection()
provideReferences(computed(() => props.history?.links ?? {}))
const author = computed(() => providerShortName(props.provider, messages.value.providerSettings) || t.value.agent)
const entries = computed(() => props.history?.entries ?? [])
const request = computed(() => (props.asked ? undefined : waitingRequest(props.view, entries.value)))
const running = computed(() => props.view.status === 'running')
/** Wartet sie auf das Ende des Laufs, steht sie gleich bei den wartenden. */
const queued = computed(() => (props.view.queues ? props.sending : undefined))
const joins = computed(() => (queued.value ? undefined : props.sending))
/** Eine, die gerade noch einmal hinausgeht, steht schon an ihrem neuen Platz. */
const lapsed = computed(() => (props.view.lapsed ?? []).filter(({ id }) => id !== props.sending?.request))
/** Steht an der Stelle der Statuszeile das Laden, oder ohne sie im Rand darunter: So verschiebt es nichts. */
const beneath = computed(() => comes(props.wait) && !running.value)
/** Ob der Agent noch arbeitet, sagt der alte Stand nicht. */
const active = computed(() => !props.wait && (running.value || props.awaited || !!joins.value))
const step = computed(() => {
  const last = entries.value.at(-1)
  if (running.value) return last && !(last.kind === 'message' && last.role === 'user') ? 'working' : 'thinking'
  if (!online.value) return 'offline'
  return props.received || props.awaited ? 'starting' : 'sending'
})
const rows = computed(() => {
  const { from, waits = [] } = props.history ?? {}
  const beside = besideRequest(entries.value, request.value)
  const open = running.value || !!props.asked || !!request.value
  // Worauf die Freigabe wartet, steht schon an ihr.
  const asked = new Set(props.asked && waits.map((at) => entries.value[at - (from ?? 0)]))
  return chatRows(
    beside.filter((entry) => !asked.has(entry)),
    from,
    open
  )
})
const empty = computed(
  () =>
    !props.wait && !rows.value.length && !request.value && !props.asked && !running.value && props.sending === undefined
)
/** Die Nachricht, an der der Agent gerade schreibt: die letzte Zeile, solange er arbeitet. */
const growing = computed(() => (running.value ? rows.value.at(-1)?.key : undefined))
/** Die Antwort, unter der die Daumen stehen: die neueste, solange keine eigene Nachricht auf sie folgt. */
const judged = computed(() => {
  if (!props.judges || props.sending) return undefined
  const last = rows.value.findLast(({ kind }) => kind === 'message')
  return last?.kind === 'message' && last.closes ? last.key : undefined
})
const placed = computed(() =>
  branchesIn(
    rows.value.map(({ key }) => key),
    props.history?.turns,
    props.tree.branches
  )
)
const cards = computed(() =>
  pagesIn(
    rows.value.map(({ key }) => key),
    props.history?.pages
  )
)
const marks = computed(() => marksIn(rows.value, props.history?.made))
/** Der Auftrag, unter dem der Rechner die Bilder einer Nachricht zeigen kann. */
const pictured = computed(
  () => new Map(props.history?.pictures?.map(({ at, turn }) => [at, { session: props.session, turn }]))
)
/** Vor dieser Zeile beginnt das Eigene; ohne bekannte Stelle steht der Ursprung ganz oben. */
const begins = computed(
  () => props.history?.own ?? (props.history?.from === 0 && props.tree.origins.length > 0 ? 0 : -1)
)
/** Von wo eine Antwort abzweigt, wo das geht. */
const splitsAt = (key: number) =>
  props.tree.splits ? { turn: turnAt(props.history?.turns, key), chosen: props.tree.spot?.turn } : undefined
/** Es kommt gerade nichts nach: Dann steht am Ende, wie der letzte Lauf ausging. */
const settled = computed(() => props.sending === undefined && !props.awaited)
/** Vor dieser Zeile steht „Neu“. */
const newAt = computed(() => {
  const from = props.newFrom
  return from === undefined ? undefined : rows.value.find(({ key }) => key >= from)?.key
})
</script>

<template>
  <div class="history">
    <EarlierRows v-if="history?.from" :loading="loading" @click="$emit('earlier')" />
    <ViewEmpty v-if="empty" :icon="MessageCircle" :title="t.empty" />
    <template v-for="row in rows" :key="row.key">
      <p v-if="row.key === newAt" data-news class="news">{{ t.news }}</p>
      <ChatOrigins v-if="row.key === begins" :rows="tree.origins" @open="$emit('open', $event)" />
      <HistoryRow
        :row="row"
        :author="author"
        :sent="pictured.get(row.key)"
        :grows="row.key === growing"
        :splits="splitsAt(row.key)"
        :pages="marks.under.get(row.key)"
        :judged="row.key === judged"
        :locked="locked"
        @spot="$emit('spot', $event)"
        @judge="$emit('judge', $event)"
      />
      <RowTail
        :branches="placed.after.get(row.key)"
        :cards="cards.get(row.key)"
        :pages="marks.loose.get(row.key)"
        :place="row.key"
        @open="$emit('open', $event)"
      />
    </template>
    <ChatMessage
      v-if="joins"
      :text="joins.text"
      :images="joins.images.length"
      :previews="joins.images"
      :files="joins.files.map(({ name }) => name)"
      :mentions="joins.mentions"
      pending
    />
    <BranchRows v-if="placed.rest.length" :rows="placed.rest" @open="$emit('open', $event)" />
    <HistoryEnding v-if="settled" :view="view" />
    <LoadingRow v-if="wait" :class="{ beneath }" :wait="wait" @retry="$emit('retry')" />
    <ChatActivity v-if="active" :step="step" :sending="!!joins" :last="entries.at(-1)" :run-ms="view.runMs" />
    <!-- „Arbeitet“ sagt schon der Kopf des Chats an. -->
    <span class="visually-hidden" role="status">{{ sending && received ? t.received : '' }}</span>
    <WaitingCard v-if="request" :request="request" />
    <LapsedMessages
      v-if="lapsed.length"
      :messages="lapsed"
      :locked="locked"
      @resend="$emit('resend', $event)"
      @withdraw="$emit('withdraw', $event)"
    />
    <WaitingMessages
      v-if="view.waiting || queued"
      :waiting="view.waiting"
      :sending="queued"
      :locked="locked"
      @withdraw="$emit('withdraw', $event)"
    />
  </div>
</template>

<style scoped>
.history {
  --reading-gutter: 0px;

  container-type: inline-size;
}

/* So hoch wie der untere Rand des Verlaufs (`ScreenContent.vue`), ohne eigenen Platz. */
.history > .beneath {
  min-height: 24px;
  margin: 0 0 -24px;
}

/* Eine ruhige Trennung mit Wort; sie gehört zu dem, was darunter steht. */
.news {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 18px 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
}

.news::before,
.news::after {
  flex: 1;
  height: 1px;
  background: var(--line);
  content: '';
}

.history :deep(.tools) {
  margin-top: 6px;
}

/* Rechts unter der eigenen Nachricht steht ihr Kopierknopf und ragt in die nächste Zeile (remote-control/234). */
.history :deep(.own + .tools .tool),
.history :deep(.own + .activity) {
  max-width: calc(100% - 44px);
  box-sizing: border-box;
}

.history :deep(.tools + .message) {
  margin-top: 4px;
}

/* Auf dem Handy reicht dem Kopieren sein Zeichen: So passt die Zeile auch mit drei Knöpfen daneben und springt nicht, wenn sie fehlen. */
@container (max-width: 430px) {
  .history :deep(.more .copy) {
    justify-content: center;
    min-width: 44px;
    padding: 0;
  }

  .history :deep(.verdict) {
    gap: 2px;
  }

  .history :deep(.more .copy .word) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}

/* Fingerbreit wie die Knöpfe (`phone.css`), der Pfeil an der Textkante; ohne Ziel genauso hoch. */
.history :deep(.tool) {
  align-items: center;
  min-height: 44px;
  margin-left: 0;
  box-sizing: border-box;
}
</style>
