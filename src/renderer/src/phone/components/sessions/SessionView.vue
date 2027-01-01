<script setup lang="ts">
/**
 * Eine Session auf dem Handy: oben Name und Status, darunter Chat, Bildschirm des Terminals oder Verlauf. Der untere Rand sagt,
 * was hier geht: schreiben, entscheiden, Tasten senden oder nur lesen.
 */
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, ref, useTemplateRef, watch } from 'vue'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import type { RemoteRow, RemoteQueued } from '../../../../../shared/remote'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import { provideAgentPlace } from '../../composables/use-agent-draft'
import { useAsked } from '../../composables/use-asked'
import { useChatMenu } from '../../composables/use-chat-menu'
import { useBranches } from '../../composables/use-branches'
import { useChatSeen } from '../../composables/use-chat-seen'
import { useChatScroll } from '../../composables/use-chat-scroll'
import { useIdeaDraft } from '../../composables/use-idea-draft'
import { useOpenProjects } from '../../composables/use-projects'
import { useRefusal } from '../../composables/use-refusal'
import { useSession } from '../../composables/use-session'
import { useSessionWords } from '../../composables/use-session-words'
import type { useTreeStart } from '../../composables/use-tree-start'
import ChatMenu from './ChatMenu.vue'
import ChatSheet from './ChatSheet.vue'
import SessionDock from './SessionDock.vue'
import type { StartProblem } from '../../api/starts'
import type { Continuation, MenuStep } from '../../route'
import { chatWait } from '../../sessions/chat-wait'
import { takesVerdict } from '../../sessions/session-dock'
import DraftView from './DraftView.vue'
import IdeaBars from './IdeaBars.vue'
import NextSession from './NextSession.vue'
import PausedBar from './PausedBar.vue'
import AgentQuestions from '../chat/AgentQuestions.vue'
import RequestCard from '../chat/RequestCard.vue'
import SessionContent from './SessionContent.vue'
import SessionOver from './SessionOver.vue'
import SessionTop from './SessionTop.vue'
import ToEnd from './ToEnd.vue'
import VerdictLine from './VerdictLine.vue'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenView from '../frame/ScreenView.vue'

const props = defineProps<{
  session: RemoteRow
  /** Eine andere Seite liegt darüber. */
  covered?: boolean
  /** Die Sessions der Liste: Ein Chat und seine Zweige führen zueinander. */
  rows?: readonly RemoteRow[] | undefined
  /** Die nächste Session, die wartet. */
  next?: RemoteRow | undefined
  /** Ein Text kam an. Als Funktion statt als Ereignis: Es gilt auch, wenn diese Ansicht dann schon zu ist. */
  delivered: (id: string, text: string) => void
  /** Beginnt einen Chat aus diesem; `true`, sobald es ihn gibt. */
  begin: ReturnType<typeof useTreeStart>
  /** Er beginnt gerade, oder warum es nicht ging. */
  starting: boolean
  unstarted: StartProblem | undefined
}>()
const emit = defineEmits<{
  back: []
  gone: []
  device: []
  continue: [from: Continuation]
  pull: [number: number | undefined, known: RemotePull | undefined]
  next: [row: RemoteRow]
  open: [row: RemoteRow]
  archived: []
  /** Der Grund, warum kein Chat begann, ist gelesen. */
  understood: []
  /** Den gescheiterten Start wiederholen. */
  retry: []
  map: []
}>()
/** Der nicht abgeschickte Text; er überlebt den Wechsel zur Liste. */
const draft = defineModel<string>('draft', { required: true })
/** Mehr zu diesem Chat steht als Blatt darüber. */
const about = defineModel<boolean>('about', { default: false })
/** Das Menü dieses Chats steht darüber. */
const menu = defineModel<MenuStep | undefined>('menu')
/** Die angefangene Antwort auf die offene Frage. */
const reply = defineModel<string>('reply', { required: true })
const t = useRemoteText()
const { online } = useConnection()
const atEnd = ref(true)
const {
  view,
  fresh,
  failed,
  refresh,
  history,
  loading,
  loadEarlier,
  busy,
  refused,
  sending,
  received,
  news,
  swaps,
  awaited,
  handing,
  decided,
  answers,
  ...orders
} = useSession(
  props.session.id,
  () => emit('gone'),
  () => atEnd.value
)

