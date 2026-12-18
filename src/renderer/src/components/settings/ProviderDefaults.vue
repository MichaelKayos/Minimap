<script setup lang="ts">
/**
 * Vorgaben der Gruppe „Anbieter“ (app-rahmen/76, Entscheidung 25): „Für alle Ordner“ und
 * „Für diesen Ordner“ nebeneinander, „Letzte Auswahl pro Ordner merken“ und die Tastenkürzel.
 * Schreibt nur in den Entwurf; gespeichert wird mit „Speichern“ der Gruppe.
 */
import { providerSlots } from '../../../../shared/settings'
import { commandKeys } from '../../../../shared/commands'
import { keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import type { useSettingsStore } from '../../stores/settings'
import { computed } from 'vue'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useMessages } from '../../composables/use-i18n'
import { sameTarget, targets, type SavePreferences } from '../../../../shared/provider-settings'
import type { ProviderTarget } from '../../../../shared/sessions/provider-offer'
import { providerName } from '../../sessions/session-identity'
const actions = defineModel<ReturnType<typeof useSettingsStore>['values']['providerActions']>('actions', {
  required: true
})
const draft = defineModel<SavePreferences>({ required: true })
const store = useProviderSettingsStore()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
function label(target: ProviderTarget) {
  return providerName(target.instanceId, words.value) + ' · ' + words.value[target.kind]
}
const choices = computed(() => store.choices.filter((item) => draft.value.direct || !sameTarget(item, targets.direct)))
</script>
<template>
  <section>
    <h3>{{ words.defaults }}</h3>
    <div class="fields">
      <label class="field"
        ><span class="caption">{{ words.global }}</span>
        <select v-model="draft.primary">
          <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
        </select>
      </label>
      <label class="field"
        ><span class="caption">{{ words.folder }}</span>
        <select v-model="draft.folder">
          <option :value="null">{{ words.inherit }}</option>
          <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
        </select>
      </label>
    </div>
    <label><input v-model="draft.remember" type="checkbox" />{{ words.remember }}</label>
    <details>
      <summary>{{ words.shortcuts }}</summary>
      <label v-for="slot in providerSlots" :key="slot">
        <kbd>{{ keyLabel(commandKeys(api.host.id, slot)) }}</kbd>
        <select v-model="actions[slot]">
          <option :value="undefined">{{ words.unset }}</option>
          <option value="dialog">{{ t.sessionDialogs.newSession.title }}</option>
          <option value="settings">{{ words.title }}</option>
          <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
        </select>
      </label>
    </details>
  </section>
</template>
<style scoped src="./settings-providers.css"></style>
