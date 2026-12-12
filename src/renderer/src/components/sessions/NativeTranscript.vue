<script setup lang="ts">
import { computed, ref } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import type { NativeRow } from '../../composables/use-native-stream'
import NativeActivity from './NativeActivity.vue'
defineProps<{ rows: NativeRow[]; texts: Map<string, string>; ready: boolean; provider?: string | undefined }>()
defineEmits<{ quote: [text: string]; review: [sequence: number, trigger: HTMLElement] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const copied = ref<string>()
const copyFailed = ref(false)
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
  <div class="column transcript">
    <p v-if="!rows.length && ready" class="empty">{{ t.empty }}</p>
    <template v-for="row in rows" :key="row.id">
      <NativeActivity
        v-if="row.kind === 'event'"
        :event="row.event"
        @review="(sequence, trigger) => $emit('review', sequence, trigger)"
      />
      <article v-else-if="texts.has(row.id)" :class="row.kind" :aria-label="row.kind === 'user' ? t.you : provider">
        <p dir="auto">{{ texts.get(row.id) }}</p>
        <div class="tools">
          <button class="button quiet" type="button" @click="copy(row.id, texts.get(row.id) ?? '')">
            {{ copied === row.id ? t.copied : t.copy }}
          </button>
          <button class="button quiet" type="button" @click="$emit('quote', texts.get(row.id) ?? '')">
            {{ t.reply }}
          </button>
        </div>
      </article>
    </template>
    <p v-if="copyFailed" role="alert">{{ t.copyFailed }}</p>
  </div>
</template>
<style scoped>
.tools {
  display: flex;
  align-items: center;
  min-width: 0;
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
</style>
