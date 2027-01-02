<script setup lang="ts">
/**
 * Der untere Rand einer Session: was dieses Handy hier darf (`dockOf`), also schreiben, eine Anfrage beantworten, das
 * Terminal bedienen oder nur lesen. Steht der Entwurf einer Idee da, führt er zur offenen Anfrage.
 */
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import {
  MESSAGE_LIMIT,
  type RemoteQueued,
  type RemoteRequest,
  type RemoteRow,
  type RemoteView
} from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import { useRegain } from '../../composables/use-agent-draft'
import { useHalt } from '../../composables/use-halt'
import { useAllowAll } from '../../composables/use-allow-all'
import { useSentDraft } from '../../composables/use-drafts'
import { useImages } from '../../composables/use-images'
import type { ChatPlace } from '../../composables/use-branches'
import { useWork, type LinkedPull } from '../../composables/use-work'
import type { useTreeStart } from '../../composables/use-tree-start'
import { answerKey } from '../../composer/composer-places'
import type { useSession } from '../../composables/use-session'
import type { Continuation } from '../../route'
import { dockOf, readOnlyReason } from '../../sessions/session-dock'
import ConfirmDock from './ConfirmDock.vue'
import DecisionDock from './DecisionDock.vue'
import HaltDock from './HaltDock.vue'
import ReadOnlyDock from './ReadOnlyDock.vue'
import TerminalDock from './TerminalDock.vue'
import WriteDock from './WriteDock.vue'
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
  /** Der Stand ließ sich nicht laden. */
  failed: boolean
  /** Eine Antwort auf die Anfrage ist unterwegs; bis zur Zusage bleibt sie stehen. */
  answering: boolean
  /** Wie viele hinter ihr warten, und wie lange sie noch keinen Tipper annimmt. */
  turn: { more: number; guard: () => number }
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
  /** Der offene Pull Request, zu dem der Chat gehört. */
  linked: LinkedPull | undefined
  /** Beginnt einen Chat aus diesem. */
  begin: ReturnType<typeof useTreeStart>
}>()
const emit = defineEmits<{
  device: []
  continue: [from: Continuation]
  look: []
  map: []
  spot: [spot: undefined]
  withdraw: [message: RemoteQueued['messages'][number]]
}>()
/** Der nicht abgeschickte Text. */
const draft = defineModel<string>({ required: true })
/** Die eigene Antwort auf die offene Frage; ein angefangener Auftrag bleibt daneben stehen. */
const reply = defineModel<string>('reply', { required: true })
const showsDraft = defineModel<boolean>('showsDraft', { required: true })
const t = useRemoteText()
const messages = useMessages()
const { online } = useConnection()

const dock = computed(() => {
  if (props.answering) return 'decision'
  return props.view && dockOf(props.session.kind, props.view)
})
/** Die Anfrage, die hier zu entscheiden ist. */
const pending = computed(() => (dock.value === 'decision' ? props.request : undefined))
/** Der Stand, solange hier ein Terminal zu bedienen ist. */
const terminal = computed(() => (dock.value === 'terminal' ? props.view : undefined))
/** Antworten gelten nur dem, was gerade wirklich offen ist. */
const held = computed(() => props.locked || !props.fresh)
const readOnly = computed(() => readOnlyReason(dock.value))
const haltable = computed(() => props.session.kind === 'native' && !props.view?.closed && !!props.view?.runId)
/** Das Eingabefeld steht schon da, während der Chat noch lädt; sonst spränge er danach nach oben. */
const composes = computed(() => {
  const { kind, closed } = props.session
  return dock.value === 'compose' || (!props.view && kind === 'native' && !closed && props.status !== 'needs-you')
})
const images = useImages(
  () => props.session.id,
  () => props.view?.images,
  () => props.sending,
  () => ({ session: props.session.id })
)
const regain = useRegain(draft, images.mentions)
const { field, leaves } = useSentDraft(draft, () => props.sending)
const toRequest = computed(() => (props.request?.kind === 'question' ? t.value.reply : t.value.toRequest))
/** Die gewählte Antwort und der eigene Text gehen zusammen ab. */
const answer = computed(() => [props.choice, reply.value.trim()].filter(Boolean).join('\n\n'))
const answered = computed(() => !!answer.value && answer.value.length <= MESSAGE_LIMIT)

