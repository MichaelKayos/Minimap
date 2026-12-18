<script setup lang="ts">
/**
 * „Installationen“ der Gruppe Anbieter (app-rahmen/76): je Installation ein Schalter und
 * „Codex im Terminal“ im Entwurf; Verbindungen und Diagnose prüfen ohne den Entwurf.
 */
import { computed } from 'vue'
import type { SavePreferences } from '../../../../shared/provider-settings'
import type { ProviderTarget } from '../../../../shared/sessions/provider-offer'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import ProviderConnections from './ProviderConnections.vue'
import ProviderDiagnostics from './ProviderDiagnostics.vue'

const draft = defineModel<SavePreferences>({ required: true })
const store = useProviderSettingsStore()
const t = useMessages()
const words = computed(() => t.value.providerSettings)
const instances = computed(() => [...new Set(store.choices.map((item) => item.instanceId))])

function toggle(id: ProviderTarget['instanceId']): void {
  const ids = draft.value.disabled
  if (ids.includes(id)) ids.splice(ids.indexOf(id), 1)
  else ids.push(id)
}
</script>

<template>
  <section>
    <h3>{{ words.installations }}</h3>
    <div class="instances">
      <label v-for="id in instances" :key="id"
        ><input type="checkbox" class="instance" :checked="!draft.disabled.includes(id)" @change="toggle(id)" />{{
          providerName(id, words)
        }}
        · {{ draft.disabled.includes(id) ? words.inactive : words.active }}</label
      >
    </div>
    <label v-if="store.supportsDirect"
      ><input v-model="draft.direct" type="checkbox" class="direct" />{{ words.direct }}</label
    >
    <ProviderConnections />
    <ProviderDiagnostics />
  </section>
</template>

<style scoped src="./settings-providers.css"></style>
