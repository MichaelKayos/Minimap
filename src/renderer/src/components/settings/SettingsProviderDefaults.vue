<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Vorgaben“ (app-rahmen/86, Entscheidungen 4, 9 und 16; Entwurf aus app-rahmen/83): Standard-
 * Anbieter, Tastenkürzel, Installationen und Regeln für diesen Ordner in Zeilen, ohne „Speichern“. Jede Änderung
 * schreibt kurz danach über den Entwurf (`use-provider-draft.ts`, `use-provider-autosave.ts`); schaltet sie eine
 * Installation ab, fragt der Abschnitt direkt unter ihrer Zeile (`use-disable-question.ts`). Verbindungen und Diagnose
 * stehen im Abschnitt daneben (`SettingsProviderChecks.vue`).
 */
import { computed } from 'vue'
import { keyLabel } from '../../../../shared/command-keys'
import { commandKeys } from '../../../../shared/commands'
import { sameTarget, targets } from '../../../../shared/provider-settings'
import type { ProviderTarget } from '../../../../shared/sessions/provider-target'
import { providerSlots } from '../../../../shared/settings'
import { api } from '../../app/api'
import { useDisableQuestion } from '../../composables/use-disable-question'
import { useMessages } from '../../composables/use-i18n'
import { useProviderAutosave } from '../../composables/use-provider-autosave'
import { useProviderDraft } from '../../composables/use-provider-draft'
import { providerName } from '../../sessions/session-identity'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import ProviderClaudeSafeMode from './ProviderClaudeSafeMode.vue'
import ProviderInstallationRows from './ProviderInstallationRows.vue'
import ProviderPolicyRows from './ProviderPolicyRows.vue'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const p = computed(() => t.value.providerSettings)
const s = computed(() => t.value.settingsPage)
const store = useProviderSettingsStore()
const entry = useProviderDraft()
const { draft, actions, problem, saving, confirming, load } = entry
const question = useDisableQuestion(entry, useProviderAutosave(entry))

const label = (target: ProviderTarget): string =>
  `${providerName(target.instanceId, p.value)} · ${p.value[target.kind]}`
const choices = computed(() => store.choices.filter((item) => draft.value?.direct || !sameTarget(item, targets.direct)))
</script>

<template>
  <template v-if="draft">
    <SettingsRow :label="p.defaultProvider" setting="default-provider" scope="all">
      <select v-model="draft.primary">
        <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="p.defaultProvider" setting="folder-provider" scope="folder">
      <select v-model="draft.folder">
        <option :value="null">{{ p.inherit }}</option>
        <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="p.remember" setting="remember">
      <input v-model="draft.remember" type="checkbox" />
    </SettingsRow>
    <ProviderClaudeSafeMode />

    <h2 class="with-action" data-setting="shortcuts">{{ p.shortcuts }}<span class="scope">{{ s.allFolders }}</span></h2>
    <SettingsRow
      v-for="slot in providerSlots"
      :key="slot"
      :label="keyLabel(commandKeys(api.host.id, slot))"
      :setting="`shortcut-${slot}`"
    >
      <select v-model="actions[slot]">
        <option :value="undefined">{{ p.unset }}</option>
        <option value="dialog">{{ t.sessionDialogs.newSession.title }}</option>
        <option value="settings">{{ p.title }}</option>
        <option v-for="item in choices" :key="label(item)" :value="item">{{ label(item) }}</option>
      </select>
    </SettingsRow>

    <ProviderInstallationRows v-model="draft" :question="question" :confirming="confirming" :saving="saving" />
    <ProviderPolicyRows v-model="draft" />
  </template>
  <p v-else-if="!problem" role="status">{{ p.waiting }}</p>
  <p v-if="problem" class="provider-problem">
    <span role="alert">{{ p[problem] }}</span>
    <button v-if="problem === 'stale'" type="button" class="button reload" @click="load">{{ t.browser.reload }}</button>
  </p>
</template>

<style scoped>
.provider-problem {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 16px 0 0;
}

.provider-problem [role='alert'] {
  color: var(--red);
}
</style>
