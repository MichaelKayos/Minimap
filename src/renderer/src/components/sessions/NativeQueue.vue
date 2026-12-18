<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import { queueActions } from '../../composables/use-native-draft'
import { useMessages } from '../../composables/use-i18n'
import { useNativeChatStore } from '../../stores/native-chat'
import { missingAttachments, queueReady } from '../../sessions/native-queue'
import NativeQueueControls from './NativeQueueControls.vue'
import NativeQueueList from './NativeQueueList.vue'

const props = defineProps<{
  sessionId: SessionId
  snapshot: NativeSnapshot | undefined
  capabilities?: NativeCapabilities | undefined
  busy: boolean
}>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.queue)
const actions = inject(queueActions, null)
const retryable = computed(() => actions?.unsaved() && !actions.conflict())
const draft = useNativeChatStore().draftFor(props.sessionId)
const { queue } = draft
const edit = ref<{ id: string; text: string }>()
const ready = computed(() => !props.busy && !edit.value && !!actions?.available())
const active = computed(() => (props.snapshot?.phase === 'active' && draft.text.trim() ? props.snapshot : undefined))
const missing = computed(() => missingAttachments(draft))
const canSend = computed(() => ready.value && !!queue.items[0] && queueReady(queue.items[0], draft.options))
const idle = computed(() => props.snapshot?.phase === 'free')
const sendLabel = computed(() => (queue.failed ? t.value.retry : t.value.next))
const status = computed(() => (queue.sending ? t.value.pending : queue.waiting ? t.value.active : t.value.paused))
</script>
<template>
  <div v-if="actions?.conflict()" class="queue controls">
    <span role="alert">{{ t.conflict }}</span>
    <button class="button quiet stored small" type="button" @click="actions?.choose(true)">{{ t.stored }}</button>
    <button class="button quiet local small" type="button" @click="actions?.choose(false)">{{ t.local }}</button>
  </div>
  <div v-if="retryable" class="queue controls">
    <span class="problem" role="status">{{ t.unsaved }}</span>
    <button class="button quiet retry-draft small" type="button" :disabled="busy" @click="actions?.retryDraft()">
      {{ t.saveAgain }}
    </button>
  </div>
  <p v-if="missing" class="queue problem" role="alert">{{ t.missing }}</p>
  <section v-if="!draft.review && queue.items.length" class="queue" :aria-label="t.title">
    <div class="controls">
      <strong>{{ t.title }} ({{ queue.items.length }})</strong>
      <span role="status">{{ status }}</span>
      <button v-if="queue.waiting" type="button" class="button quiet pause small" @click="queue.waiting = null">
        {{ t.pause }}
      </button>
      <button v-else-if="idle" type="button" class="button next small" :disabled="!canSend" @click="actions?.send()">
        {{ sendLabel }}
      </button>
    </div>
    <p v-if="queue.failed" role="alert">{{ t.failed }}</p>
    <NativeQueueList :draft="draft" v-model="edit" />
    <small v-if="queue.waiting">{{ t.hint }}</small>
  </section>
  <NativeQueueControls
    v-if="active && !draft.review"
    :active="active"
    :draft="draft"
    :ready="ready"
    :capabilities="capabilities"
  />
</template>
<style scoped>
.queue {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
  color: var(--muted);
}
.problem {
  margin: 4px 0;
}
section.queue {
  border-bottom: 1px solid var(--composer-edge);
  padding: 0 2px 8px;
  margin-bottom: 8px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
</style>
