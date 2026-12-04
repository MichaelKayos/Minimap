<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { ClaudeCheckResult } from '../../shared/claude-check'
import type { Environment } from '../../shared/environment'
import EnvironmentView from './components/EnvironmentView.vue'
import LoadingNotice from './components/LoadingNotice.vue'
import StartPage from './components/StartPage.vue'
import StartupHint from './components/StartupHint.vue'
import { useMessages } from './i18n'

// Solange die Prüfung nicht geklappt hat, ist von der App nichts zu sehen.
const result = ref<ClaudeCheckResult>()
const checking = ref(false)
// `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt.
const environment = ref<Environment | null>()
const t = useMessages()

async function check(): Promise<void> {
  checking.value = true
  try {
    result.value = await window.minimap.app.checkClaude()
  } finally {
    checking.value = false
  }
}

onMounted(async () => {
  environment.value = await window.minimap.app.environment()
  await check()
})
</script>

<template>
  <LoadingNotice v-if="!result || environment === undefined" class="checking"
    :label="environment === undefined ? t.environment.app.opening : t.environment.app.checking" />
  <StartupHint v-else-if="!result.ok" :problem="result" :checking="checking" @retry="check" />
  <EnvironmentView v-else-if="environment" :environment="environment" />
  <StartPage v-else />
</template>

<style>
:root {
  color-scheme: dark;
  --base: #111419;
  --sidebar: #15191f;
  --surface: #1a1f27;
  --inset: #13171d;
  --hover: #242c36;
  --line: #2b333e;
  --text: #ebeff5;
  --muted: #a4afbf;
  --hidden: #7e899a;
  --accent: #b7ceff;
  --selected: #23344e;
  --amber: #f0bf78;
  --green: #83d6af;
  --blue: #a2bfff;
  --red: #ffa9ac;
  --sans: "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
  --mono: "Cascadia Mono", Consolas, Menlo, monospace;
  scrollbar-color: #3c4656 transparent;
}

body {
  margin: 0;
  background: var(--base);
  color: var(--text);
  font: 14px/1.5 var(--sans);
}

button,
input,
select,
textarea {
  font: inherit;
}

.button,
button,
input,
select,
textarea,
[tabindex] {
  outline-offset: 3px;
}

:focus-visible {
  outline: 2px solid var(--accent);
}

::selection {
  color: white;
  background: #355484;
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  box-sizing: border-box;
  min-height: 34px;
  padding: 6px 11px;
  color: inherit;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
}

.button:hover:not(:disabled) {
  border-color: #46546a;
  background: var(--hover);
}

.button:disabled {
  color: var(--muted);
  opacity: .48;
  cursor: default;
}

.button.primary {
  border-color: #c3d6ff;
  background: #c3d6ff;
  color: #17233a;
  font-weight: 650;
}

.button.primary:hover:not(:disabled) {
  border-color: #d7e4ff;
  background: #d7e4ff;
}

/* Was sich nicht ohne Weiteres zurücknehmen lässt, etwa „Beenden“ im Dialog. */
.button.danger {
  border-color: var(--red);
  background: var(--red);
  color: #3a1214;
  font-weight: 650;
}

.button.danger:hover:not(:disabled) {
  border-color: #ffc4c6;
  background: #ffc4c6;
}

/* Die Taste an einem Knopf im Dialog: „Abbrechen Esc“, „Starten Strg+Enter“. */
.button kbd {
  padding: 1px 5px;
  font: 11px/1.5 var(--sans);
  white-space: nowrap;
  border: 1px solid currentColor;
  border-radius: 4px;
}

.button.quiet {
  border-color: transparent;
  background: transparent;
  color: var(--muted);
}

.button.quiet:hover:not(:disabled) {
  background: var(--hover);
  color: var(--text);
}

.ui-icon {
  width: 16px;
  height: 16px;
  flex: none;
}

.checking {
  justify-content: center;
  padding: 64px 24px;
  text-align: center;
  color: var(--muted);
}
</style>
