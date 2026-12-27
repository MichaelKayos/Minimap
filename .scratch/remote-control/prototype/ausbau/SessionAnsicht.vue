<script setup lang="ts">
/**
 * Eine Session auf dem Handy. Der Verlauf ist für alle gleich lesbar; der untere Rand sagt, was hier geht: schreiben,
 * Tasten senden oder nur lesen, dann mit dem Grund und dem Weg in einen neuen Chat.
 */
import { computed, ref, useTemplateRef, watch, nextTick } from 'vue'
import { Lock } from '@lucide/vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import NativeProviderMark from '@src/renderer/src/components/sessions/NativeProviderMark.vue'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useReadingHistory } from '@src/renderer/src/composables/use-reading-history'
import { groupHistory, isAtEnd } from '@src/renderer/src/sessions/reading'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { providerShortName } from '@src/renderer/src/sessions/session-identity'
import { sessionIdSchema } from '@src/shared/brands'
import { remoteText } from '@src/shared/i18n/remote'
import * as v from 'valibot'
import type { RemoteSession } from './modell'
import { useRemote } from './steuerung'
import Anfrage from './Anfrage.vue'

const props = defineProps<{ session: RemoteSession }>()
const { go, readOnlyReason, send, decide, interrupt, press, offline, prs, rights, texte } = useRemote()
const t = useMessages()
const remote = remoteText('de')
const scroller = useTemplateRef<HTMLElement>('scroller')
const box = ref<HTMLElement>()
watch(scroller, (element) => (box.value = element ?? undefined))
const { history, rendered } = useReadingHistory(
  { id: () => v.parse(sessionIdSchema, props.session.id), activity: () => props.session.version },
  box,
  { history: () => Promise.resolve([...props.session.history]) }
)
const rows = computed(() => groupHistory(history.value ?? []))
const provider = computed(() => providerShortName(props.session.provider, t.value.providerSettings))
const reason = computed(() => readOnlyReason(props.session))
const pr = computed(() => prs.find((item) => item.number === props.session.pr))
const showsScreen = ref(false)
const showsDetails = ref(false)
const draft = ref('')
const atEnd = ref(true)
const onScroll = (): void => {
  if (scroller.value) atEnd.value = isAtEnd(scroller.value)
}
const toEnd = (): void => scroller.value?.scrollTo({ top: scroller.value.scrollHeight })
watch(showsScreen, () => void nextTick(toEnd))

/** Eine offene Anfrage liest man von oben: zuerst, was der Agent tun will, dann der Diff. */
const request = useTemplateRef<{ $el: HTMLElement }>('request')
const answer = ref('')
const locked = computed(() => !!reason.value || !rights.control)
function showRequest(): void {
  const card = request.value?.$el
  const view = scroller.value
  if (card && view) view.scrollTop += card.getBoundingClientRect().top - view.getBoundingClientRect().top - 12
}
watch(rendered, () => setTimeout(showRequest), { flush: 'post' })
const running = computed(() => props.session.status === 'running')
function submit(): void {
  const text = draft.value.trim()
  if (!text) return
  draft.value = ''
  send(props.session, text)
  void nextTick(toEnd)
}
const keys = [
  ['up', '↑'],
  ['down', '↓'],
  ['enter', remote.enter],
  ['escape', remote.escape],
  ['tab', remote.tab],
  ['interrupt', remote.interrupt]
] as const
</script>

