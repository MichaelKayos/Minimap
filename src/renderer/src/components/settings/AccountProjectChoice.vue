<script setup lang="ts">
/**
 * „Nur ausgewählte Konten“ für dieses Projekt (mehrere-konten/18, D19): aus gelten alle Konten, auch spätere; an stehen
 * die Konten mit Haken darunter, und ein später eingetragenes ist aus, bis der Nutzer es wählt. Beim Einschalten sind
 * alle gewählt, damit nichts still aufhört. Eine Wahl speichert sofort, nur in den App-Daten.
 */
import { computed, ref } from 'vue'
import { choiceAllows } from '../../../../shared/accounts/instance'
import type { AccountView } from '../../../../shared/accounts/account'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import SettingsRow from './SettingsRow.vue'

const props = defineProps<{ accounts: readonly AccountView[] }>()
const t = useMessages()
const store = useProviderSettingsStore()
const saving = ref(false)
const failed = ref(false)
/** Hier gewählt, aber durch einen Ordner darüber aus: Das lässt sich nur dort ändern. */
const offAbove = computed(() =>
  props.accounts
    .filter(({ id }) => !choiceAllows(store.current?.inheritedAccounts, id) && choiceAllows(chosen.value, id))
    .map(({ name }) => name)
)
const chosen = computed(() => store.current?.folderAccounts)

async function save(event: Event, ids: AccountView['id'][] | undefined): Promise<void> {
  saving.value = true
  failed.value = !(await store.saveFolderAccounts(ids).catch((error) => {
    reportError('Konten des Projekts', error)
    return false
  }))
  saving.value = false
  // Nicht gespeichert: Der Haken zeigt wieder, was gilt.
  const box = event.target as HTMLInputElement
  if (failed.value) box.checked = !box.checked
}
const limit = (event: Event) =>
  save(event, (event.target as HTMLInputElement).checked ? props.accounts.map(({ id }) => id) : undefined)
function toggle(event: Event, id: AccountView['id']) {
  const others = (chosen.value ?? []).filter((item) => item !== id)
  return save(event, (event.target as HTMLInputElement).checked ? [...others, id] : others)
}
</script>

<template>
  <SettingsRow :label="t.accounts.onlyChosen" setting="accounts-folder">
    <input
      type="checkbox"
      name="accounts-folder"
      :checked="!!chosen"
      :disabled="saving || !store.current"
      @change="limit"
    />
  </SettingsRow>
  <div v-if="chosen" role="group" :aria-label="t.accounts.chosen">
    <SettingsRow v-for="account in accounts" :key="account.id" :label="account.name" :setting="`account-${account.id}`">
      <input
        type="checkbox"
        :checked="chosen.includes(account.id)"
        :disabled="saving"
        @change="toggle($event, account.id)"
      />
    </SettingsRow>
  </div>
  <p v-if="store.current?.projectUnknown" class="settings-section-state">
    {{ t.failures.refusals['project-unknown'] }}
  </p>
  <p v-else-if="offAbove.length" class="settings-section-state">{{ t.accounts.offAbove(offAbove) }}</p>
  <p v-if="failed" class="settings-section-state error" role="alert">{{ t.accounts.reasons.unsaved }}</p>
</template>
