<script setup lang="ts">
import { computed, useId } from 'vue'
import { RefreshCw, X } from '@lucide/vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeGit } from '../../composables/use-native-git'
import { useMessages } from '../../composables/use-i18n'
import ModalDialog from '../ui/ModalDialog.vue'
import NativeGitCompare from './NativeGitCompare.vue'
import NativeGitForm from './NativeGitForm.vue'
const props = defineProps<{ snapshot: NativeSnapshot; disabled: boolean }>()
const emit = defineEmits<{ close: []; changed: []; draft: [] }>()
const id = useId()
const messages = useMessages()
const t = computed(() => messages.value.nativeGit)
const tabs = ['commit', 'push', 'create', 'feedback'] as const
const {
  state,
  selected,
  pending,
  busy,
  blocked,
  error,
  result,
  feedback,
  message,
  title,
  body,
  locked,
  enabled,
  actions
} = useNativeGit(
  props,
  () => emit('changed'),
  () => emit('draft')
)
const { refresh, select, append, prepare, confirm } = actions
const reviewing = computed(() => !!pending.value && !busy.value)
const actionText = computed(() =>
  reviewing.value || selected.value === 'feedback' ? t.value.confirm[selected.value] : t.value.review
)
const success = computed(() => {
  const data = result.value
  if (!data || data.action === 'feedback') return ''
  const label = t.value.done[data.action]
  if (data.action === 'create') return label + ' #' + data.number
  if (data.action === 'commit') return label + ' · ' + data.hash.slice(0, 9)
  return label
})
function close() {
  if (busy.value) return
  if (pending.value) pending.value = undefined
  else emit('close')
}
</script>
<template>
  <ModalDialog class="modal-dialog git-dialog" :aria-labelledby="id" :busy="busy" return-focus @close="close">
    <div class="dialog-heading">
      <div class="name">
        <h1 :id="id">{{ t.title }}</h1>
        <p v-if="state" class="subtitle">{{ state.cwd }}</p>
      </div>
      <button
        class="icon-button"
        type="button"
        :disabled="locked"
        :aria-label="messages.nativeChat.review.refresh"
        @click="refresh()"
      >
        <RefreshCw :size="15" aria-hidden="true" />
      </button>
      <button class="icon-button close" type="button" :disabled="busy" :aria-label="t.close" @click="close">
        <X :size="15" aria-hidden="true" />
      </button>
    </div>
    <template v-if="state">
      <NativeGitCompare :state="state" :locked="locked" @base="refresh" />
      <div class="tabs">
        <div class="segmented">
          <button
            v-for="tab in tabs"
            :key="tab"
            type="button"
            :disabled="locked"
            :aria-pressed="selected === tab"
            @click="select(tab)"
          >
            {{ t.action[tab] }}
          </button>
        </div>
      </div>
      <NativeGitForm
        :state="state"
        :selected="selected"
        :locked="locked"
        :disabled="blocked || snapshot.phase === 'ended'"
        :feedback="feedback"
        v-model:title="title"
        v-model:body="body"
        v-model:message="message"
        @append="append"
      />
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="success" role="status">{{ success }}</p>
    <div class="dialog-actions">
      <span v-if="busy" role="status">{{ messages.nativeChat.review.loading }}</span>
      <span v-else-if="blocked">{{ t.locked }}</span>
      <button v-if="reviewing" type="button" class="button" @click="close">{{ messages.nativeChanges.cancel }}</button>
      <button
        v-if="state"
        :key="String(reviewing)"
        type="button"
        :class="['button', { primary: reviewing }]"
        :disabled="!enabled"
        @click="reviewing ? confirm() : prepare()"
      >
        {{ actionText }}
      </button>
    </div>
  </ModalDialog>
</template>
<style scoped>
.git-dialog[open] {
  width: min(660px, calc(100vw - 32px));
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.name {
  margin-right: auto;
  min-width: 0;
}
.name p {
  user-select: text;
}
.tabs {
  padding: 10px 16px;
}
.segmented {
  max-width: 100%;
  flex-wrap: wrap;
  font-size: var(--text-s);
}
.dialog-actions span {
  margin-right: auto;
  color: var(--muted);
}
[role='alert'],
[role='status'] {
  padding: 4px 16px;
}
[role='alert'] {
  color: var(--red);
}
[role='status'] {
  color: var(--green);
}
</style>
