<script setup lang="ts">
// Der Zustand von Ollama im Dialog „Neue Session“ als Wort, mit dem Befehl, der ihn behebt, zum Kopieren (G19), und
// ohne Installation dem Link zum Download (ollama-integration/08). Bereit: keine Zeile.
import { computed } from 'vue'
import { OLLAMA_DOWNLOAD_URL } from '../../../../shared/sessions/ollama'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { ollamaCommand, type OllamaStartState } from '../../sessions/ollama-start'
import OllamaCommand from '../sessions/OllamaCommand.vue'

const props = defineProps<{ state: OllamaStartState; locked: boolean }>()
const emit = defineEmits<{ recheck: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.sessionDialogs.newSession.ollama)
const blocked = computed(
  () =>
    props.state === 'missing' || props.state === 'stopped' || props.state === 'empty' || props.state === 'unreadable'
)
const command = computed(() => ollamaCommand(props.state))
function download(): void {
  api.app.openExternal({ url: OLLAMA_DOWNLOAD_URL })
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
    <OllamaCommand v-if="command" :command="command" />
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
</style>
