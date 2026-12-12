<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { PaneId } from '../../../../shared/pane'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useNativeChat } from '../../composables/use-native-chat'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { isAtEnd } from '../../sessions/reading'
import { statusClass } from '../../sessions/status'
import { useViewStore } from '../../stores/view'
import { useTerminalsStore } from '../../stores/terminals'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import NativeDecision from './NativeDecision.vue'
import NativeContext from './NativeContext.vue'
import NativeComposer from './NativeComposer.vue'
import { addReference } from '../../sessions/native-references'
import { useDragStore } from '../../stores/drag'
import SplitSessionButton from './SplitSessionButton.vue'
import NativeActivity from './NativeActivity.vue'
import NativeReview from './NativeReview.vue'
import type { NativeDraft } from '../../../../shared/contract/native'

const props = defineProps<{ sessionId: SessionId; title: string; cwd?: string; pane?: PaneId }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const view = useViewStore()
const terminals = useTerminalsStore()
const handle = usePaneHandle(() => props.pane)
const {
  snapshot,
  draft,
  capabilities,
  profileRefused,
  contextProblem,
  status,
  rows,
  texts,
  disconnected,
  refused,
  canSend,
  busy,
  submit,
  interrupt,
  resume,
  retry
} = useNativeChat(props.sessionId)
const drag = useDragStore()
const problem = computed(() => {
  if (disconnected.value) return t.value.error
  if (contextProblem.value) return messages.value.nativeReferences[contextProblem.value]
  return profileRefused.value ? messages.value.nativeOptions.denied : t.value.refused
})
const field = useTemplateRef('field')
const history = useTemplateRef('history')
const reviewing = ref<number>()
let returnTo: HTMLElement | undefined
function inspect(sequence: number, trigger: HTMLElement) {
  returnTo = trigger
  reviewing.value = sequence
}
async function leaveReview(line?: NativeDraft['references'][number]) {
  if (line) addReference(draft.references, line)
  reviewing.value = undefined
  await nextTick()
  if (line) field.value?.focus()
  else if (returnTo?.isConnected) returnTo.focus()
  else history.value?.focus()
}
const atEnd = ref(true)
const copied = ref<string>()
const copyFailed = ref(false)
function scroll() {
  if (history.value) atEnd.value = isAtEnd(history.value)
}
function latest() {
  if (history.value) history.value.scrollTop = history.value.scrollHeight
  atEnd.value = true
}
watch(
  [snapshot, texts],
  () => {
    if (atEnd.value) latest()
  },
  { flush: 'post' }
)

function quote(text: string) {
  draft.quote = text.slice(0, 4096)
  field.value?.focus()
}
async function copy(id: string, text: string) {
  copied.value = undefined
  try {
    copyFailed.value = !(await api.clipboard.writeText(text)).ok
    if (!copyFailed.value) copied.value = id
  } catch {
    copyFailed.value = true
  }
}
</script>
<template>
  <section
    class="native-chat"
    :class="{ inspecting: reviewing !== undefined, receiving: drag.dragging === 'file' && view.activePane === pane }"
  >
    <header v-bind="handle">
      <h1 class="truncate" :title="title">{{ title }}</h1>
      <span class="truncate">{{ messages.sessionDialogs.newSession.native.native }}</span>
      <span class="state" role="status" :class="statusClass(status)">{{
        status ? messages.status.session[status] : t.loading
      }}</span>
      <NativeContext v-if="snapshot" :snapshot="snapshot" :draft="draft" :cwd="cwd" />
      <SplitSessionButton :pane="pane" />
      <MaximizeButton :pane="pane" />
      <PaneCloseButton :pane="pane" :show-close="view.isSplit" @close="terminals.closePane(pane)" />
    </header>
    <div ref="history" class="history" tabindex="0" role="region" :aria-label="t.history" @scroll="scroll">
      <div class="column transcript">
        <p v-if="!rows.length && status === 'free'" class="empty">{{ t.empty }}</p>
        <template v-for="row in rows" :key="row.id">
          <NativeActivity v-if="row.kind === 'event'" :event="row.event" @review="inspect" />
          <article
            v-else-if="texts.has(row.id)"
            :class="row.kind"
            :aria-label="row.kind === 'user' ? t.you : snapshot?.providerId"
          >
            <p dir="auto">{{ texts.get(row.id) }}</p>
            <div class="tools">
              <button class="button quiet" type="button" @click="copy(row.id, texts.get(row.id) ?? '')">
                {{ copied === row.id ? t.copied : t.copy }}
              </button>
              <button class="button quiet" type="button" @click="quote(texts.get(row.id) ?? '')">{{ t.reply }}</button>
            </div>
          </article>
        </template>
      </div>
    </div>
    <footer>
      <div class="column">
        <button v-if="!atEnd" type="button" class="button latest" @click="latest">{{ t.latest }}</button>
        <div v-if="disconnected || refused" class="notice" role="alert">
          {{ problem }}
          <button type="button" class="button" @click="retry">{{ t.retry }}</button>
        </div>
        <p v-if="copyFailed" role="alert">{{ t.copyFailed }}</p>
        <button v-if="status === 'ended'" class="button" type="button" :disabled="busy" @click="resume">
          {{ messages.sessionDialogs.resume.resume }}
        </button>
        <p v-if="snapshot?.phase === 'active' && snapshot.control" role="status">{{ t[snapshot.control] }}</p>
        <p v-if="snapshot?.lastRun?.result.kind === 'unknown' && status === 'ended'" role="status">{{ t.lost }}</p>
        <NativeDecision v-if="snapshot?.phase === 'active' && !snapshot.control" :snapshot="snapshot" />
        <NativeComposer
          v-if="status !== 'ended'"
          ref="field"
          :session-id="sessionId"
          :snapshot="snapshot"
          :draft="draft"
          :capabilities="capabilities"
          :can-send="canSend"
          :busy="busy"
          @submit="submit"
          @interrupt="interrupt"
        />
      </div>
    </footer>
    <NativeReview
      v-if="reviewing !== undefined"
      :key="reviewing"
      :session-id="sessionId"
      :sequence="reviewing"
      @close="leaveReview()"
      @reference="leaveReview"
    />
  </section>
