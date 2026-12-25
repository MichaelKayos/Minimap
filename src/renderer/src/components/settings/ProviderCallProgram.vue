<script setup lang="ts">
/**
 * „Programm“ im Teil „Aufruf“ (cli-aufrufe/10, Q2, Spec „Programmsuche“): der gefundene oder gewählte Pfad mit Zustand
 * als Wort und, wenn `--version` sie lesbar nennt, der Version (Q18), „Datei wählen“ (nur der Dateidialog des Fensters liefert den Pfad) und „Zurücksetzen“ auf automatisch.
 * Ersetzt den Teil „Programm“ der Codex-Terminals in Verbindungen und Diagnose, für jeden Anbieter.
 */
import { computed, ref } from 'vue'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import type { ProgramProvider } from '../../../../shared/cli-calls/providers'
import { useCliCallsStore } from '../../stores/cli-calls'

const props = defineProps<{ provider: ProgramProvider }>()
const t = useCliCallMessages()
const words = computed(() => t.value.cliCalls.view)
const store = useCliCallsStore()
const busy = ref(false)
const program = computed(() => store.programs[props.provider])
const file = computed(() => (program.value && 'file' in program.value ? program.value.file : undefined))
const reason = computed(() => (program.value && 'reason' in program.value ? program.value.reason : undefined))
const version = computed(() => (program.value && 'version' in program.value ? program.value.version : undefined))
const unanswered = computed(() => !!program.value && 'unanswered' in program.value && !!program.value.unanswered)
const stateWord = computed(() => {
  if (unanswered.value) return words.value.reasons.unanswered
  if (file.value) return words.value.states.ready + (version.value ? ` · ${words.value.version} ${version.value}` : '')
  return reason.value && reason.value !== 'canceled' ? words.value.reasons[reason.value] : ''
})

async function run(action: 'choose' | 'reset'): Promise<void> {
  busy.value = true
  try {
    await store.program(props.provider, action)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="settings-row call-program" role="group" :aria-label="words.program" data-setting="call-program">
    <span class="settings-row-label">
      <span>{{ words.program }}</span>
      <small class="settings-row-scope">{{ program?.chosen ? words.chosen : words.automatic }}</small>
    </span>
    <span class="settings-row-control call-program-control">
      <span class="call-program-file">
        <code v-if="file" class="call-path">{{ file }}</code>
        <span v-if="stateWord" class="state" :class="{ error: !file || unanswered }" role="status">{{
          stateWord
        }}</span>
      </span>
      <span class="call-program-actions">
        <button class="button" type="button" :disabled="busy" @click="run('choose')">{{ words.choose }}</button>
        <button class="button quiet" type="button" :disabled="busy || !program?.chosen" @click="run('reset')">
          {{ words.reset }}
        </button>
      </span>
    </span>
  </div>
</template>

<style scoped>
.call-program {
  align-items: flex-start;
  padding: 10px 0;
}

.call-program-control {
  display: grid;
  justify-items: end;
  gap: 6px;
  min-width: 0;
  max-width: 75%;
}

.call-program-file {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: baseline;
  gap: 2px 10px;
  min-width: 0;
}

.call-path {
  font: var(--text-s) / 1.4 var(--mono);
  overflow-wrap: anywhere;
  text-align: right;
  user-select: text;
}

.call-program-actions {
  display: flex;
  gap: 6px;
}
</style>
