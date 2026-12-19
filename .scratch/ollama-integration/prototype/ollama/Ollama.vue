<script setup lang="ts">
// Clickdummy ollama-integration/03. Zwei Szenen: „Neue Session“ mit Ollama (Zustände von Ollama) und die Ollama-Session
// im echten nativen Chat. Der Zustand im Panel wählt die Szene; Randfälle laden andere Chatdaten (daten.ts).
import { computed, ref } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import OllamaStart from './OllamaStart.vue'
import SessionAllow from './SessionAllow.vue'
import OllamaSessionWords from './OllamaSessionWords.vue'
import { cwd, sessionId, title } from './daten'
import type { OllamaState } from './modelle'

const { state, isOn, load } = useClickdummy()
const startStates: Record<string, OllamaState> = {
  start: 'ready',
  'nicht-installiert': 'missing',
  'laeuft-nicht': 'stopped',
  'keine-modelle': 'empty',
  'ohne-werkzeuge': 'no-tools'
}
const ollamaState = computed(() => startStates[state.value])
const allowed = ref(false)
</script>

<template>
  <main class="ollama-clickdummy">
    <OllamaStart v-if="ollamaState" :key="state" :state="ollamaState" :load="load" @start="state = 'chat'" />
    <template v-else>
      <NativeChat :session-id="sessionId" :title="title" :cwd="cwd" class="chat" />
      <SessionAllow @allowed="allowed = true" />
      <OllamaSessionWords :allowed="allowed" :chat-only="isOn('nur-chat')" />
    </template>
  </main>
</template>

<style scoped>
.ollama-clickdummy {
  height: 100dvh;
  background: var(--base);
}

.chat {
  height: 100dvh;
  max-width: 980px;
  margin: 0 auto;
}
</style>
