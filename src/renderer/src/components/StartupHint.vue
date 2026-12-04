<script setup lang="ts">
import type { ClaudeProblem } from '../../../shared/claude-check'
import { useMessages } from '../i18n'

defineProps<{ problem: ClaudeProblem; checking: boolean }>()
defineEmits<{ retry: [] }>()
const t = useMessages()
</script>

<template>
  <main class="hint">
    <h1>{{ t.sessionDialogs.startupHint.title }}</h1>
    <p>{{ problem.missing }}</p>
    <!-- `action` ist ein fester Wert aus der Prüfung, kein Text für die Anzeige. -->
    <p>{{ problem.fix.action === 'Installieren' ? t.sessionDialogs.startupHint.install : t.sessionDialogs.startupHint.update }}</p>
    <pre class="command">{{ problem.fix.command }}</pre>
    <template v-if="problem.details">
      <p class="muted">{{ t.sessionDialogs.startupHint.details }}</p>
      <pre class="muted details">{{ problem.details }}</pre>
    </template>
    <button type="button" class="button primary" :disabled="checking" @click="$emit('retry')">
      {{ checking ? t.sessionDialogs.startupHint.checking : t.sessionDialogs.startupHint.retry }}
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
