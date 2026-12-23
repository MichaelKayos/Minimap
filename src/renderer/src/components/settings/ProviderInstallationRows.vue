<script setup lang="ts">
/**
 * „Installationen“ in Anbieter › Vorgaben (app-rahmen/86, Entscheidungen 4 und 16): je Installation eine Zeile mit
 * Zustandswort und Haken, „Codex im Terminal“ nur, wenn es die Installation gibt. Die Rückfrage beim Abschalten steht
 * direkt unter der Zeile, die abgeschaltet wird; ohne eine solche (nur `direct`, `confirm-disable` vom Hauptprozess)
 * unter den Installationen. Ändert den Entwurf des Abschnitts.
 */
import { computed } from 'vue'
import type { SavePreferences } from '../../../../shared/provider-settings'
import type { ProviderTarget } from '../../../../shared/sessions/provider-target'
import type { DisableQuestion } from '../../composables/use-disable-question'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import ProviderDisableQuestion from './ProviderDisableQuestion.vue'
import SettingsRow from './SettingsRow.vue'

const draft = defineModel<SavePreferences>({ required: true })
const props = defineProps<{ question: DisableQuestion; confirming: boolean; saving: boolean }>()
const t = useMessages()
const p = computed(() => t.value.providerSettings)
const s = computed(() => t.value.settingsPage)
const store = useProviderSettingsStore()
const instances = computed(() => [...new Set(store.choices.map((item) => item.instanceId))])
const asking = computed(() => props.question.asking.value)

function stateOf(id: ProviderTarget['instanceId']): string {
  if (props.question.isWaiting(id)) return s.value.pending
  return draft.value.disabled.includes(id) ? p.value.inactive : p.value.active
}
</script>

<template>
  <h2 class="with-action" data-setting="installations">
    {{ p.installations }}<span class="scope">{{ s.allFolders }}</span>
  </h2>
  <template v-for="id in instances" :key="id">
    <SettingsRow :label="providerName(id, p)" :setting="`instance-${id}`">
      <span class="state">{{ stateOf(id) }}</span>
      <input type="checkbox" :checked="!draft.disabled.includes(id)" @change="question.toggle(id)" />
    </SettingsRow>
    <ProviderDisableQuestion
      v-if="asking === id"
      :question="s.disableQuestion(providerName(id, p))"
      :saving="saving"
      @cancel="question.cancel"
      @confirm="question.confirm"
    />
  </template>
  <SettingsRow v-if="store.supportsDirect" :label="p.direct" setting="direct">
    <input v-model="draft.direct" type="checkbox" />
  </SettingsRow>
  <ProviderDisableQuestion
    v-if="confirming && !asking"
    :question="p.confirmation"
    :saving="saving"
    @cancel="question.cancel"
    @confirm="question.confirm"
  />
</template>