const work = useWork(props)
defineExpose({ work, regain })

const { confirming, choose: setAllowAll, allow: allowAll } = useAllowAll((on) => props.orders.allowAll(on))

/** Beginnt im selben Projekt einen neuen Chat, der weiterführt, was man hier nur liest. */
function continueChat(): void {
  const projectId = props.view?.continueIn
  if (projectId) emit('continue', { projectId })
}
const { halting, halt, confirm, cancel } = useHalt(() => props.view, props.orders.interrupt)
const submit = (): Promise<void> => (props.tree.spot ? branchOff() : sendMessage())
const sendMessage = (): Promise<void> =>
  sendDraft((text) => images.handOver((attached, lost) => props.orders.prompt(text, attached, lost)))
/** Die Nachricht beginnt einen eigenen Chat ab der gewählten Antwort; dieser bleibt, wie er ist. */
async function branchOff(): Promise<void> {
  const { id } = props.session
  const text = draft.value
  const turn = props.tree.spot?.turn
  const branches = [{ session: id, ...(turn !== undefined && { turn }) }]
  const order = { branches, prompt: text.trim() }
  if (await images.handOver((attached) => props.begin(props.session, { ...order, ...attached })))
    props.delivered(id, text)
}
async function sendReply(): Promise<void> {
  const text = reply.value
  if (!props.request || !(await props.orders.reply(props.request, answer.value))) return
  props.delivered(answerKey(props.session.id), text)
}
async function sendDraft(send: (text: string) => Promise<boolean>): Promise<void> {
  const text = draft.value
  leaves(text)
  if (!(await send(text))) return
  props.delivered(props.session.id, text)
  showsDraft.value = false
}
</script>

<template>
  <HaltDock
    v-if="halting"
    :message="halting"
    :locked="locked"
    @confirm="confirm"
    @cancel="cancel"
    @withdraw="$emit('withdraw', halting)"
  />
  <ScreenDock v-else-if="showsDraft && request" choice>
    <UButton @click="showsDraft = false">{{ toRequest }}</UButton>
  </ScreenDock>
  <ScreenDock v-else-if="pending && below" choice>
    <UButton @click="$emit('look')">{{ t.toRequest }}</UButton>
  </ScreenDock>
  <DecisionDock
    v-else-if="pending"
    :key="requestKey"
    :request="pending"
    v-model:answer="reply"
    :answered="answered"
    :allowable="view?.allowsAll === false"
    :interruptible="!!view?.runId"
    @interrupt="halt"
    v-bind="turn"
    :locked="held"
    @decide="orders.decide(pending, $event)"
    @allow-all="orders.allowAll(true, pending)"
    @reply="sendReply"
  />
  <TerminalDock
    v-else-if="terminal"
    v-model="draft"
    :view="terminal"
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
  <WriteDock
    v-else-if="composes"
    v-model="field"
    :view="view"
    :running="status === 'running'"
    :fresh="fresh"
    :loads="!fresh && !failed"
    :locked="locked"
    :images="images"
    :work="work"
    :tree="tree"
    @send="submit"
    @map="$emit('map')"
    @end="$emit('spot', undefined)"
    @interrupt="halt"
    @allow-all="setAllowAll"
  />
  <ReadOnlyDock
    v-else-if="readOnly"
    :reason="readOnly"
    :text="draft"
    :project="session.project"
    :place="view?.place ?? session.place"
    :continuable="!!view?.continueIn"
    :locked="!online"
    :interruptible="haltable"
    @interrupt="halt"
    @device="$emit('device')"
    @continue="continueChat"
  />
</template>
