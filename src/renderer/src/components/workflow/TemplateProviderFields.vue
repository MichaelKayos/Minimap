<script setup lang="ts">
/**
 * Optionale Anbieter- und Modell-Vorgabe einer Session-Vorlage (gemini-integration/06):
 * leer heißt „wie App-Einstellung“ bzw. „Standard“. Ein eigenes gültiges Modell aus
 * einer Datei bleibt als Option sichtbar.
 */
import { computed } from 'vue'
import type { AgentProviderId } from '../../../../shared/agent-provider'
import { modelAliases, models, type SessionModel } from '../../../../shared/new-session'
import { useMessages } from '../../composables/use-i18n'
import { useOfferedModels } from '../../composables/use-offered-models'
import { modelValue, providerValue } from '../../workflow/template-tab'

const props = defineProps<{
  provider: AgentProviderId | undefined
  model: SessionModel | undefined
}>()
const emit = defineEmits<{
  provider: [value: string]
  model: [value: string]
}>()

const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)

const claudeOptions = models.map((value) => ({ value, label: modelAliases[value].name }))
const offered = useOfferedModels(() => (props.provider === 'gemini' ? 'gemini' : undefined))
const modelOptions = computed(() => {
  const geminiModelChoices = offered.value.map((value) => ({ value, label: value }))
  const base =
    props.provider === 'claude'
      ? claudeOptions
      : props.provider === 'gemini'
        ? geminiModelChoices
        : [...claudeOptions, ...geminiModelChoices]
  if (props.model && !base.some((item) => item.value === props.model)) {
    return [...base, { value: props.model, label: props.model }]
  }
  return base
})
</script>

<template>
  <div class="provider-pair">
    <label class="field">
      <span class="caption">{{ words.provider }}</span>
      <select :value="providerValue(props)" @change="emit('provider', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ words.providerDefault }}</option>
        <option value="claude">{{ t.providerSettings.claudeShort }}</option>
        <option value="gemini">{{ t.providerSettings.gemini }}</option>
      </select>
    </label>
    <label class="field">
      <span class="caption">{{ words.model }}</span>
      <select :value="modelValue(props)" @change="emit('model', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ words.modelDefault }}</option>
        <option v-for="option in modelOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.provider-pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 11px 12px;
}
</style>
