<script setup lang="ts">
import type { ClaudeProblem } from '../../../shared/claude-check'

defineProps<{ problem: ClaudeProblem; checking: boolean }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <main class="hint">
    <h1>Minimap kann noch nicht starten</h1>
    <p>{{ problem.missing }}</p>
    <p>{{ problem.fix.action }} mit diesem Befehl im Terminal:</p>
    <pre class="command">{{ problem.fix.command }}</pre>
    <template v-if="problem.details">
      <p class="muted">Meldung:</p>
      <pre class="muted details">{{ problem.details }}</pre>
    </template>
    <button type="button" :disabled="checking" @click="$emit('retry')">
      {{ checking ? 'Wird geprüft …' : 'Erneut prüfen' }}
    </button>
  </main>
</template>

<style scoped>
.hint {
  max-width: 560px;
  margin: 0 auto;
  padding: 64px 24px;
}

h1 {
  font-size: 20px;
}

pre {
  padding: 10px 12px;
  background: #2a2a2a;
  border-radius: 4px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: all;
}

.details {
  max-height: 200px;
  overflow: auto;
  user-select: text;
}

.muted {
  color: #9d9d9d;
}

button {
  padding: 6px 14px;
  font: inherit;
  color: #fff;
  background: #0e639c;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
