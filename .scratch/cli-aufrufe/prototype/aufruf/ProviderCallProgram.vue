<script setup lang="ts">
/**
 * „Programm“ im Teil „Aufruf“ (cli-aufrufe/09, Q2, Spec „Programmsuche“): der gefundene oder gewählte Pfad mit Version
 * und Zustand als Wort, „Datei wählen“ (nur der Dateidialog des Fensters liefert den Pfad) und „Zurücksetzen“ auf
 * automatisch. Nach `ProviderExecutable.vue`, für jeden Anbieter statt nur für die Codex-Terminals; die Knöpfe und
 * Wörter kommen aus `texte.ts`, die Version aus `providerSettings`.
 */
import { computed, ref } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import { programActions, programs } from './programm'
import { useCallWords } from './texte'

const props = defineProps<{ provider: ProgramProvider }>()
const t = useMessages()
const p = computed(() => t.value.providerSettings)
const words = useCallWords()
const busy = ref(false)
const program = computed(() => programs[props.provider])
const failed = computed(() => program.value.state !== 'ready')
const shownPath = computed(() => program.value.chosen ?? program.value.file)
const stateWord = computed(() =>
  program.value.state === 'ready' ? words.value.states.ready : words.value.reasons[program.value.state]
)

async function run(action: 'choose' | 'reset'): Promise<void> {
  busy.value = true
  try {
    await programActions[action](props.provider)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="settings-row call-program" role="group" :aria-label="words.program" data-setting="call-program">
    <span class="settings-row-label">
      <span>{{ words.program }}</span>
      <small class="settings-row-scope">{{ program.chosen ? words.chosen : words.automatic }}</small>
    </span>
    <span class="settings-row-control call-program-control">
      <span class="call-program-file">
        <code v-if="shownPath" class="call-path">{{ shownPath }}</code>
        <span class="state" :class="{ error: failed }" role="status"
          >{{ stateWord }}<template v-if="!failed && program.version"> · {{ p.version }} {{ program.version }}</template></span
        >
      </span>
      <span class="call-program-actions">
        <button class="button" type="button" :disabled="busy" @click="run('choose')">{{ words.choose }}</button>
        <button class="button quiet" type="button" :disabled="busy || !program.chosen" @click="run('reset')">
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
