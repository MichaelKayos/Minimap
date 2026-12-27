<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { MAX_PROMPT } from '../../../../shared/contract/values'
import type { Draft } from '../../stores/native-chat'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ draft: Draft }>()
const emit = defineEmits<{ focus: []; restoreText: [text: string] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const cancel = useTemplateRef('cancel')
const pending = shallowRef<{ text: string; retry: boolean; source: EventTarget | null }>()
const note = ref<'reused' | 'retryReview'>()
const combined = computed(() => [props.draft.text, pending.value?.text].filter(Boolean).join('\n\n'))
const tooLong = computed(() => combined.value.length > MAX_PROMPT)
function useText() {
  if (!pending.value || tooLong.value) return
  emit('restoreText', combined.value)
  note.value = pending.value.retry ? 'retryReview' : 'reused'
  pending.value = undefined
  void nextTick(() => emit('focus'))
}
function restore(text: string, retry: boolean, source: EventTarget | null) {
  pending.value = { text, retry, source }
  const draft = props.draft
  if (draft.review || draft.text || draft.references.length || draft.quote || draft.attachments.length) {
    void nextTick(() => cancel.value?.focus())
  } else useText()
}
function dismiss() {
  const source = pending.value?.source
  pending.value = undefined
  if (source instanceof HTMLElement) source.focus()
  else emit('focus')
}
watch(
  () => props.draft.text,
  (text) => {
    if (!text) note.value = undefined
  }
)
defineExpose({ restore })
</script>
<template>
  <div v-if="pending" class="restore" @keydown.esc.stop.prevent="dismiss">
    <p role="status">{{ tooLong ? t.tooLong : t.keepDraft }}</p>
    <p class="truncate" dir="auto">{{ pending.text }}</p>
    <button ref="cancel" class="button quiet" type="button" @click="dismiss">{{ t.cancel }}</button>
    <button class="button append" type="button" :disabled="tooLong" @click="useText">{{ t.append }}</button>
  </div>
  <div v-else-if="note" class="hint">
    <p role="status">{{ t[note] }}</p>
    <button
      type="button"
      class="button quiet square"
      :aria-label="t.dismiss"
      @click="
        note = undefined;
        emit('focus')
      "
    >
      <AppIcon name="close" />
    </button>
  </div>
</template>
<style scoped>
.restore,
.hint {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 6px;
  font-size: var(--text-m);
}
.restore {
  flex-wrap: wrap;
  padding: 8px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}
p {
  margin: 0;
  min-width: 0;
  flex: 1;
}
.restore p {
  flex-basis: 100%;
}
.hint,
.truncate {
  color: var(--muted);
}
</style>
