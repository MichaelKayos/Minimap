<script setup lang="ts">
/**
 * Eine Session auf dem Handy: oben Name und Status, darunter Chat, Bildschirm des Terminals oder Verlauf. Der untere Rand sagt,
 * was hier geht: schreiben, entscheiden, Tasten senden oder nur lesen.
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import type { RemoteRow, RemoteQueued } from '../../../../../shared/remote'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { useMessages } from '../../../composables/use-i18n'
import { sessionStatusWord } from '../../../sessions/status'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import { useAsked } from '../../composables/use-asked'
import { useArchive } from '../../composables/use-archive'
import { useBranches } from '../../composables/use-branches'
import { useChatScroll } from '../../composables/use-chat-scroll'
import { useIdeaDraft } from '../../composables/use-idea-draft'
import { useSession } from '../../composables/use-session'
import { useSpokenAnswer } from '../../composables/use-spoken-answer'
import { useSessionWords } from '../../composables/use-session-words'
import type { useTreeStart } from '../../composables/use-tree-start'
import ContextDock from './ContextDock.vue'
import HandoverBar from './HandoverBar.vue'
import PublishBar from './PublishBar.vue'
import SessionDock from './SessionDock.vue'
import type { StartProblem } from '../../api/starts'
import type { Continuation } from '../../route'
import { startProblemText } from '../../start/start-choice'
import DraftSwitch from './DraftSwitch.vue'
import DraftView from './DraftView.vue'
import NextSession from './NextSession.vue'
import RequestCard from '../chat/RequestCard.vue'
import SessionContent from './SessionContent.vue'
import SessionHeader from './SessionHeader.vue'
import ToEnd from './ToEnd.vue'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenNote from '../frame/ScreenNote.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import ScreenView from '../frame/ScreenView.vue'

const props = defineProps<{
  session: RemoteRow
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
  map: []
}>()
/** Der nicht abgeschickte Text; er überlebt den Wechsel zur Liste. */
const draft = defineModel<string>('draft', { required: true })
/** Die angefangene Antwort auf die offene Frage. */
const reply = defineModel<string>('reply', { required: true })
const t = useRemoteText()
const messages = useMessages()
const { online } = useConnection()
const atEnd = ref(true)
const {
  view,
  fresh,
  failed,
  refresh,
  archive,
  history,
  loading,
  loadEarlier,
  busy,
  refused,
  sending,
  carried,
  decided,
  ...orders
} = useSession(
  props.session.id,
  () => emit('gone'),
  () => atEnd.value
)

const tree = useBranches(props, view)
const { measuring, archives, archiveChat } = useArchive(props, archive, () => emit('archived'))
const status = computed(() => view.value?.status ?? props.session.status)
const locked = computed(() => busy.value || !online.value || props.starting)
/** Anfragen kommen nacheinander: Nach der Antwort steht die nächste da. */
const { request, requestKey, answered } = useAsked(view, decided)
/** Nach der letzten Antwort hier geht es bei der nächsten Session weiter. */
const upcoming = computed(() => (decided.value && !request.value ? props.next : undefined))
/** Die gewählte Antwort auf die offene Anfrage. */
const choice = ref('')
/** Bei einer Idee: der Entwurf statt des Gesprächs. */
const showsDraft = defineModel<boolean>('showsDraft', { default: false })
const { publication, number, complete, publishes, pull, linked, readPulls, unpublishable, shownDraft, handable } =
  useIdeaDraft(() => props.session, { view, shows: showsDraft, locked })
const { word, heading, question } = useSessionWords({ view, status, complete, request, answered })
/** Steht noch keine Nachricht da, ist der nächste Schritt der Leiste der eigentliche. */
const unwritten = computed(() => !draft.value.trim())
const occupied = computed(() => status.value === 'running' || !!request.value)
const problem = computed(() => {
  if (props.unstarted) return startProblemText(props.unstarted, t.value)
  if (!refused.value || refused.value === 'offline') return undefined
  return { ...t.value.inputRefused, stale: t.value.stale, unconfirmed: t.value.refused }[refused.value]
})

