<script setup lang="ts">
/**
 * Der untere Rand einer Session: was dieses Handy hier darf (`dockOf`), also schreiben, eine Anfrage beantworten, das
 * Terminal bedienen oder nur lesen. Steht der Entwurf einer Idee da, führt er zur offenen Anfrage.
 */
import { computed, ref } from 'vue'
import { MESSAGE_LIMIT, type RemoteRequest, type RemoteRow, type RemoteView } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import { useImages } from '../../composables/use-images'
import type { ChatPlace } from '../../composables/use-branches'
import type { useTreeStart } from '../../composables/use-tree-start'
import { answerKey } from '../../composables/use-drafts'
import type { useSession } from '../../composables/use-session'
import type { Continuation } from '../../route'
import { dockOf, readOnlyReason } from '../../sessions/session-dock'
import ComposeDock from './ComposeDock.vue'
import ConfirmDock from './ConfirmDock.vue'
import DecisionDock from './DecisionDock.vue'
import ReadOnlyDock from './ReadOnlyDock.vue'
import TerminalDock from './TerminalDock.vue'
import ScreenDock from '../frame/ScreenDock.vue'

const props = defineProps<{
  session: RemoteRow
  /** Fehlt, bis der Chat geladen ist. */
  view: RemoteView | undefined
  status: RemoteRow['status']
  /** Die Anfrage, die gerade zu beantworten ist. */
  request: RemoteRequest | undefined
  requestKey: string
  /** Die gewählte Antwort auf sie. */
  choice: string
  /** Eine Nachricht ist unterwegs und steht schon im Verlauf. */
  sending: boolean
  locked: boolean
  /** Der gezeigte Stand kommt vom Rechner, nicht aus dem Gedächtnis der Seite. */
  fresh: boolean
  /** Die Anfrage ist schon beantwortet; sie steht nur da, bis die nächste kommt. */
  settled: boolean
  /** Die Anfrage steht unterhalb des Bildes: Erst ansehen, dann entscheiden. */
  below: boolean
  /** Was sich an die Session schicken lässt. */
  orders: Pick<
    ReturnType<typeof useSession>,
    'prompt' | 'decide' | 'reply' | 'allowAll' | 'interrupt' | 'press' | 'type'
  >
  /** Ein Text kam an. Als Funktion statt als Ereignis: Es gilt auch, wenn diese Ansicht dann schon zu ist. */
  delivered: (id: string, text: string) => void
  tree: ChatPlace
  /** Beginnt einen Chat aus diesem. */
  begin: ReturnType<typeof useTreeStart>
}>()
const emit = defineEmits<{ device: []; continue: [from: Continuation]; look: []; spot: [spot: undefined] }>()
/** Der nicht abgeschickte Text. */
const draft = defineModel<string>({ required: true })
/** Die eigene Antwort auf die offene Frage; ein angefangener Auftrag bleibt daneben stehen. */
const reply = defineModel<string>('reply', { required: true })
const showsDraft = defineModel<boolean>('showsDraft', { required: true })
const t = useRemoteText()
const messages = useMessages()
const { online } = useConnection()

const dock = computed(() => {
  if (props.settled) return 'decision'
  return props.view && dockOf(props.session.kind, props.view)
})
/** Antworten gelten nur dem, was gerade wirklich offen ist. */
const held = computed(() => props.locked || !props.fresh || props.settled)
const readOnly = computed(() => readOnlyReason(dock.value))
const place = computed(() => props.view?.place ?? props.session.place)
/** Das Eingabefeld steht schon da, während der Chat noch lädt; sonst spränge er danach nach oben. */
const composes = computed(() => {
  const { kind, closed } = props.session
  return dock.value === 'compose' || (!props.view && kind === 'native' && !closed && props.status !== 'needs-you')
})
const composer = computed(() => ({
  text: props.sending ? '' : draft.value,
  writable: props.fresh && !!(props.view?.writable || props.view?.queues),
  interruptible: !!props.view?.runId,
  allowsAll: props.view?.allowsAll
}))
const images = useImages(
  () => props.session.id,
  () => props.view?.images
)
const toRequest = computed(() => (props.request?.kind === 'question' ? t.value.reply : t.value.toRequest))
/** Die gewählte Antwort und der eigene Text gehen zusammen ab. */
const answer = computed(() => [props.choice, reply.value.trim()].filter(Boolean).join('\n\n'))
const answered = computed(() => !!answer.value && answer.value.length <= MESSAGE_LIMIT)
/** Das Projekt, in dem ein neuer Chat weiterführt, was man hier nur liest. */
const continueIn = computed(() => props.view?.continueIn)

