<script setup lang="ts">
// Der Systemprompt des letzten Laufs einer Ollama-Session in den Session-Details (G17, ollama-integration/08):
// eingeklappt, erst nach einem Lauf. Den Prompt baut die Schleife im Hauptprozess.
import { computed, onMounted, ref } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ sessionId: SessionId }>()
const messages = useMessages()
const label = computed(() => messages.value.nativeOptions.systemPrompt)
const prompt = ref<string | null>(null)

onMounted(async () => {
  try {
    prompt.value = await api.ollama.prompt(props.sessionId)
  } catch {
    prompt.value = null
  }
})
</script>

<template>
  <details v-if="prompt" class="system-prompt">
    <summary>{{ label }}</summary>
    <pre tabindex="0" :aria-label="label">{{ prompt }}</pre>
  </details>
</template>

<style scoped>
.system-prompt {
  border-top: 1px solid var(--composer-edge);
  padding-top: 12px;
}
summary {
  cursor: pointer;
  color: var(--composer-label);
  font-size: var(--text-s);
}
pre {
  margin: 6px 0 0;
  max-height: 12em;
  overflow: auto;
  padding: 6px 9px;
  border-radius: var(--radius-m);
  background: var(--composer-control);
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  user-select: text;
}
</style>
