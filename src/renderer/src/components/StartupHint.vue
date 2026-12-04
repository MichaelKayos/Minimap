<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ClaudeProblem } from '../../../shared/claude-check'
import { api } from '../app/api'
import { useMessages } from '../i18n'

const props = defineProps<{ problem: ClaudeProblem; checking: boolean }>()
defineEmits<{ retry: [] }>()
const t = useMessages()
/** Wo der Befehl hingehört: unter Windows PowerShell, sonst das Terminal (U18). */
const howTo = computed(() => {
  const texts = t.value.sessionDialogs.startupHint
  return texts[props.problem.fix.kind](texts.shell[api.host.id])
})
/** Die Seite zur Installation. Links öffnet der Hauptprozess im Browser. */
const HELP_URL = 'https://code.claude.com/docs/en/setup'
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

function copy(): void {
  api.clipboard.writeText(props.problem.fix.command)
  copied.value = true
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <main class="hint">
    <h1>{{ t.sessionDialogs.startupHint.title }}</h1>
    <p>{{ problem.missing }}</p>
    <p>{{ howTo }}</p>
    <div class="command-row">
      <pre class="command">{{ problem.fix.command }}</pre>
      <button type="button" class="button copy" @click="copy">
        {{ copied ? t.sessionDialogs.startupHint.copied : t.sessionDialogs.startupHint.copy }}
      </button>
    </div>
    <p v-if="problem.fix.kind === 'install'">
      <a :href="HELP_URL" target="_blank" rel="noreferrer">{{ t.sessionDialogs.startupHint.help }}</a>
    </p>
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
  font-size: var(--text-display);
  line-height: 1.2;
  letter-spacing: -0.035em;
}

p {
  margin: 8px 0;
  color: var(--muted);
}

.command-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.command-row pre {
  flex: 1;
  margin: 0;
}

a {
  color: var(--accent);
}

pre {
  padding: 10px 12px;
  color: var(--accent);
  font-family: var(--mono);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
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
