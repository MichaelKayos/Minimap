<script setup lang="ts">
/**
 * Die zwei Zeilen „Standardkonto“ unter der Kontenliste (mehrere-konten/06, C2, Q3, Q15): für alle Ordner und für diesen,
 * dort steht ohne eigene Wahl das des Hauptprojekts, sonst das globale. Eine Wahl speichert sofort, nur in den App-Daten. Ein entferntes Konto bleibt
 * das Standardkonto, bis jemand ein anderes wählt (mehrere-konten/08); darum stehen die Zeilen dann auch bei einem Konto.
 */
import { computed, ref, watch } from 'vue'
import type { AccountView } from '../../../../shared/accounts/account'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import { useEnvironmentStore } from '../../stores/environment'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import SettingsRow from './SettingsRow.vue'

const props = defineProps<{ accounts: readonly AccountView[] }>()
const t = useMessages()
const store = useProviderSettingsStore()
const environment = useEnvironmentStore()
const saving = ref(false)
const failed = ref(false)

const find = (id: string | undefined) => props.accounts.find((account) => account.id === id)
/** Das Konto für alle Ordner: das gewählte, auch ein entferntes, sonst das erste. */
const everywhere = computed(() => store.current?.account ?? props.accounts[0]?.id ?? '')
const here = computed(() => store.current?.folderAccount ?? '')
/** Was ohne eigene Wahl gilt: in einem Worktree das des Hauptprojekts (mehrere-konten/21), sonst das globale. */
const otherwise = computed(() => store.current?.inheritedAccount ?? everywhere.value)
const nameOf = (id: string) => find(id)?.name ?? t.value.accounts.removed
const gone = (id: string) => id !== '' && !find(id)
const shown = computed(() => props.accounts.length > 1 || gone(everywhere.value) || gone(here.value))

async function attempt(run: () => Promise<boolean>): Promise<void> {
  saving.value = true
  failed.value = !(await run().catch((error) => {
    reportError('Standardkonto', error)
    return false
  }))
  saving.value = false
}
function save(scope: 'account' | 'folderAccount', event: Event): void {
  const select = event.target as HTMLSelectElement
  const id = find(select.value)?.id
  void attempt(() => store.saveDefaultAccount(scope, id)).then(() => {
    // Nicht gespeichert: Das Feld zeigt wieder, was gilt.
    if (failed.value) select.value = scope === 'account' ? everywhere.value : here.value
  })
}
watch(
  () => props.accounts.map(({ id }) => id).join(),
  () => void attempt(async () => !!(await store.load())),
  { immediate: true }
)
</script>

<template>
  <SettingsRow v-if="shown" :label="t.accounts.defaultAccount" setting="default-account" scope="all">
    <select name="default-account" :value="everywhere" :disabled="saving" @change="save('account', $event)">
      <option v-if="gone(everywhere)" :value="everywhere" disabled>{{ nameOf(everywhere) }}</option>
      <option v-for="account in accounts" :key="account.id" :value="account.id">{{ account.name }}</option>
    </select>
  </SettingsRow>
  <SettingsRow
    v-if="shown && environment.environment"
    :label="t.accounts.defaultAccount"
    setting="default-account-folder"
    scope="folder"
  >
    <select name="default-account-folder" :value="here" :disabled="saving" @change="save('folderAccount', $event)">
      <option value="">{{ nameOf(otherwise) }}</option>
      <option v-if="gone(here)" :value="here" disabled>{{ nameOf(here) }}</option>
      <option v-for="account in accounts" :key="account.id" :value="account.id">{{ account.name }}</option>
    </select>
  </SettingsRow>
  <p v-if="failed" class="settings-section-state error" role="alert">{{ t.accounts.reasons.unsaved }}</p>
</template>
