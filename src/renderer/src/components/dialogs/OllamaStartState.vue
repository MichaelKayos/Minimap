<script setup lang="ts">
// Der Zustand von Ollama im Dialog „Neue Session“ als Wort, mit dem Befehl, der ihn behebt, zum Kopieren (G19), und
// ohne Installation dem Link zum Download (ollama-integration/08). Bereit: keine Zeile.
import { computed, ref, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { ollamaCommand, type OllamaStartState } from '../../sessions/ollama-start'

const props = defineProps<{ state: OllamaStartState; locked: boolean }>()
const emit = defineEmits<{ recheck: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.sessionDialogs.newSession.ollama)
const blocked = computed(() => props.state === 'missing' || props.state === 'stopped' || props.state === 'empty')
const command = computed(() => ollamaCommand(props.state))
const copied = ref(false)
const copyLabel = computed(() => (copied.value ? t.value.copied : t.value.copy))
watch(command, () => (copied.value = false))

async function copy(): Promise<void> {
  if (command.value) copied.value = (await api.clipboard.writeText(command.value)).ok
}

function download(): void {
  api.app.openExternal({ url: 'https://' + t.value.install })
}
</script>

<template>
  <template v-if="state !== 'ready'">
    <p class="ollama-state" role="status">
      <span class="state-dot" :class="{ blocked }" aria-hidden="true"></span>
      <strong>{{ t.states[state] }}</strong>
      <button v-if="state === 'missing'" type="button" class="button quiet download" @click="download">
        {{ t.install }}
      </button>
      <button type="button" class="button quiet recheck" :disabled="locked" @click="emit('recheck')">
        {{ t.recheck }}
      </button>
    </p>
    <div v-if="command" class="ollama-command">
      <code>{{ command }}</code>
      <button type="button" class="button copy" @click="copy">{{ copyLabel }}</button>
    </div>
  </template>
</template>

<style scoped>
.ollama-state {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
}

.ollama-state .download {
  font-family: var(--mono);
}

.ollama-state .recheck {
  margin-left: auto;
}

.state-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: var(--hidden);
}

.state-dot.blocked {
  background: var(--amber);
}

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
