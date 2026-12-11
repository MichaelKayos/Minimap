<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import type { ChangeChat } from '../../../../shared/agent-inbox/chat-writes'
import type { InboxThread } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useInboxChatWrites } from '../../stores/inbox-chat-writes'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ thread: InboxThread; footer?: boolean }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const writes = useInboxChatWrites()
const dialogs = useDialogsStore()
const store = useInboxStore()
const delivery = useInboxDelivery()
const opened = ref(false)
const renaming = ref(false)
const title = ref('')
const failed = ref(false)
const busy = ref(false)
const paused = computed(() => delivery.snapshot.pausedThreads.includes(props.thread.id))

async function change(change: ChangeChat['change']): Promise<void> {
  if (busy.value) return
  const threadId = props.thread.id
  busy.value = true
  failed.value = false
  opened.value = false
  const result = await writes.change({ threadId, change })
  failed.value = 'reason' in result
  if (!failed.value) renaming.value = false
  busy.value = false
}

async function togglePaused(): Promise<void> {
  if (busy.value) return
  opened.value = false
  busy.value = true
  const result = await delivery.pauseThread(props.thread.id, !paused.value)
  failed.value = 'reason' in result
  busy.value = false
}

function rename(): void {
  title.value = props.thread.title
  opened.value = false
  failed.value = false
  renaming.value = true
}

function pendingForChat(rows: readonly Delivery[], id: string): number {
  return rows.filter(({ threadId, status }) => threadId === id && !['completed', 'canceled'].includes(status)).length
}

function openQuestionCount(): number {
  return store.rows.find(({ thread }) => thread.id === props.thread.id)?.questions ?? 0
}

async function archive(): Promise<void> {
  opened.value = false
  const saved = await writes.deliveries()
  const pending = pendingForChat(saved?.deliveries ?? [], props.thread.id)
  const confirmed = await dialogs.confirm({
    title: words.value.archiveTitle,
    action: words.value.archiveAction,
    body: words.value.archiveOpen(openQuestionCount(), pending),
    name: 'chat-archive-question'
  })
  if (confirmed) await change({ kind: 'archive' })
}

async function remove(): Promise<void> {
  opened.value = false
  const confirmed = await dialogs.confirm({
    title: words.value.deleteTitle,
    action: words.value.deleteAction,
    body: props.thread.title,
    name: 'chat-delete-question',
    destructive: true
  })
  if (confirmed) await change({ kind: 'delete' })
}

function reveal(): void {
  opened.value = false
  writes.reveal(props.thread.id)
}
type ChatAction = { label: string; run: () => void | Promise<void>; disabled?: boolean }

const menu = computed<ChatAction[]>(() =>
  props.thread.lifecycle === 'open'
    ? [
        { label: words.value.rename, run: rename },
        {
          label: paused.value ? t.value.inbox.delivery.chain.resume : t.value.inbox.delivery.chain.pause,
          run: togglePaused,
          disabled: busy.value
        },
        { label: words.value.showFolder, run: reveal },
        { label: words.value.archive, run: archive }
      ]
    : [
        { label: words.value.reopen, run: () => change({ kind: 'reopen' }) },
        { label: words.value.showFolder, run: reveal },
        { label: words.value.delete, run: remove }
      ]
)
const menuFailed = computed(() => failed.value && !renaming.value)
const renameDisabled = computed(() => !title.value.trim() || busy.value)
</script>

<template>
  <div v-if="footer" class="archive-actions">
    <button class="button" type="button" :disabled="busy" @click="change({ kind: 'reopen' })">
      {{ words.reopen }}
    </button>
    <button class="button quiet" type="button" :disabled="busy" @click="remove">{{ words.delete }}</button>
    <span :hidden="!failed" role="status">{{ words.failed }}</span>
  </div>
  <div v-else class="chat-actions" @keydown.esc.stop="opened = false">
    <button
      class="icon-button"
      type="button"
      :aria-label="t.inbox.menu"
      :aria-expanded="opened"
      @click="opened = !opened"
    >
      <AppIcon name="more" />
    </button>
    <div v-if="opened" class="chat-menu">
      <button
        v-for="item in menu"
        :key="item.label"
        class="button quiet"
        type="button"
        :disabled="item.disabled"
        @click="item.run()"
      >
        {{ item.label }}
      </button>
    </div>
    <span :hidden="!menuFailed" role="status">{{ words.failed }}</span>
    <ModalDialog
      v-if="renaming"
      class="modal-dialog chat-rename"
      :busy="busy"
      return-focus
      aria-labelledby="inbox-rename-title"
      @close="renaming = false"
    >
      <header class="dialog-heading">
        <h1 id="inbox-rename-title">{{ words.renameTitle }}</h1>
        <button
          type="button"
          class="button quiet close"
          :aria-label="t.sessionDialogs.closeDialog"
          @click="renaming = false"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <form class="rename-form" @submit.prevent="change({ kind: 'rename', title: title.trim() })">
        <label>{{ words.title }} <input v-model="title" type="text" maxlength="1000" autofocus /></label>
        <p :hidden="!failed" role="status">{{ words.failed }}</p>
        <div class="rename-actions">
          <button type="button" class="button" @click="renaming = false">{{ t.sessionDialogs.cancel }}</button>
          <button type="submit" class="button primary" :disabled="renameDisabled">{{ words.save }}</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>

<style scoped>
.chat-actions {
  position: relative;
}
.chat-menu {
  position: absolute;
  z-index: 3;
  inset-block-start: 100%;
  inset-inline-end: 0;
  display: grid;
  width: max-content;
  min-width: 150px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
.chat-menu button {
  justify-content: flex-start;
}
.archive-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px var(--page-inline) 12px;
  border-top: 1px solid var(--line);
}
.chat-rename {
  width: min(390px, calc(100vw - 24px));
}
.rename-form,
.rename-form label {
  display: grid;
  gap: 8px;
}
.rename-form {
  padding: 12px;
}
.rename-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
