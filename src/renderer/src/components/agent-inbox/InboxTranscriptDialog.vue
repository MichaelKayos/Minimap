<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { InboxTranscriptResult } from '../../../../shared/contract/inbox'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ sessionId: SessionId; name: string; attempt: number }>()
const emit = defineEmits<{ back: []; close: [] }>()
const t = useMessages()
const delivery = useInboxDelivery()
const result = shallowRef<InboxTranscriptResult>()

onMounted(async () => {
  result.value = await delivery.transcript(props.sessionId)
})
</script>

<template>
  <ModalDialog
    class="modal-dialog inbox-transcript-dialog"
    aria-labelledby="inbox-transcript-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <div>
        <h1 id="inbox-transcript-title">{{ t.inbox.transcript.title }}</h1>
        <p class="subtitle">{{ t.inbox.transcript.attempt(name, attempt) }}</p>
      </div>
      <button
        class="button quiet close"
        type="button"
        :aria-label="t.inbox.delivery.close"
        autofocus
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="transcript">
      <p class="meta">{{ t.inbox.transcript.session(sessionId, name) }}</p>
      <p v-if="!result" role="status">{{ t.inbox.transcript.loading }}</p>
      <p v-else-if="'reason' in result" role="status">{{ t.inbox.transcript.unavailable }}</p>
      <p v-else-if="!result.history.length">{{ t.inbox.transcript.empty }}</p>
      <template v-else>
        <div v-for="(entry, index) in result.history" :key="index" class="entry">
          <template v-if="entry.kind === 'message'">
            <span class="meta">{{ t.inbox.transcript.roles[entry.role] }}</span>
            <pre>{{ entry.text }}</pre>
          </template>
          <span v-else class="meta">{{ t.inbox.transcript.tool(entry.name) }}</span>
        </div>
      </template>
    </div>
    <footer class="dialog-actions">
      <button class="button" type="button" @click="emit('back')">{{ t.inbox.transcript.back }}</button>
      <button class="button" type="button" @click="emit('close')">{{ t.inbox.delivery.close }}</button>
    </footer>
  </ModalDialog>
</template>

<style scoped>
.inbox-transcript-dialog {
  width: min(760px, calc(100vw - 24px));
}

.inbox-transcript-dialog[open] {
  display: flex;
  flex-direction: column;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.transcript {
  min-height: 0;
  overflow: auto;
  padding: 12px 16px;
  background: var(--base);
  font: var(--text-s) / 1.55 var(--mono);
  overflow-wrap: anywhere;
}

.meta {
  margin: 0;
  color: var(--hidden);
}

.entry {
  margin-block-start: 1em;
}

.entry pre {
  margin: 0;
  font: inherit;
  white-space: pre-wrap;
}
</style>
