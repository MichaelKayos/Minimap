<script setup lang="ts">
import { computed, ref, useId, defineAsyncComponent } from 'vue'
import NativeChangeHeading from './NativeChangeHeading.vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeChanges } from '../../composables/use-native-changes'
import { useMessages } from '../../composables/use-i18n'
import { fileKey } from '../../sessions/native-changes'
import ModalDialog from '../ui/ModalDialog.vue'
import NativeChangeList from './NativeChangeList.vue'
import NativeChangeDetail from './NativeChangeDetail.vue'
import NativeChangeFooter from './NativeChangeFooter.vue'

const props = defineProps<{ docked?: boolean; snapshot: NativeSnapshot; disabled: boolean }>()
const emit = defineEmits<{ close: [focus: boolean] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const review = computed(() => messages.value.nativeChat.review)
const title = useId()
const split = ref(false)
const NativeGitDialog = defineAsyncComponent(() => import('./NativeGitDialog.vue'))
const gitOpen = ref(false)
const NativeTeam = defineAsyncComponent(() => import('./NativeTeam.vue'))
const teamOpen = ref(false)
const {
  query,
  result,
  files,
  file,
  key,
  busy,
  error,
  success,
  locked,
  fixed,
  failed,
  canDraft,
  canWrite,
  pending,
  pick,
  discard,
  comments,
  editorPath,
  actions
} = useNativeChanges(props, (focus) => emit('close', focus))
const { refresh, apply, request, append, add, open, leave, marked, toggleMark } = actions
const checked = computed(() => files.value.filter(marked).length)
const editorDisabled = computed(() => !canWrite.value || fixed.value)
const canComment = computed(() => canDraft.value && !locked.value)
const fileId = computed(() => (file.value ? JSON.stringify([fileKey(file.value), file.value.version]) : ''))
</script>
<template>
  <ModalDialog
    :docked="docked"
    class="modal-dialog changes-dialog"
    :aria-labelledby="title"
    :busy="busy"
    return-focus
    @close="leave"
  >
    <NativeChangeHeading
      :title="title"
      :query="query"
      :result="result"
      :busy="busy"
      :locked="locked"
      :fixed="fixed"
      :checked="checked"
      @refresh="refresh"
      @leave="leave"
    >
      <button type="button" class="button git" :disabled="fixed" @click="gitOpen = true">
        {{ messages.nativeGit.title }}
      </button>
      <button type="button" class="button git" :disabled="editorDisabled" @click="teamOpen = true">
        {{ messages.nativeTeam.review }}
      </button>
    </NativeChangeHeading>
    <NativeTeam
      v-if="teamOpen"
      :snapshot="snapshot"
      :review="query"
      :cwd="result?.cwd"
      :disabled="disabled"
      @close="teamOpen = false"
      @navigate="emit('close', false)"
    />
    <NativeGitDialog
      v-if="gitOpen"
      :snapshot="snapshot"
      :disabled="disabled"
      @close="gitOpen = false"
      @changed="refresh()"
      @draft="emit('close', true)"
    />
    <p v-if="error" class="notice" role="alert">{{ t[error] }}</p>
    <p v-if="result?.partial" class="notice" role="status">{{ t.incomplete }}</p>
    <p v-if="busy" class="notice" role="status">{{ review.loading }}</p>
    <p v-else-if="success" class="notice" role="status">{{ t.success[success] }}</p>
    <p v-else-if="snapshot.phase === 'active'" class="notice">{{ t.unlocked }}</p>
    <div v-if="file" class="body">
      <NativeChangeList :files="files" :current="file" :locked="locked" :marked="marked" @select="key = $event" />
      <NativeChangeDetail
        :key="fileId"
        :file="file"
        :marked="marked(file)"
        :disabled="fixed || failed"
        :show-editor="!!editorPath"
        :read-only="editorDisabled"
        :can-comment="canComment"
        :pick="pick"
        v-model="split"
        @request="request"
        @toggle="toggleMark(file)"
        @select="pick = $event"
        @open="open"
      />
    </div>
    <p v-else-if="!busy && !error" class="empty">{{ t.noFiles }}</p>
    <NativeChangeFooter
      :file="file"
      :comments="comments"
      :busy="busy"
      :can-write="canWrite"
      :can-draft="canDraft"
      v-model:pending="pending"
      v-model:pick="pick"
      v-model:discard="discard"
      @apply="apply"
      @close="emit('close', false)"
      @add="add"
      @remove="comments.splice($event, 1)"
      @append="append"
    />
  </ModalDialog>
</template>
<style scoped>
.git {
  order: 1;
  min-height: 28px;
  font-size: var(--text-s);
  padding: 0 10px;
}
.changes-dialog[open] {
  display: flex;
  flex-direction: column;
  width: min(1100px, calc(100vw - 24px));
  height: min(850px, calc(100vh - 32px));
  font-size: var(--text-m);
  overflow: auto;
}
.notice {
  padding: 6px 14px;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
  margin: 0;
}
.notice[role='alert'] {
  color: var(--red);
}
.empty {
  margin: auto;
  padding: 16px;
  color: var(--muted);
}
.body {
  flex: 1;
  display: grid;
  min-height: 10rem;
  grid-template-columns: minmax(12rem, 26%) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}
@media (max-width: 720px) {
  .body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
}
</style>
