<script setup lang="ts">
// Zustand der Verbindung im Dialog „Neue Session“ mit Anmelden, erneut Prüfen und Trennen, darunter bei Claude Code
// der Hinweis zur Abrechnung (aus `NewAgentOptions.vue`).
import { useMessages } from '../../composables/use-i18n'

type Method = 'connection' | 'signIn' | 'cancelSignIn'
defineProps<{
  status: string
  ready: boolean
  action: { method: Method; label: string } | undefined
  checkLocked: boolean
  canDisconnect: boolean
  locked: boolean
  hint?: string | undefined
}>()
const emit = defineEmits<{ check: [method: Method]; disconnect: [] }>()
const t = useMessages()
</script>

<template>
  <div class="access">
    <div class="provider-summary">
      <span role="status" aria-atomic="true" :class="{ ready }">{{ status }}</span>
    </div>
    <button
      v-if="action"
      class="button"
      :class="{ 'sign-in': action.method === 'signIn' }"
      type="button"
      :disabled="checkLocked"
      @click="emit('check', action.method)"
    >
      {{ action.label }}
    </button>
    <button
      v-if="canDisconnect"
      class="button quiet sign-out"
      type="button"
      :disabled="locked"
      @click="emit('disconnect')"
    >
      {{ t.nativeChat.nativeManagement.disconnect }}
    </button>
  </div>
  <small v-if="hint" class="claude-hint">{{ hint }}</small>
</template>

<style scoped>
.access {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  grid-column: 1 / -1;
}
.provider-summary {
  flex: 1 1 230px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
[role='status'] {
  color: var(--muted);
  font-size: var(--text-m);
}
.ready {
  margin-left: auto;
}
.claude-hint {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  grid-column: 1/-1;
}
</style>
