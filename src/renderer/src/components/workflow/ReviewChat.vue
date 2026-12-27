<script setup lang="ts">
import { computed, watch, useTemplateRef, nextTick } from 'vue'
import { useReviewChatStore } from '../../stores/review-chat'
import { useReviewActionsStore } from '../../stores/review-actions'
import { useCapabilitiesStore } from '../../stores/capabilities'
import { useMessages } from '../../composables/use-i18n'
import ReviewChatComposer from './ReviewChatComposer.vue'
import ReviewChatNote from './ReviewChatNote.vue'
import ReviewChatMessage from './ReviewChatMessage.vue'
import { formatTime } from '../../util/format'

const store = useReviewChatStore()
const capabilities = useCapabilitiesStore()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewChat)
const closeLabel = computed(() => (store.paused ? words.value.resume : t.value.workflow.ticketNotes.cancel))
const panel = useTemplateRef('panel')
const area = useTemplateRef('area')
const path = computed(() => store.selected?.path ?? '')
const thread = computed(() => store.thread(path.value))
const waiting = computed(() => store.waiting(path.value))
const actions = useReviewActionsStore()
const returned = computed(() => {
  const receipt = actions.receipts.get(path.value)
  return receipt?.kind === 'return'
    ? receipt.time
    : thread.value?.events.findLast((event) => event.note.status === 'handedOff')?.at
})
/** Stand des Anbieters der Gespräche; ohne Anbieter weder geladen noch gescheitert (erweiterungen/27). */
const state = computed(() => {
  const read = capabilities.get('review-threads')?.state()
  return read && 'value' in read ? read.value : { loaded: false, unavailable: false }
})
const unavailable = computed(() => store.failed.has(path.value) || state.value.unavailable)
const missing = computed(() => thread.value?.chatId && !thread.value.participants && state.value.loaded)
const timeline = computed(() => {
  const notes = thread.value?.events.map((event) => ({ key: event.key, at: event.at, note: event.note })) ?? []
  const messages =
    thread.value?.messages.map((message) => ({ key: message.id, at: Date.parse(message.createdAt), message })) ?? []
  return [...notes, ...messages].sort((a, b) => a.at - b.at)
})
function question(id: string | null) {
  return thread.value?.messages.find((item) => item.id === id)?.body
}
const empty = computed(() => !timeline.value.length && !unavailable.value)
// Beim Schließen kehrt der Fokus dorthin zurück, wo der Prüfchat geöffnet wurde (M15, Ticket 77).
const opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
function close() {
  store.close()
  if (opener?.isConnected) opener.focus()
}
let focused: typeof store.selected
watch(
  [() => store.selected, timeline] as const,
  async ([selected]) => {
    if (!selected || selected === focused) return
    await nextTick()
    if (store.selected !== selected) return
    const target = Array.from(panel.value?.querySelectorAll<HTMLElement>('[data-event]') ?? []).find(
      (item) => item.dataset['event'] === selected.key
    )
    if (target || !selected.key) {
      focused = selected
      ;(target ?? area.value)?.focus()
    }
  },
  { immediate: true }
)
</script>
<template>
  <section v-if="store.selected" ref="panel" class="review-chat" :aria-label="words.chat">
    <header>
      <strong>{{ words.chat }}</strong
      ><button type="button" class="button quiet close-review-chat" @click="close()">
        {{ closeLabel }}
      </button>
    </header>
    <code>{{ path }}</code>
    <p v-if="unavailable" role="alert">
      {{ words.unavailable }} <button type="button" @click="store.refresh(path)">{{ words.retry }}</button>
    </p>
    <div class="history">
      <p v-if="missing" role="alert">{{ words.unavailable }}</p>
      <p v-if="empty">{{ words.empty }}</p>
      <article v-for="row in timeline" :key="row.key" :data-event="row.key" tabindex="-1">
        <time>{{ formatTime(row.at) }}</time>
        <ReviewChatNote v-if="'note' in row" :path="path" :note="row.note" />
        <ReviewChatMessage
          v-else
          :message="row.message"
          :at="row.at"
          :returned="returned"
          :pending="waiting.some((item) => item.id === row.key)"
          :question="question(row.message.replyTo)"
        />
      </article>
    </div>
    <ReviewChatComposer ref="area" :path="path" :unavailable="unavailable" />
  </section>
</template>
<style scoped>
.review-chat {
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 8px;
  flex: 1;
  padding: 12px;
  overflow-wrap: anywhere;
  font-size: var(--text-m);
}
header,
:deep(.links) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
.history {
  overflow: auto;
  min-height: 0;
  flex: 1;
}
article {
  border-top: 1px solid var(--line);
  padding: 10px 4px;
  display: grid;
  gap: 5px;
}
article:focus {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
p,
:deep(form > p),
article :deep(p),
article :deep(blockquote) {
  white-space: pre-wrap;
  user-select: text;
  margin: 0;
  line-height: 1.55;
}
:deep(blockquote) {
  border-left: 2px solid var(--line);
  padding-left: 6px;
}
time,
code,
article :deep(code),
article :deep(small),
article :deep(blockquote) {
  font-size: var(--text-s);
  color: var(--muted);
}
:deep(.links button) {
  background: none;
  color: var(--accent);
  border: 0;
  padding: 4px 0;
  font: inherit;
  cursor: pointer;
}
[role='alert'],
:deep(form > [role='alert']) {
  color: var(--red);
}
</style>
