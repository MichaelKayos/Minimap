<script setup lang="ts">
/** Der Speicherort als Zeile unter Einstellungen › Ordner; beim Bau ein Feld in `EnvironmentFileFields.vue`. */
import { ref } from 'vue'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { DEFAULT_LOCATION, validLocation } from './ablage'
import { useTexts } from './texte'

const location = defineModel<string>({ required: true })
const t = useTexts()
const words = useMessages()
const draft = ref(location.value)
const invalid = ref(false)

function apply(): void {
  const next = draft.value.trim().replace(/[\\/]+$/, '') || DEFAULT_LOCATION
  invalid.value = !validLocation(next)
  if (invalid.value) return
  location.value = draft.value = next.replaceAll('\\', '/')
}
</script>

<template>
  <SettingsRow
    :label="invalid ? `${t.location} (${words.environmentFile.invalidField})` : t.location"
    setting="environment-whiteboards"
  >
    <input v-model="draft" name="whiteboards" type="text" maxlength="400" spellcheck="false" @change="apply" />
  </SettingsRow>
</template>

<style scoped>
input {
  width: min(100%, 320px);
  font-family: var(--mono);
}
</style>