</template>
<style scoped>
.native-chat {
  display: flex;
  flex-direction: column;
  min-width: 0;
  container-type: inline-size;
  position: relative;
}
.native-chat.inspecting {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
}
.inspecting header,
.inspecting .history,
.inspecting footer {
  grid-column: 1;
}
.inspecting footer {
  max-height: 45vh;
}
.inspecting .review {
  grid-column: 2;
  grid-row: 1/4;
}
@container (max-width:750px) {
  .inspecting .review {
    position: absolute;
    inset: 0;
    z-index: 2;
    grid-column: auto;
    grid-row: auto;
  }
  .inspecting header,
  .inspecting .history,
  .inspecting footer {
    grid-column: 1/3;
    visibility: hidden;
  }
}
header,
.notice,
.tools {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
header {
  flex: none;
  padding: 6px 12px;
  min-height: var(--header-height);
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}
h1 {
  font-size: var(--text-base);
  font-weight: 650;
  margin: 0 auto 0 0;
}
.state {
  font-size: var(--text-m);
  white-space: nowrap;
  color: var(--status-color, var(--muted));
}
.history {
  min-height: 0;
  flex: 1;
  overflow: auto;
  padding: 28px clamp(8px, 4cqi, 28px) 18px;
  scrollbar-gutter: stable both-edges;
}
.column {
  max-width: 720px;
  margin-inline: auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
.transcript {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
article {
  min-width: 0;
  max-width: 68ch;
  line-height: 1.65;
  font-size: var(--text-base);
}
p {
  white-space: pre-wrap;
  margin: 0;
}
.empty {
  text-align: center;
  color: var(--muted);
}
.user {
  align-self: flex-end;
  max-width: min(91%, 57ch);
}
.user p {
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
}
.user .tools {
  justify-content: flex-end;
}
.tools {
  transition: opacity 140ms ease;
  gap: 2px;
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .tools {
    transition: none;
  }
}
article:is(:hover, :focus-within) .tools {
  opacity: 1;
}
.tools .button {
  min-height: 28px;
  padding: 3px 6px;
  font-size: var(--text-s);
  color: var(--muted);
}
footer {
  flex: none;
  padding: 0 clamp(8px, 4cqi, 28px) 14px;
  max-height: 60%;
  overflow: auto;
}
.latest {
  display: flex;
  margin: 0 auto 6px;
}
.notice {
  color: var(--red);
  justify-content: space-between;
  margin-bottom: 8px;
}
.native-chat.receiving {
  z-index: 21;
}
@container (max-width:340px) {
  .notice {
    flex-wrap: wrap;
  }
  .history {
    scrollbar-gutter: auto;
  }
  header {
    padding-inline: 6px;
    gap: 4px;
  }
}
</style>