<template>
  <article>
    <header class="top sub">
      <button type="button" class="icon-button back" :aria-label="texte.back" @click="go({ tab: 'sessions' })">
        <AppIcon name="back" />
      </button>
      <h1>{{ session.title }}</h1>
      <button
        type="button"
        class="icon-button"
        :aria-label="texte.details"
        :aria-expanded="showsDetails"
        @click="showsDetails = !showsDetails"
      >
        <AppIcon name="down" :class="{ turned: showsDetails }" />
      </button>
    </header>
    <div class="line">
      <span class="status-label" :class="statusClass(session.status)" role="status"
        ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(session.status) }}</span></span
      >
      <span class="word project"><NativeProviderMark :provider="session.provider" />{{ session.project }}</span>
      <button v-if="pr" type="button" class="chip-button" @click="go({ tab: 'prs', pr: pr.number, prTab: 'overview' })">
        #{{ pr.number }}
      </button>
    </div>
    <dl v-if="showsDetails" class="facts details">
      <dt>{{ texte.fields.place }}</dt>
      <dd>{{ texte.place[session.place] }}</dd>
      <dt>{{ texte.fields.model }}</dt>
      <dd>{{ provider }} · {{ session.model }}</dd>
      <template v-if="session.place === 'chat'">
        <dt>{{ texte.fields.access }}</dt>
        <dd>{{ session.access }}</dd>
      </template>
      <dt>{{ texte.fields.branch }}</dt>
      <dd>{{ session.branch }}</dd>
      <dt>{{ texte.fields.folder }}</dt>
      <dd>{{ session.folder }}</dd>
    </dl>
    <div v-if="session.screen" class="segmented views" role="group">
      <button type="button" :aria-pressed="!showsScreen" @click="showsScreen = false">{{ texte.history }}</button>
      <button type="button" :aria-pressed="showsScreen" @click="showsScreen = true">{{ texte.terminal }}</button>
    </div>

    <div class="body">
      <div
        ref="scroller"
        class="scroll chat"
        :class="{ native: session.place === 'chat' }"
        tabindex="0"
        :aria-label="texte.history"
        @scroll.passive="onScroll"
      >
        <pre v-if="showsScreen" class="screen">{{ session.screen?.join('\n') }}</pre>
        <template v-else>
          <ReadingRow v-for="row in rows" :key="row.key" :row="row" :rendered="rendered" :assistant="provider" />
          <Anfrage
            v-if="session.request"
            :request="session.request"
            ref="request"
            v-model="answer"
            :locked="locked"
            :elsewhere="reason === 'place'"
          />
        </template>
      </div>
      <button v-if="!atEnd" type="button" class="button to-end" @click="toEnd">
        <AppIcon name="down" />{{ t.files.reading.toEnd }}
      </button>
    </div>

    <footer v-if="reason" class="dock locked">
      <p>
        <Lock :size="16" aria-hidden="true" />
        <span
          ><b>{{ texte.readOnly }}</b
          >{{ reason === 'right' ? texte.noRight : texte.place[session.place]
          }}<template v-if="session.closedProject"> · {{ texte.closedProject }}</template></span
        >
      </p>
      <button v-if="reason === 'right'" type="button" class="button" @click="go({ tab: 'device' })">
        {{ texte.toDevice }}
      </button>
      <button
        v-else
        type="button"
        class="button primary"
        :disabled="offline"
        @click="go({ tab: 'sessions', session: session.id, form: { from: session.id } })"
      >
        {{ t.nativeContinuation.action }}
      </button>
    </footer>
    <div v-else-if="session.request" class="dock decision">
      <template v-if="locked">
        <p>{{ texte.noRight }}</p>
        <button type="button" class="button" @click="go({ tab: 'device' })">{{ texte.toDevice }}</button>
      </template>
      <template v-else>
        <button type="button" class="button" :disabled="offline" @click="decide(session, 'deny')">
          {{ remote.deny }}
        </button>
        <button
          v-if="session.request.kind === 'question'"
          type="button"
          class="button primary"
          :disabled="offline || !answer"
          @click="decide(session, 'reply', answer)"
        >
          {{ remote.reply }}
        </button>
        <button v-else type="button" class="button primary" :disabled="offline" @click="decide(session, 'approve')">
          {{ remote.approve }}
        </button>
      </template>
    </div>
    <div v-else-if="showsScreen" class="dock keys">
      <button
        v-for="[key, label] in keys"
        :key="key"
        type="button"
        class="button"
        :disabled="offline"
        @click="press(session, key)"
      >
        {{ label }}
      </button>
    </div>
    <div v-else-if="session.place === 'terminal' && running" class="dock decision">
      <button type="button" class="button" :disabled="offline" @click="interrupt(session)">
        {{ texte.interrupt }}
      </button>
      <button type="button" class="button" @click="showsScreen = true">{{ remote.keys }}</button>
    </div>
    <form v-else class="dock" @submit.prevent="submit">
      <textarea
        v-model="draft"
        rows="1"
        :placeholder="running ? remote.followUp : remote.placeholder"
        :aria-label="remote.placeholder"
        :disabled="offline"
      />
      <button v-if="running && !draft.trim()" type="button" class="button" :disabled="offline" @click="interrupt(session)">
        {{ texte.interrupt }}
      </button>
      <button v-else class="button primary" :disabled="offline || !draft.trim()">{{ remote.send }}</button>
    </form>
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

.project {
  color: var(--muted);
}

.chip-button {
  min-height: 30px;
  margin-left: auto;
  padding: 0 10px;
  font-size: var(--text-m);
}

.turned {
  transform: rotate(180deg);
}

.details {
  flex: none;
  padding: 12px 16px;
  background: var(--inset);
  border-bottom: 1px solid var(--line);
}

.views {
  flex: none;
  margin: 10px 16px 0;
}

.views > button {
  flex: 1;
}

.body {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.chat {
  --reading-gutter: 72px;
  container-type: inline-size;
  padding-top: 8px;
  overflow-anchor: none;
}

.chat :deep(.message-body) {
  font-size: var(--text-reader);
}

.chat :deep(.message-body > :first-child) {
  margin-top: 0;
}

.chat :deep(.message-body > :last-child) {
  margin-bottom: 0;
}

.chat :deep(.message.user .message-body) {
  justify-self: start;
  box-sizing: border-box;
  max-width: 100%;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

/* Im eigenen Chat stehen deine Nachrichten rechts, wie in der App. Eine fremde Session liest sich als Verlauf. */
.native :deep(.message.user) {
  border-top: 0;
}

.native :deep(.message.user .author) {
  display: none;
}

.native :deep(.message.user .message-body) {
  justify-self: end;
  max-width: 86%;
}

.chat :deep(:is(th, td)) {
  overflow-wrap: normal;
}

.screen {
  margin: 0;
  font: var(--text-s) / 1.4 var(--mono);
}

.to-end {
  position: absolute;
  right: 16px;
  bottom: 12px;
}

.locked {
  flex-wrap: wrap;
  justify-content: space-between;
}

.locked p {
  display: flex;
  flex: 1 1 130px;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.35;
}

.locked b {
  display: block;
  color: var(--text);
}

.decision > * {
  flex: 1;
  margin: 0;
}

@container remote (max-width: 350px) {
  .locked .button {
    width: 100%;
  }
}

.dock textarea {
  flex: 1;
  min-width: 0;
  max-height: 160px;
  padding: 9px 12px;
  resize: none;
  field-sizing: content;
}

.keys {
  overflow-x: auto;
}

.keys .button {
  flex: 1 0 auto;
  min-width: 44px;
}
</style>
