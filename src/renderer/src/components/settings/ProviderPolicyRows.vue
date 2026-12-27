<script setup lang="ts">
/**
 * „Regeln“ mit „Dieser Ordner“ in Anbieter › Vorgaben (app-rahmen/86, Entscheidung 16): ob der Ordner eigene
 * Einschränkungen hat und welche. Ändert den Entwurf des Abschnitts.
 */
import { computed } from 'vue'
import type { SavePreferences } from '../../../../shared/provider-settings'
import { useMessages } from '../../composables/use-i18n'
import SettingsRow from './SettingsRow.vue'

const draft = defineModel<SavePreferences>({ required: true })
const t = useMessages()
const p = computed(() => t.value.providerSettings)
const s = computed(() => t.value.settingsPage)
const rows = ['trusted', 'readOnly', 'autonomous', 'handoffs'] as const
const label = (key: (typeof rows)[number]): string => (key === 'autonomous' ? p.value.automation : p.value[key])

/** An mit vorsichtigen Rechten, aus ohne Regeln. */
function manage(): void {
  draft.value.policy = draft.value.policy
    ? null
    : { trusted: false, autonomous: false, handoffs: false, readOnly: true }
}
</script>

<template>
  <h2 class="with-action" data-setting="policy">{{ s.rules }}<span class="scope">{{ s.folderScope }}</span></h2>
  <SettingsRow :label="p.managed" setting="managed">
    <input type="checkbox" :checked="!!draft.policy" @change="manage" />
  </SettingsRow>
  <template v-if="draft.policy">
    <SettingsRow v-for="key in rows" :key="key" :label="label(key)" :setting="`policy-${key}`">
      <input v-model="draft.policy[key]" type="checkbox" />
    </SettingsRow>
  </template>
</template>
