<script setup lang="ts">
import { computed } from 'vue'
import type { InboxThread } from '../../agent-inbox/threads'
import { isIncoming } from '../../agent-inbox/threads'
import { useInboxChatActions } from '../../composables/use-inbox-chat-actions'
import { useInboxPopover } from '../../composables/use-inbox-popover'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useInboxStore } from '../../stores/inbox'
import { useInboxChatWrites } from '../../stores/inbox-chat-writes'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxViewStore } from '../../stores/inbox-view'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ thread: InboxThread; footer?: boolean }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const writes = useInboxChatWrites()
const dialogs = useDialogsStore()
const store = useInboxStore()
const delivery = useInboxDelivery()
const { id, triggerStyle, panelStyle, close, escape, move, opened } = useInboxPopover('bottom span-left')
const memory = useInboxViewStore()
const muted = computed(() => memory.preferences.muted?.includes(props.thread.id) ?? false)
const lastIncoming = computed(() => props.thread.messages.findLast(isIncoming))
const { busy, renaming, title, failed, menu, menuFailed, renameDisabled, change, remove } = useInboxChatActions(
  {
    thread: () => props.thread,
    paused: () => delivery.snapshot.pausedThreads.includes(props.thread.id),
    muted: () => muted.value,
    incoming: () => !!lastIncoming.value,
    openQuestions: () => store.rows.find(({ thread }) => thread.id === props.thread.id)?.questions ?? 0
  },
  {
    change: (input) => writes.change(input),
    pause: (threadId, paused) => delivery.pauseThread(threadId, paused),
    deliveries: () => writes.deliveries(),
    confirm: (question) => dialogs.confirm(question),
    close,
    unread() {
      close()
      if (lastIncoming.value) memory.mark([lastIncoming.value.id], false)
    },
    toggleMute() {
      close()
      const ids = new Set(memory.preferences.muted ?? [])
      if (muted.value) ids.delete(props.thread.id)
      else ids.add(props.thread.id)
      memory.configure({ muted: [...ids] })
    },
    reveal() {
      close()
      writes.reveal(props.thread.id)
    }
  }
)
</script>

<template>
  <div v-if="footer" class="archive-actions">
    <button class="button" type="button" :disabled="busy" @click="change({ kind: 'reopen' })">
      {{ words.reopen }}
    </button>
    <button class="button quiet" type="button" :disabled="busy" @click="remove">{{ words.delete }}</button>
    <span :hidden="!failed" role="status">{{ words.failed }}</span>
  </div>
  <div v-else class="chat-actions" @keydown.esc="escape">
    <button
      class="icon-button"
      type="button"
      :aria-label="t.inbox.menu"
      ref="trigger"
      :popovertarget="id"
      :style="triggerStyle"
    >
      <AppIcon name="more" />
    </button>
    <div
      :id="id"
      ref="panel"
      class="chat-menu"
      :style="panelStyle"
      popover="auto"
      @toggle="opened"
      @keydown.down="move"
      @keydown.up="move"
    >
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
  position: fixed;
  inset: auto;
  max-height: calc(100% - 10px);
  overflow: auto;
  overscroll-behavior: contain;
  color: var(--text);
  margin: 4px 0 4px auto;
  width: max-content;
  min-width: 150px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
.chat-menu:popover-open {
  display: grid;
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
