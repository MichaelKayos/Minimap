<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Konten“ (mehrere-konten/06, Q7, Q13, Q15; Entwurf aus mehrere-konten/05): die Konten von Claude
 * Code in fester Reihenfolge, ohne Summe und ohne Hervorhebung nach Kontingent (Q5, Q16, Q19), „Konto hinzufügen …“ und
 * darunter bei mehr als einem Konto das Standardkonto für alle Ordner und für diesen (C2). Darunter steht Codex mit
 * seinem einen Konto, der Anmeldung der CLI (mehrere-konten/11), und zuletzt, welche davon in diesem Projekt gelten (18). Den Zustand jedes Kontos
 * liest der Abschnitt beim Öffnen und nach „Hinzufügen“. Offen ist immer nur ein Formular.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { AccountView } from '../../../../shared/accounts/account'
import { CODEX_ACCOUNT, FIRST_ACCOUNT } from '../../../../shared/accounts/account'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useProviderQuota } from '../../composables/use-provider-quota'
import { quotaText } from '../../settings/accounts'
import { useAccountsStore } from '../../stores/accounts'
import { useEnvironmentStore } from '../../stores/environment'
import { providerName } from '../../sessions/session-identity'
import AccountAdd from './AccountAdd.vue'
import AccountDefaults from './AccountDefaults.vue'
import AccountProjectChoice from './AccountProjectChoice.vue'
import AccountRow, { type AccountForm } from './AccountRow.vue'

type Open = { form: 'add' } | { form: AccountForm; id: AccountView['id'] }

const t = useMessages()
const store = useAccountsStore()
const environment = useEnvironmentStore()
const { accounts, data } = useProviderQuota()
const open = ref<Open>()
const addButton = useTemplateRef<HTMLButtonElement>('add-button')
const claude = computed(() => accounts.value.filter(({ provider }) => provider === FIRST_ACCOUNT.provider))
const codex = computed(() => accounts.value.filter(({ provider }) => provider === CODEX_ACCOUNT.provider))

const formOf = (id: AccountView['id']) =>
  open.value && 'id' in open.value && open.value.id === id ? open.value.form : undefined
/** Der Codex-Chat hat eine eigene Anmeldung (D18): Seine Fenster gehören nicht zum Konto der CLI. */
function quotaOf(id: AccountView['id']): string {
  const quota = data.value.find(({ instanceId }) => instanceId === id)
  const windows = quota && !(id === CODEX_ACCOUNT.id && quota.source === 'chat') ? quota.windows : []
  return quotaText(t.value.providerSettings.quotaPanel, windows, currentLocale())
}

/** Schließt das Formular und gibt „Konto hinzufügen …“ den Fokus zurück. */
async function closeToAdd(): Promise<void> {
  open.value = undefined
  await nextTick()
  addButton.value?.focus()
}
function added(id: AccountView['id']): void {
  store.check(id)
  void closeToAdd()
}

onMounted(() => store.check())
</script>

<template>
  <div class="settings-accounts">
    <h2 class="with-action" data-setting="accounts">
      {{ providerName(FIRST_ACCOUNT.id, t.providerSettings) }}
      <span class="heading-end">
        <button
          v-if="open?.form !== 'add'"
          ref="add-button"
          class="button quiet"
          type="button"
          @click="open = { form: 'add' }"
        >
          {{ t.accounts.add }}
        </button>
      </span>
    </h2>
    <ul class="switch-list accounts-list">
      <AccountRow
        v-for="account in claude"
        :key="account.id"
        :account="account"
        :accounts="claude"
        :quota="quotaOf(account.id)"
        :form="formOf(account.id)"
        @open="(form) => (open = { form, id: account.id })"
        @close="open = undefined"
        @removed="closeToAdd"
      />
    </ul>
    <AccountAdd v-if="open?.form === 'add'" :accounts="claude" @added="added" @cancel="closeToAdd" />
    <AccountDefaults v-if="claude.length" :accounts="claude" />
    <template v-if="codex.length">
      <h2>{{ providerName(CODEX_ACCOUNT.id, t.providerSettings) }}</h2>
      <ul class="switch-list accounts-list">
        <AccountRow
          v-for="account in codex"
          :key="account.id"
          :account="account"
          :accounts="codex"
          :quota="quotaOf(account.id)"
          :form="formOf(account.id)"
          @open="(form) => (open = { form, id: account.id })"
          @close="open = undefined"
        />
      </ul>
    </template>
    <template v-if="environment.environment && accounts.length > 1">
      <h2>{{ t.accounts.chosen }}</h2>
      <AccountProjectChoice :accounts="accounts" />
    </template>
  </div>
</template>

<style scoped>
.settings-accounts > h2:first-child {
  margin-top: 0;
}
.settings-accounts .switch-list.accounts-list {
  /* Die Knöpfe haben eine Mindestbreite: So stehen die Zustände aller Anbieter untereinander. */
  grid-template-columns: minmax(10em, 1fr) minmax(8em, auto) minmax(22.5em, auto);
  column-gap: 20px;
  border-top: 0;
}
@container settings (max-width: 720px) {
  .settings-accounts .switch-list.accounts-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
