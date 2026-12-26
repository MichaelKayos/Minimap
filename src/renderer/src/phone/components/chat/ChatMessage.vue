<script setup lang="ts">
/** Eine Nachricht wie im Chat der App: Antworten als Markdown, deine Aufträge (ohne `author`) rechts im Wortlaut. */
import { FileText, Image } from '@lucide/vue'
import { useRemoteText } from '../../composables/use-remote-text'
import CopyAnswer from './CopyAnswer.vue'
import MessageText from './MessageText.vue'

defineProps<{
  text: string
  author?: string | undefined
  /** Eine weitere Antwort desselben Agenten: Der Name ist nur noch vorgelesen. */
  follows?: boolean
  /** Ein fertiges Ergebnis; es lässt sich im Ganzen kopieren. */
  copyable?: boolean
  /** Dein Text ist noch unterwegs. */
  pending?: boolean
  /** So viele Bilder trägt deine Nachricht. */
  images?: number | undefined
  /** Die Namen ihrer Dateien. */
  files?: readonly string[] | undefined
}>()
/** Was mit einer fertigen Antwort noch geht. */
defineSlots<{ default?(): unknown }>()
const t = useRemoteText()
</script>

<template>
  <div class="message" :class="{ own: !author, follows, pending }">
    <h2 class="author" :class="{ 'visually-hidden': !author || follows }">{{ author ?? t.you }}</h2>
    <MessageText v-if="author" :text="text" :copyable="copyable" />
    <p v-else class="text">{{ text }}</p>
    <span v-if="images" class="quiet images"
      ><Image :size="14" aria-hidden="true" />{{ t.images.attached(images) }}</span
    >
    <span v-for="name in files" :key="name" class="quiet images"
      ><FileText :size="14" aria-hidden="true" />{{ name }}</span
    >
    <span v-if="pending" class="quiet sending">{{ t.sending }}</span>
    <div v-if="author && copyable" class="more"><CopyAnswer :text="text" /><slot /></div>
  </div>
</template>

<style scoped>
.message {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  margin-top: 22px;
}

.message.follows {
  margin-top: 10px;
}

.message .author {
  margin: 0;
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

/* Fingerbreit, aber ohne die Lücke zur nächsten Nachricht zu vergrößern. */
.more {
  display: flex;
  gap: 4px;
  align-items: center;
  margin: -4px 0 -14px -8px;
}

.images {
  overflow-wrap: anywhere;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  justify-self: end;
  font-size: var(--text-s);
}

.sending {
  justify-self: end;
  font-size: var(--text-s);
}
</style>
