<script setup lang="ts">
/** Eine Nachricht wie im Chat der App: Antworten als Markdown, deine Aufträge (ohne `author`) im Wortlaut. */
import { useRemoteText } from '../composables/use-remote-text'
import MessageText from './MessageText.vue'

defineProps<{ text: string; author?: string | undefined }>()
const t = useRemoteText()
</script>

<template>
  <div class="message" :class="{ own: !author }">
    <span class="author" :class="{ 'visually-hidden': !author }">{{ author ?? t.you }}</span>
    <MessageText v-if="author" :text="text" />
    <p v-else class="text">{{ text }}</p>
  </div>
</template>

<style scoped>
.message {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  margin-top: 18px;
}

.author {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 650;
}

.own .text {
  justify-self: end;
  min-width: 0;
  font-size: var(--text-reader);
  line-height: 1.6;
  overflow-wrap: anywhere;
  box-sizing: border-box;
  max-width: 86%;
  margin: 0;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  white-space: pre-wrap;
}
</style>
