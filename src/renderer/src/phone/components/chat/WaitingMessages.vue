<script setup lang="ts">
/** Deine Nachrichten, die am Rechner auf das Ende des Laufs warten, unter dem, was gerade geschieht (remote-control/64). */
import type { RemoteQueued } from '../../../../../shared/remote'
import { useRemoteText } from '../../composables/use-remote-text'
import ChatMessage from './ChatMessage.vue'

defineProps<{ waiting: RemoteQueued; locked: boolean }>()
defineEmits<{ withdraw: [message: RemoteQueued['messages'][number]]; 'go-on': [] }>()
const t = useRemoteText()
</script>

<template>
  <section :aria-label="t.waiting.title">
    <div v-for="message in waiting.messages" :key="message.id">
      <ChatMessage :text="message.text" :images="message.images" :files="message.files" />
      <div class="state">
        <span class="quiet">{{ waiting.paused ? t.waiting.paused : t.waiting.queued }}</span>
        <button type="button" class="button quiet" :disabled="locked" @click="$emit('withdraw', message)">
          {{ t.waiting.withdraw }}
        </button>
      </div>
    </div>
    <p v-if="waiting.unclear" class="bad" role="status">{{ t.refused }}</p>
    <button v-if="waiting.paused" type="button" class="button go-on" :disabled="locked" @click="$emit('go-on')">
      {{ t.waiting.goOn }}
    </button>
  </section>
</template>

<style scoped>
section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

/* Fingerbreit, aber dicht an der Nachricht. */
.state {
  display: flex;
  gap: 4px;
  align-items: center;
  justify-content: flex-end;
  margin: -2px -8px -14px 0;
}

.state .quiet {
  font-size: var(--text-s);
}

.state .button {
  padding: 0 8px;
}

.bad {
  margin: 14px 0 0;
  font-size: var(--text-m);
}

.go-on {
  justify-self: end;
  margin-top: 14px;
}
</style>
