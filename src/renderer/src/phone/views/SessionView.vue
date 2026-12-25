<script setup lang="ts">
/**
 * Eine Session auf dem Handy: oben Name und Status, darunter Chat, Bildschirm des Terminals oder Verlauf. Der untere Rand sagt,
 * was hier geht: schreiben, entscheiden, Tasten senden oder nur lesen.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import AppIcon from '../../components/ui/AppIcon.vue'
import NativeProviderMark from '../../components/sessions/NativeProviderMark.vue'
import { useMessages } from '../../composables/use-i18n'
import { isAtEnd } from '../../sessions/reading'
import { sessionStatusWord, statusClass } from '../../sessions/status'
import { useConnection } from '../composables/use-connection'
import { useRemoteText } from '../composables/use-remote-text'
import { useSession } from '../composables/use-session'
import ComposeDock from '../docks/ComposeDock.vue'
import DecisionDock from '../docks/DecisionDock.vue'
import ReadOnlyDock from '../docks/ReadOnlyDock.vue'
import TerminalDock from '../docks/TerminalDock.vue'
import type { Continuation } from '../route'
import { dockOf, readOnlyReason } from '../session-dock'
import ChatHistory from './ChatHistory.vue'
import RequestCard from './RequestCard.vue'
import SessionHistory from './SessionHistory.vue'
import TerminalScreen from './TerminalScreen.vue'
import ViewHeader from './ViewHeader.vue'

const props = defineProps<{
  session: RemoteRow
  /** Ein Text kam an. Als Funktion statt als Ereignis: Es gilt auch, wenn diese Ansicht dann schon zu ist. */
  delivered: (id: string, text: string) => void
}>()
const emit = defineEmits<{ back: []; gone: []; device: []; continue: [from: Continuation] }>()
/** Der nicht abgeschickte Text; er überlebt den Wechsel zur Liste. */
const draft = defineModel<string>('draft', { required: true })
const t = useRemoteText()
const messages = useMessages()
const { online } = useConnection()
const atEnd = ref(true)
const { view, history, loading, loadEarlier, busy, refused, prompt, decide, reply, interrupt, press, type } =
  useSession(
    props.session.id,
    () => emit('gone'),
    () => atEnd.value
  )

const status = computed(() => view.value?.status ?? props.session.status)
const dock = computed(() => view.value && dockOf(props.session.kind, view.value))
const readOnly = computed(() => readOnlyReason(dock.value))
const place = computed(() => view.value?.place ?? props.session.place)
/** Ein Chat, den der Rechner bedient. Alles andere liest das Handy nur, als Verlauf. */
const writes = computed(() => props.session.kind === 'native' && !view.value?.closed)
const locked = computed(() => busy.value || !online.value)
/** Anfragen kommen nacheinander: Nach der Antwort steht die nächste da. */
const request = computed(() => (view.value?.control ? view.value.requests?.[0] : undefined))
const requestKey = computed(() => (request.value ? request.value.requestId + ' ' + request.value.actionId : ''))
const answer = ref('')
const problem = computed(() => {
  if (!refused.value || refused.value === 'offline') return undefined
  return { ...t.value.inputRefused, stale: t.value.stale, unconfirmed: t.value.refused }[refused.value]
})

const scroller = useTemplateRef<HTMLElement>('scroller')
const card = useTemplateRef<{ $el: HTMLElement }>('card')
function onScroll(): void {
  if (scroller.value) atEnd.value = isAtEnd(scroller.value)
}
function toEnd(): void {
  if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
}
// Wer unten liest, folgt dem Ende. Eine neue Anfrage liest man von oben: zuerst, was der Agent tun will.
watch(view, async (now, before) => {
  const follows = !before || atEnd.value
  await nextTick()
  if (!now?.terminal && follows) toEnd()
})
// Älteres kommt oben dazu: Was man gerade liest, bleibt an seiner Stelle.
watch(history, async (now, before) => {
  const box = scroller.value
  if (!box || !now || !before || now.from >= before.from) return
  const below = box.scrollHeight - box.scrollTop
  await nextTick()
  box.scrollTop = box.scrollHeight - below
})
watch(requestKey, async () => {
  answer.value = ''
  await nextTick()
  const box = scroller.value
  const element = card.value?.$el
  if (box && element) box.scrollTop += element.getBoundingClientRect().top - box.getBoundingClientRect().top - 12
})

/** Das Projekt, in dem ein neuer Chat weiterführt, was man hier nur liest. */
const continueIn = computed(() => view.value?.continueIn)
function continueChat(): void {
  if (continueIn.value) emit('continue', { projectId: continueIn.value })
}

async function sendDraft(send: (text: string) => Promise<boolean>): Promise<void> {
  const text = draft.value
  if (await send(text)) props.delivered(props.session.id, text)
}
</script>

<template>
  <article>
    <ViewHeader :title="session.title" @back="$emit('back')" />
    <div class="line">
      <span class="status-label" :class="statusClass(status)" role="status"
        ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(status) }}</span></span
      >
      <span class="word project"><NativeProviderMark :provider="session.provider" />{{ session.project }}</span>
    </div>
    <div class="body">
      <div ref="scroller" class="scroll" tabindex="0" :aria-label="session.title" @scroll.passive="onScroll">
        <TerminalScreen v-if="view?.terminal" :frame="view.terminal" />
        <ChatHistory v-else-if="view && writes" :turns="view.turns" :provider="session.provider" />
        <SessionHistory
          v-else-if="view"
          :view="view"
          :history="history"
          :loading="loading"
          :provider="session.provider"
          @earlier="loadEarlier"
        />
        <RequestCard v-if="request" ref="card" :key="requestKey" v-model="answer" :request="request" />
      </div>
      <button v-if="!atEnd" type="button" class="button to-end" @click="toEnd">
        <AppIcon name="down" />{{ messages.files.reading.toEnd }}
      </button>
    </div>
    <p v-if="problem" class="notice" role="alert">{{ problem }}</p>
    <DecisionDock
      v-if="dock === 'decision' && request"
      :key="requestKey"
      :request="request"
      :answer="answer"
      :locked="locked"
      @decide="decide(request, $event)"
      @reply="reply(request, answer)"
    />
    <TerminalDock
      v-else-if="dock === 'terminal' && view"
      v-model="draft"
      :view="view"
      :locked="locked"
      @press="press"
      @type="sendDraft(type)"
      @send="sendDraft(prompt)"
    />
    <ComposeDock
      v-else-if="dock === 'compose' && view"
      v-model="draft"
      :writable="view.writable"
      :running="view.status === 'running'"
      :interruptible="!!view.runId"
      :locked="locked"
      @send="sendDraft(prompt)"
      @interrupt="view.runId && interrupt(view.runId)"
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
  </article>
</template>

<style scoped>
.line {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  font-size: var(--text-m);
  border-bottom: 1px solid var(--line);
}

.line > :first-child {
  flex: none;
}

.project {
  color: var(--muted);
  overflow-wrap: anywhere;
}

.body {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.scroll {
  overflow-anchor: none;
}

.to-end {
  position: absolute;
  right: 16px;
  bottom: 12px;
}
</style>
