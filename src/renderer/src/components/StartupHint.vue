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
    <button type="button" class="button primary" :disabled="checking" @click="$emit('retry')">
      {{ checking ? 'Wird geprüft …' : 'Erneut prüfen' }}
    </button>
  </main>
</template>

<style scoped>
.hint {
  width: min(660px, calc(100% - 36px));
  margin: clamp(24px, 8vh, 85px) auto;
}

h1 {
  margin: 0 0 12px;
  font-size: 29px;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

p {
  margin: 8px 0;
  color: var(--muted);
}

pre {
  padding: 10px 12px;
  color: var(--accent);
  font-family: var(--mono);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: 7px;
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
  color: var(--muted);
}
</style>
