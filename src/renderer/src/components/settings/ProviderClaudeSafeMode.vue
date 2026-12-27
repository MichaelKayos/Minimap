<script setup lang="ts">
/**
 * Zeile „Claude Code im abgesicherten Modus starten“ in Anbieter › Vorgaben (agenten-zugriff/11, Entscheidung vom
 * 2026-12-21): setzt `--safe-mode` sofort, für alle Ordner, ohne den Entwurf des Abschnitts. Den Server
 * `minimap` bekommen die Turns auch damit (agenten-zugriff/27).
 * Seit cli-aufrufe/08 steht der Wert als Eintrag `safe-mode` von Chat, Prüfung, Proben und Kontingent in
 * `cli-calls.json` (`CLAUDE_SAFE_MODE_PATHS`, Q29); ein Schalter für alle vier, aus setzt alle auf die Vorgabe zurück.
 * Der Hauptprozess schreibt alle oder keinen (cli-aufrufe/55); scheitert es, steht „Nicht gespeichert“ daneben. Gilt er
 * nur auf einem Teil der Wege, ist der Haken unbestimmt und das Wort „teils an“; ein Klick setzt ihn dann auf allen.
 * Die Zeile folgt `cliCalls.changed`.
 */
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { SafeModeState } from '../../../../shared/cli-calls/safe-mode'
import { api } from '../../app/api'
import { useCliCallMessages } from '../../composables/use-cli-call-messages'
import { useCliCallsStore } from '../../stores/cli-calls'
import { latest } from '../../util/latest'
import SettingsRow from './SettingsRow.vue'

const t = useCliCallMessages()
const calls = useCliCallsStore()
const p = computed(() => t.value.providerSettings)
const words = computed(() => t.value.cliCalls.view)
const state = ref<SafeModeState>('off')
const unsaved = ref(false)

const next = latest()
async function load(): Promise<void> {
  const isLast = next()
  const read = await Promise.resolve()
    .then(() => api.cliCalls.safeMode())
    .catch(() => undefined)
  if (read && isLast()) state.value = read.state
}

async function toggle(checked: boolean): Promise<void> {
  // Der Haken folgt dem Klick und geht zurück, wenn das Schreiben scheitert.
  const before = state.value
  state.value = checked ? 'on' : 'off'
  unsaved.value = 'reason' in (await calls.setClaudeSafeMode(checked))
  if (unsaved.value) state.value = before
  await load()
}

let unfollow: (() => void) | undefined
onMounted(() => {
  unfollow = api.cliCalls.onChanged(() => void load())
  void load()
})
onUnmounted(() => unfollow?.())
</script>

<template>
  <SettingsRow :label="p.claudeSafeMode" setting="claude-safe-mode" scope="all">
    <span v-if="unsaved" class="state error" role="status">{{ words.reasons.unsaved }}</span>
    <span v-else-if="state === 'mixed'" class="state" role="status">{{ words.states.mixed }}</span>
    <input
      type="checkbox"
      name="claude-safe-mode"
      :checked="state === 'on'"
      :indeterminate="state === 'mixed'"
      @change="toggle(($event.target as HTMLInputElement).checked)"
    />
  </SettingsRow>
</template>
