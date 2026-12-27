<script setup lang="ts">
// Der Befehl, der einen Zustand von Ollama behebt, zum Kopieren (G19): im Dialog „Neue Session“ und unter
// „Anbieter › Ollama“ derselbe Block (ollama-integration/08).
import { computed, ref, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ command: string }>()
const messages = useMessages()
const t = computed(() => messages.value.sessionDialogs.newSession.ollama)
const copied = ref(false)
watch(
  () => props.command,
  () => (copied.value = false)
)

async function copy(): Promise<void> {
  copied.value = (await api.clipboard.writeText(props.command)).ok
}
</script>

<template>
  <div class="ollama-command">
    <code>{{ command }}</code>
    <button type="button" class="button copy" @click="copy">{{ copied ? t.copied : t.copy }}</button>
  </div>
</template>

<style scoped>
.ollama-command {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.ollama-command code {
  flex: 1;
  min-width: 0;
  font: var(--text-m) / 1.4 var(--mono);
  user-select: all;
  overflow-wrap: anywhere;
}
</style>