const { unseen, requestBelow, onScroll, toEnd, toRequest } = useChatScroll({
  atEnd,
  view,
  history,
  requestKey,
  sending
})
/** Was unten wartet, wenn man weiter oben liest. */
const below = computed(() => {
  if (requestBelow.value) return sessionStatusWord('needs-you')
  return unseen.value ? t.value.newBelow : messages.value.files.reading.toEnd
})
/** Liegt die offene Anfrage im Bild, ist sie das Ziel, nicht das Ende darunter. */
const offersEnd = computed(() => !atEnd.value && (requestBelow.value || !request.value))
watch(requestKey, (_now, before) => {
  choice.value = ''
  // Was für die vorige Frage gedacht war, passt nicht zur nächsten.
  if (before) reply.value = ''
})
/** Zurückgenommen steht der Text wieder im Feld, vor dem, was dort schon steht. */
async function withdraw({ id, text }: RemoteQueued['messages'][number]): Promise<void> {
  if (await orders.withdraw(id)) draft.value = [text, draft.value].filter((part) => part.trim()).join('\n\n')
}
const finished = useSpokenAnswer(status, history)
watch(showsDraft, async (shown) => {
  if (shown) return
  await nextTick()
  if (request.value) toRequest()
  else toEnd()
})
</script>

<template>
  <ScreenView>
    <template #header>
      <SessionHeader
        :session="session"
        :status="status"
        :word="word"
        :question="question"
        :linked="linked"
        :others="tree.others"
        :archives="archives !== undefined"
        @back="$emit('back')"
        @map="$emit('map')"
        :allows-all="!!view?.allowsAll"
        :context="view?.context"
        :measuring="measuring"
        @measure="measuring = !measuring"
        @pull="(number, known) => $emit('pull', number, known)"
      />
      <span class="visually-hidden" role="status">{{ finished }}</span>
      <DraftSwitch v-if="view?.draft" v-model="showsDraft" />
    </template>
    <DraftView v-if="shownDraft" :draft="shownDraft" />
    <template v-else>
      <ScreenContent
        ref="scroller"
        class="log"
        :chat="!view?.terminal"
        role="log"
        aria-live="off"
        tabindex="0"
        :aria-label="session.title"
        @scroll.passive="onScroll"
      >
        <SessionContent
          :view="view"
          :history="history"
          :loading="loading"
          :provider="session.provider"
          :asked="!!request"
          :sending="sending"
          :failed="failed"
          @retry="refresh"
          :carried="carried"
          :tree="tree"
          :locked="locked"
          @withdraw="withdraw"
          @go-on="orders.goOn"
          @earlier="loadEarlier"
          @open="$emit('open', $event)"
          @spot="tree.spot = $event"
        />
        <RequestCard
          v-if="request"
          ref="card"
          :key="requestKey"
          v-model="choice"
          :request="request"
          :heading="heading"
        />
        <button v-else-if="complete" type="button" class="button show" @click="showsDraft = true">
          {{ t.idea.show }}
        </button>
      </ScreenContent>
      <ToEnd v-if="offersEnd" :waits="requestBelow" :word="below" @click="requestBelow ? toRequest() : toEnd()" />
    </template>
    <template #footer>
      <ScreenNote v-if="starting" role="status">{{ t.starting }}</ScreenNote>
      <ScreenNotice alert :text="problem">
        <button
          type="button"
          class="icon-button"
          :aria-label="t.close"
          @click="((refused = undefined), $emit('understood'))"
        >
          <AppIcon name="close" />
        </button>
      </ScreenNotice>
      <PublishBar
        v-if="publishes"
        :allowed="publication.allowed.value"
        :place="publication.place.value"
        :exists="!!number"
        :running="publication.running.value"
        :problem="publication.problem.value"
        :locked="unpublishable"
        :main="unwritten"
        @publish="publication.publish"
        @load="publication.load"
        @device="$emit('device')"
      />
      <HandoverBar
        v-if="handable"
        :draft="handable"
        :pull="pull"
        :busy="occupied"
        :main="unwritten"
        :changed="readPulls"
        @device="$emit('device')"
      />
      <NextSession v-if="upcoming" :row="upcoming" @open="$emit('next', upcoming)" />
      <ContextDock
        v-if="measuring"
        :context="view?.context"
        :branches="archives"
        :locked="locked || occupied"
        @close="measuring = false"
        @archive="archiveChat"
      />
      <SessionDock
        v-else
        v-model="draft"
        v-model:reply="reply"
        v-model:shows-draft="showsDraft"
        :session="session"
        :view="view"
        :status="status"
        :request="request"
        :request-key="requestKey"
        :choice="choice"
        :sending="sending !== undefined"
        :locked="locked"
        :fresh="fresh"
        :settled="answered"
        :below="requestBelow"
        @look="toRequest"
        :orders="orders"
        :delivered="delivered"
        :tree="tree"
        :begin="begin"
        @spot="tree.spot = $event"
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

.show {
  margin-top: 16px;
}
</style>
