<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Ollama“ (ollama-integration/09, G23; in Zeilen nach app-rahmen/86): Zustand als Wort mit
 * Version, Port, Standardmodell, Kontext je Modell (`ProviderOllamaContexts.vue`) und eigene MCP-Server
 * (`ProviderOllamaServers.vue`, ollama-integration/11). Port und Kontext gelten für alle Ordner, das Standardmodell
 * auch für diesen Ordner. Jedes Feld schreibt sofort in die Einstellungen (`settings.set`); ein neuer Port prüft gleich
 * neu. Den Zustand fragt der Abschnitt beim Erscheinen und auf Knopfdruck; läuft Ollama nicht, steht der Befehl zum
 * Starten zum Kopieren daneben wie im Dialog „Neue Session“ (ollama-integration/08). Darunter das Werkzeugangebot je
 * Profil, nur lesend aus `src/shared` (cli-aufrufe/31, Q16, Q41: kein Weg, kein Vertrag).
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { OLLAMA_TABLE } from '../../../../shared/cli-calls/profile-overrides'
import { previewProfiles } from '../../../../shared/cli-calls/profile-preview'
import { OLLAMA_MAX_PORT, type OllamaStatus } from '../../../../shared/sessions/ollama'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { ollamaCommand, ollamaStartState } from '../../sessions/ollama-start'
import { modelChoices } from '../../settings/ollama-settings'
import { useEnvironmentStore } from '../../stores/environment'
import { useSettingsStore } from '../../stores/settings'
import OllamaCommand from '../sessions/OllamaCommand.vue'
import ProviderCallProfiles from './ProviderCallProfiles.vue'
import ProviderOllamaContexts from './ProviderOllamaContexts.vue'
import ProviderOllamaServers from './ProviderOllamaServers.vue'
import SettingsNumber from './SettingsNumber.vue'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const words = computed(() => t.value.providerSettings)
const own = computed(() => words.value.ollamaSettings)
const settings = useSettingsStore()
const environments = useEnvironmentStore()
const folder = computed(() => environments.environment?.path)

const profiles = previewProfiles(OLLAMA_TABLE, {})

const status = shallowRef<OllamaStatus>()
const checking = ref(false)
const failed = ref(false)
let asked = 0
/** Nur die letzte Antwort zählt: Ein neuer Port kann eine ältere Prüfung überholen. */
async function check(): Promise<void> {
  const mine = ++asked
  checking.value = true
  try {
    const reply = await api.ollama.status()
    if (mine === asked) status.value = reply
    if (mine === asked) failed.value = false
  } catch {
    if (mine === asked) status.value = undefined
    if (mine === asked) failed.value = true
  } finally {
    if (mine === asked) checking.value = false
  }
}
onMounted(check)

const stateWord = computed(() => {
  if (checking.value) return words.value.waiting
  if (failed.value) return words.value.failed
  if (!status.value) return words.value.idle
  return status.value.modelsReason === 'unreadable'
    ? words.value.ollamaModelsUnreadable
    : words.value.ollamaStates[status.value.availability.state]
})
const version = computed(() => {
  const availability = status.value?.availability
  return !checking.value && availability?.state === 'ready' ? availability.version : undefined
})
const command = computed(() => {
  const state = !checking.value && status.value ? ollamaStartState(status.value) : undefined
  return state === 'stopped' ? ollamaCommand(state) : undefined
})

function commitPort(value: number): void {
  if (value === settings.values.ollamaPort) return
  settings.set('ollamaPort', value)
  void check()
}

const models = computed(() => status.value?.models ?? [])
const folderModel = computed(
  () => (folder.value ? settings.values.ollamaFolderModels[folder.value] : undefined) ?? null
)
const choices = computed(() => modelChoices(models.value, [settings.values.ollamaModel, folderModel.value]))
function choiceLabel(choice: { name: string; tools: boolean | null }): string {
  if (choice.tools === null) return choice.name
  return `${choice.name} — ${choice.tools ? own.value.tools : own.value.chatOnly}`
}
const picked = (event: Event): string | null => (event.target as HTMLSelectElement).value || null
function chooseGlobal(event: Event): void {
  settings.set('ollamaModel', picked(event))
}
/** Nur der Eintrag dieses Ordners: Vor der ersten Antwort bleiben die anderen Ordner erhalten (`setEntry`). */
function chooseFolder(event: Event): void {
  if (folder.value) settings.setEntry('ollamaFolderModels', folder.value, picked(event) ?? undefined)
}
</script>

<template>
  <SettingsRow :label="own.state" setting="ollama-state" group>
    <span class="state" role="status"
      >{{ stateWord }}<template v-if="version"> · {{ words.version }} {{ version }}</template></span
    >
    <OllamaCommand v-if="command" :command="command" />
    <button type="button" class="button recheck" :disabled="checking" @click="check">{{ own.recheck }}</button>
  </SettingsRow>
  <SettingsNumber
    :label="own.port"
    setting="ollama-port"
    scope="all"
    :model-value="settings.values.ollamaPort"
    :min="1"
    :max="OLLAMA_MAX_PORT"
    @update:model-value="commitPort"
  />
  <SettingsRow :label="own.model" setting="ollama-model" scope="all">
    <select class="model-global" :value="settings.values.ollamaModel ?? ''" @change="chooseGlobal">
      <option value="">{{ own.none }}</option>
      <option v-for="choice in choices" :key="choice.name" :value="choice.name">{{ choiceLabel(choice) }}</option>
    </select>
  </SettingsRow>
  <SettingsRow v-if="folder" :label="own.model" setting="ollama-folder-model" scope="folder">
    <select class="model-folder" :value="folderModel ?? ''" @change="chooseFolder">
      <option value="">{{ words.inherit }}</option>
      <option v-for="choice in choices" :key="choice.name" :value="choice.name">{{ choiceLabel(choice) }}</option>
    </select>
  </SettingsRow>
  <ProviderOllamaContexts v-if="models.length" :models="models" />
  <ProviderOllamaServers />
  <ProviderCallProfiles :profiles="profiles" />
</template>
