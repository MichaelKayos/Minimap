<script setup lang="ts">
/**
 * Kontext je Modell im Abschnitt „Anbieter › Ollama“ (ollama-integration/09, G7): je installiertem Modell `num_ctx`,
 * für alle Ordner, sofort in `ollamaContexts`. Ohne eigene Zahl steht 8192 da; ein Wert außerhalb der Grenzen nennt den
 * Bereich und schreibt nichts (`SettingsNumber.vue`).
 */
import { computed } from 'vue'
import {
  OLLAMA_MAX_CONTEXT,
  OLLAMA_MIN_CONTEXT,
  ollamaContextOf,
  type OllamaModel
} from '../../../../shared/sessions/ollama'
import { useMessages } from '../../composables/use-i18n'
import { withContext } from '../../settings/ollama-settings'
import { useSettingsStore } from '../../stores/settings'
import SettingsNumber from './SettingsNumber.vue'

defineProps<{ models: readonly OllamaModel[] }>()
const t = useMessages()
const own = computed(() => t.value.providerSettings.ollamaSettings)
const settings = useSettingsStore()

const contextOf = (model: string) => ollamaContextOf(settings.values.ollamaContexts, model)
const label = (model: OllamaModel) =>
  `${own.value.context(model.name)} · ${model.tools ? own.value.tools : own.value.chatOnly}`
function commit(model: string, value: number): void {
  settings.set('ollamaContexts', withContext(settings.values.ollamaContexts, model, value))
}
</script>

<template>
  <h2 class="with-action" data-setting="ollama-contexts">
    {{ own.contexts }}<span class="scope">{{ t.settingsPage.allFolders }}</span>
  </h2>
  <SettingsNumber
    v-for="model in models"
    :key="model.name"
    :label="label(model)"
    :setting="`ollama-context-${model.name}`"
    :model-value="contextOf(model.name)"
    :min="OLLAMA_MIN_CONTEXT"
    :max="OLLAMA_MAX_CONTEXT"
    @update:model-value="commit(model.name, $event)"
  />
</template>
