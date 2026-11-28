<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { ClaudeCheckResult } from '../../shared/claude-check'
import StartupHint from './components/StartupHint.vue'

// Solange die Prüfung nicht geklappt hat, ist von der App nichts zu sehen.
const result = ref<ClaudeCheckResult>()
const checking = ref(false)

async function check(): Promise<void> {
  checking.value = true
  try {
    result.value = await window.minimap.checkClaude()
  } finally {
    checking.value = false
  }
}

onMounted(check)
</script>

<template>
  <p v-if="!result" class="checking">claude wird geprüft …</p>
  <StartupHint v-else-if="!result.ok" :problem="result" :checking="checking" @retry="check" />
  <!-- Startseite -->
  <main v-else></main>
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

.checking {
  padding: 64px 24px;
  text-align: center;
  color: #9d9d9d;
}
</style>