const projects = useOpenProjects()
const wait = computed(() =>
  chatWait({
    ...{ fresh: fresh.value, known: !!view.value, online: online.value, failed: failed.value },
    opening: projects?.opening.value === props.session.project
  })
)
const tree = useBranches(props, view)
const status = computed(() => view.value?.status ?? props.session.status)
const { sending: addressing } = provideAgentPlace(props.session.id)
const locked = computed(() => busy.value || !online.value || props.starting || addressing.value)
const { underway, told } = answers
const asking = useAsked(view, answers)
const { request, requestKey, more, guard } = asking
/** Nach der letzten Antwort hier geht es bei der nächsten Session weiter. */
const upcoming = computed(() => (decided.value && !request.value && !told.value ? props.next : undefined))
/** Die gewählte Antwort auf die offene Anfrage. */
const choice = ref('')
const dock = useTemplateRef<InstanceType<typeof SessionDock>>('dock')
/** Bei einer Idee: der Entwurf statt des Gesprächs. */
const showsDraft = defineModel<boolean>('showsDraft', { default: false })
const idea = useIdeaDraft(() => props.session, { view, shows: showsDraft, locked })
const { complete, linked, shownDraft } = idea
/** Auch einer, den die Zeile des Chats noch nicht nennt. */
const known = computed(() => linked.value ?? dock.value?.work.found)
const { archives, archiveChat, menuShown } = useChatMenu(props, menu, {
  archive: orders.archive,
  archived: () => emit('archived'),
  leads: () => !!known.value || tree.others !== undefined
})
const words = useSessionWords({ view, history, status, complete, told, ...asking })
const { word, heading, question, verdict, spoken } = words
const settled = computed(() => fresh.value && !request.value)
const offersDraft = computed(() => complete.value && !request.value)
/** Unter der letzten Antwort stehen die Daumen. */
const judges = computed(() => !!view.value && settled.value && takesVerdict(props.session.kind, view.value))
/** Steht noch keine Nachricht da, ist der nächste Schritt der Leiste der eigentliche. */
const unwritten = computed(() => !draft.value.trim())
const occupied = computed(() => status.value === 'running' || !!request.value)
const problem = useRefusal(refused)

const scroll = useChatScroll({ atEnd, view, history, news, sending, showsDraft, ...asking })
const { unseen, requestBelow, below, offersEnd, onScroll, toLast, toRequest } = scroll
watch(requestKey, (_now, before) => {
  choice.value = ''
  // Was für die vorige Frage gedacht war, passt nicht zur nächsten.
  if (before) reply.value = ''
})
async function withdraw(message: RemoteQueued['messages'][number]): Promise<void> {
  if (await orders.withdraw(message.id)) dock.value?.regain(message)
}
useChatSeen(props, { view, fresh, status, atEnd, over: [showsDraft, about, menu] })
</script>

