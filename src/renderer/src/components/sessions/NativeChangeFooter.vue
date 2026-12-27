<script setup lang="ts">
import { computed, watch, useTemplateRef } from 'vue'
import { X } from '@lucide/vue'
import type { ChangeFile, ChangeRequest } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import { formatComment, type ReviewComment, type LinePick } from '../../sessions/native-changes'
import NativeChangeComment from './NativeChangeComment.vue'
defineProps<{
  file: ChangeFile | undefined
  comments: ReviewComment[]
  busy: boolean
  canWrite: boolean
  canDraft: boolean
}>()
const pending = defineModel<ChangeRequest | undefined>('pending', { required: true })
const cancel = useTemplateRef('cancel')
watch(
  pending,
  (value) => {
    if (value) cancel.value?.focus()
  },
  { flush: 'post' }
)
const pick = defineModel<LinePick | undefined>('pick', { required: true })
const discard = defineModel<boolean>('discard', { required: true })
const emit = defineEmits<{ apply: []; close: []; add: [item: ReviewComment]; remove: [index: number]; append: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChanges)
const target = computed(() => {
  const value = pending.value
  if (!value) return undefined
  const label = value.hunk === undefined ? t.value.file : t.value.hunk + ' ' + (value.hunk + 1)
  return [value.entry, label].join(' · ')
})
</script>
<template>
  <div v-if="pending" class="dialog-actions">
    <div class="confirm">
      <strong>{{ target }}</strong>
      <p v-if="pending.action === 'revert'">{{ t.warning }}</p>
    </div>
    <button type="button" class="button" ref="cancel" @click="pending = undefined">{{ t.cancel }}</button>
    <button
      type="button"
      class="button"
      :class="pending.action === 'revert' ? 'danger' : 'primary'"
      :disabled="!canWrite"
      @click="emit('apply')"
    >
      {{ t.action[pending.action] }}
    </button>
  </div>
  <div v-if="discard" class="dialog-actions">
    <strong class="confirm">{{ t.discard }}</strong>
    <button type="button" class="button" @click="discard = false">{{ t.cancel }}</button>
    <button type="button" class="button danger" @click="emit('close')">{{ t.confirmDiscard }}</button>
  </div>
  <NativeChangeComment
    v-if="pick && file"
    v-show="!discard"
    :file="file"
    :point="pick"
    :disabled="!canDraft"
    @cancel="pick = undefined"
    @add="emit('add', $event)"
  />
  <div v-else-if="comments.length && !discard" class="dialog-actions">
    <details class="comments">
      <summary>{{ t.comments }} ({{ comments.length }})</summary>
      <div v-for="(item, index) in comments" :key="index" class="comment">
        <span>{{ formatComment(item, t) }}</span>
        <button
          type="button"
          class="icon-button"
          :aria-label="t.remove + ' · ' + item.entry + ' ' + item.line"
          :disabled="busy"
          @click="emit('remove', index)"
        >
          <X :size="14" aria-hidden="true" />
        </button>
      </div>
    </details>
    <button type="button" class="button primary" :disabled="busy || !canDraft" @click="emit('append')">
      {{ t.draft }}
    </button>
  </div>
</template>
<style scoped>
.confirm,
.comments {
  margin-right: auto;
  overflow-wrap: anywhere;
  min-width: 0;
  max-width: 100%;
}
.confirm p {
  color: var(--red);
  margin: 2px 0;
}
.comments {
  max-height: 22vh;
  overflow: auto;
  flex: 1 1 16rem;
}
.comments summary {
  cursor: pointer;
  color: var(--muted);
}
.comment {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--line);
  padding-block: 6px;
}
.comment span {
  white-space: pre-wrap;
  user-select: text;
}
</style>