/** „Alles erlauben“ fragt hier nach wie an einer Anfrage. */
const confirming = ref(false)
function setAllowAll(on: boolean): void {
  confirming.value = on
  if (!on) void props.orders.allowAll(false)
}
async function allowAll(): Promise<void> {
  await props.orders.allowAll(true)
  confirming.value = false
}

function continueChat(): void {
  if (continueIn.value) emit('continue', { projectId: continueIn.value })
}
function interrupt(): void {
  if (props.view?.runId) void props.orders.interrupt(props.view.runId)
}
function sendMessage(): Promise<void> {
  const { id } = props.session
  const { list, files, clear } = images
  return sendDraft(async (text) => {
    const sent = await props.orders.prompt(text, { images: list, files })
    if (sent) clear(id)
    return sent
  })
}
/** Die Nachricht beginnt einen eigenen Chat, am Ende oder ab der gewählten Antwort; dieser bleibt, wie er ist. */
async function branchOff(): Promise<void> {
  const { id } = props.session
  const text = draft.value
  const { list, files, clear } = images
  const turn = props.tree.spot?.turn
  const branches = [{ session: id, ...(turn !== undefined && { turn }) }]
  if (!(await props.begin(props.session, { branches, prompt: text.trim(), images: list, files }))) return
  clear(id)
  props.delivered(id, text)
}
async function sendReply(): Promise<void> {
  const text = reply.value
  if (props.request && (await props.orders.reply(props.request, answer.value))) {
    props.delivered(answerKey(props.session.id), text)
  }
}
async function sendDraft(send: (text: string) => Promise<boolean>): Promise<void> {
  const text = draft.value
  if (!(await send(text))) return
  props.delivered(props.session.id, text)
  showsDraft.value = false
}
</script>

<template>
  <ScreenDock v-if="showsDraft && request" choice>
    <button type="button" class="button primary" @click="showsDraft = false">{{ toRequest }}</button>
  </ScreenDock>
  <ScreenDock v-else-if="dock === 'decision' && request && below" choice>
    <button type="button" class="button primary" @click="$emit('look')">{{ t.toRequest }}</button>
  </ScreenDock>
  <DecisionDock
    v-else-if="dock === 'decision' && request"
    :key="requestKey"
    :request="request"
    v-model:answer="reply"
    :answered="answered"
    :allowable="view?.allowsAll === false"
    :interruptible="!!view?.runId"
    @interrupt="interrupt"
    :locked="held"
    @decide="orders.decide(request, $event)"
    @allow-all="orders.allowAll(true)"
    @reply="sendReply"
  />
  <TerminalDock
    v-else-if="dock === 'terminal' && view"
    v-model="draft"
    :view="view"
    :locked="held"
    @press="orders.press"
    @type="sendDraft(orders.type)"
    @send="sendDraft((text) => orders.prompt(text))"
  />
  <ConfirmDock
    v-else-if="composes && confirming"
    :question="t.confirmAll"
    :action="messages.nativeDecision.all"
    :locked="locked"
    @confirm="allowAll"
    @cancel="confirming = false"
  />
  <ComposeDock
    v-else-if="composes"
    :model-value="composer.text"
    :writable="composer.writable"
    :running="status === 'running'"
    :queues="!!view?.queues"
    :interruptible="composer.interruptible"
    :allows-all="composer.allowsAll"
    :images="images"
    :locked="locked"
    :splits="tree.splits"
    :spot="tree.spot?.text"
    @send="tree.spot ? branchOff() : sendMessage()"
    @branch="branchOff"
    @end="$emit('spot', undefined)"
    @update:model-value="draft = $event"
    @interrupt="interrupt"
    @allow-all="setAllowAll"
  />
  <ReadOnlyDock
    v-else-if="readOnly"
    :reason="readOnly"
    :place="place"
    :continuable="!!continueIn"
    :locked="!online"
    @device="$emit('device')"
    @continue="continueChat"
  />
</template>