<template>
  <ScreenView>
    <template #header>
      <SessionTop
        v-model:shows-draft="showsDraft"
        :session="session"
        :status="status"
        :word="word"
        :question="question"
        :menu="menuShown"
        :view="view"
        :about="about"
        :finished="spoken"
        @back="$emit('back')"
        @about="about = true"
        @menu="menu = 'list'"
      />
    </template>
    <DraftView v-if="shownDraft" :draft="shownDraft" />
    <template v-else>
      <ScreenContent
        ref="scroller"
        class="log"
        :chat="!view?.terminal"
        :fresh="swaps"
        role="log"
        aria-live="off"
        tabindex="0"
        :aria-label="session.title"
        @scroll.passive="onScroll"
      >
        <SessionContent
          :view="view"
          :session="session.id"
          :history="history"
          :loading="loading"
          :provider="session.provider"
          :asked="request"
          :sending="sending"
          :awaited="awaited"
          :received="received"
          :wait="wait"
          :new-from="news?.from"
          @retry="refresh"
          :tree="tree"
          :locked="locked"
          :judges="judges"
          @judge="orders.judge"
          @withdraw="withdraw"
          @resend="orders.resend"
          @earlier="loadEarlier"
          @open="$emit('open', $event)"
          @spot="tree.spot = $event"
        />
        <AgentQuestions :session="session.id" :view="view" :locked="locked" :fresh="fresh" @answered="refresh" />
        <RequestCard
          v-if="request?.kind === 'question'"
          ref="card"
          :key="requestKey"
          v-model="choice"
          :request="request"
          :heading="heading"
          :more="more"
        />
        <UButton v-else-if="offersDraft" class="mt-4" block variant="soft" @click="showsDraft = true">
          {{ t.idea.show }}
        </UButton>
      </ScreenContent>
      <ToEnd v-if="offersEnd" :waits="below" :unseen="unseen" @click="toLast" />
    </template>
    <SessionOver
      :covered="!!(about || menu)"
      :starting="starting"
      :unstarted="unstarted"
      :problem="problem"
      @retry="$emit('retry')"
      @understood="$emit('understood')"
      @read="refused = undefined"
    />
    <template #footer>
      <IdeaBars :idea="idea" :main="unwritten" :busy="occupied" @device="$emit('device')" />
      <PausedBar
        v-if="view?.waiting?.paused"
        :waiting="view.waiting"
        :running="status === 'running'"
        :locked="locked"
        @withdraw="withdraw"
        @go-on="orders.goOn"
      />
      <VerdictLine :words="verdict" />
      <NextSession v-if="upcoming" :row="upcoming" @open="$emit('next', upcoming)" />
      <ChatSheet
        v-if="about"
        :session="session"
        :status="status"
        :word="word"
        :view="view"
        :pull="known?.reference"
        :problem="problem"
        :unlink="orders.unlink"
        :locked="locked"
        :creatable="!!dock?.work.creatable"
        :mapped="tree.others !== undefined"
        @open="$emit('pull', $event.number, $event)"
        @create="((about = false), dock?.work.toggle(true))"
        @map="$emit('map')"
        @events="menu = 'events'"
        @close="about = false"
      />
      <ChatMenu
        v-model="menu"
        :session="session"
        :status="status"
        :view="view"
        :pull="known && (known.reference ?? '')"
        :branches="archives"
        :others="tree.others"
        :problem="problem"
        :rename="orders.rename"
        :set-wake="orders.wake"
        :set-daily="orders.daily"
        :set-events="orders.events"
        :locked="locked"
        @pull="known && $emit('pull', known.number, known.known)"
        @map="$emit('map')"
        @archive="archiveChat"
      />
      <slot />
      <SessionDock
        ref="dock"
        v-model="draft"
        v-model:reply="reply"
        v-model:shows-draft="showsDraft"
        :session="session"
        :view="view"
        :status="status"
        :request="request"
        :request-key="requestKey"
        :choice="choice"
        :sending="handing"
        :locked="locked"
        :fresh="fresh"
        :failed="failed"
        :answering="!!underway"
        :turn="{ more, guard }"
        :below="requestBelow"
        @look="toRequest"
        :orders="orders"
        :delivered="delivered"
        :tree="tree"
        :linked="linked"
        :begin="begin"
        @map="$emit('map')"
        @spot="tree.spot = $event"
        @withdraw="withdraw"
        @device="$emit('device')"
        @continue="$emit('continue', $event)"
      />
    </template>
  </ScreenView>
</template>

<style scoped>
.log {
  overflow-anchor: none;
}
</style>
