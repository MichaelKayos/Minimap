<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { ClaudeCheckResult } from '../../shared/claude-check'
import type { Environment } from '../../shared/environment'
import EnvironmentView from './components/EnvironmentView.vue'
import StartPage from './components/StartPage.vue'
import StartupHint from './components/StartupHint.vue'

// Solange die Prüfung nicht geklappt hat, ist von der App nichts zu sehen.
const result = ref<ClaudeCheckResult>()
const checking = ref(false)
// `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt.
const environment = ref<Environment | null>()

async function check(): Promise<void> {
  checking.value = true
  try {
    result.value = await window.minimap.checkClaude()
  } finally {
    checking.value = false
  }
}

onMounted(async () => {
  environment.value = await window.minimap.windowEnvironment()
  await check()
})
</script>

<template>
  <p v-if="!result || environment === undefined" class="checking">claude wird geprüft …</p>
  <StartupHint v-else-if="!result.ok" :problem="result" :checking="checking" @retry="check" />
  <EnvironmentView v-else-if="environment" :environment="environment" />
  <StartPage v-else />
</template>

<style>
:root {
  color-scheme: dark;
}

body {
  margin: 0;
  background: #1e1e1e;
  color: #cccccc;
  font: 14px/1.5 system-ui, sans-serif;
}

/* Der schlichte Knopf in den Leisten des Umgebungs-Fensters. */
.button {
  padding: 3px 10px;
  font: inherit;
  color: inherit;
  background: #3c3c3c;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}

.button:disabled {
  color: #9d9d9d;
  cursor: default;
}

.checking {
  padding: 64px 24px;
  text-align: center;
  color: #9d9d9d;
}
</style>
