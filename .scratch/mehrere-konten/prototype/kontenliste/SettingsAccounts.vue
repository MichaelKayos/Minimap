<script setup lang="ts">
/**
 * Abschnitt „Anbieter › Konten“ (mehrere-konten/05 und 06, Q7, Q12, Q13, Q15): je Anbieter eine Liste der Konten in
 * fester Reihenfolge, ohne Summe und ohne Hervorhebung nach Kontingent (Q5, Q16, Q19). Claude Code hat „Konto
 * hinzufügen …“ und darunter das Standardkonto für alle Ordner und für den geöffneten. Codex zeigt seine beiden
 * heutigen Zugänge, Ollama den lokalen Server ohne Konto. Beim Bau: `src/renderer/src/components/settings/`, als
 * eigener Abschnitt im Register `settings/settings-sections.ts`.
 */
import { computed } from 'vue'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { providerName } from '@src/renderer/src/sessions/session-identity'
import AccountAdd from './AccountAdd.vue'
import AccountRow from './AccountRow.vue'
import { accounts, byProvider, setDefault, startAdding } from './daten'
import { accountTexts } from './texte'

const t = useMessages()
const words = accountTexts()
const claude = computed(() => byProvider('claude'))
const codex = computed(() => byProvider('codex'))
const ollama = computed(() => byProvider('ollama'))
const name = (id: string): string => (id === 'ollama' ? 'Ollama' : providerName(id, t.value.providerSettings))

const folderDefault = computed({
  get: () => accounts.defaults.folder ?? '',
  set: (id: string) => setDefault('folder', id || null)
})
const globalDefault = computed({
  get: () => accounts.defaults.global,
  set: (id: string) => setDefault('global', id)
})
const globalName = computed(() => claude.value.find((account) => account.id === accounts.defaults.global)?.name ?? '')
</script>

<template>
  <div class="settings-accounts">
    <h2 class="with-action" data-provider="claude">
      {{ name('claude') }}
      <span class="heading-end">
        <button v-if="!accounts.ui.adding" class="button quiet" type="button" @click="startAdding()">
          {{ words.add }}
        </button>
      </span>
    </h2>
    <ul class="switch-list accounts-list">
      <AccountRow v-for="account in claude" :key="account.id" :account="account" />
    </ul>
    <AccountAdd v-if="accounts.ui.adding" />
    <template v-if="claude.length > 1">
      <SettingsRow :label="words.defaultAccount" setting="default-account" scope="all">
        <select v-model="globalDefault" name="default-account">
          <option v-for="account in claude" :key="account.id" :value="account.id">{{ account.name }}</option>
        </select>
      </SettingsRow>
      <SettingsRow :label="words.defaultAccount" setting="default-account-folder" scope="folder">
        <select v-model="folderDefault" name="default-account-folder">
          <option value="">{{ globalName }}</option>
          <option v-for="account in claude" :key="account.id" :value="account.id">{{ account.name }}</option>
        </select>
      </SettingsRow>
    </template>

    <h2 data-provider="codex">{{ name('codex') }}</h2>
    <ul class="switch-list accounts-list">
      <AccountRow v-for="account in codex" :key="account.id" :account="account" />
    </ul>

    <h2 data-provider="ollama">{{ name('ollama') }}</h2>
    <ul class="switch-list accounts-list">
      <AccountRow v-for="account in ollama" :key="account.id" :account="account" />
    </ul>
  </div>
</template>

<style scoped>
.settings-accounts > h2:first-child {
  margin-top: 0;
}
.settings-accounts .switch-list.accounts-list {
  grid-template-columns: minmax(14em, 1fr) minmax(8em, auto) minmax(21em, auto);
  column-gap: 20px;
  border-top: 0;
}
@container settings (max-width: 720px) {
  .settings-accounts .switch-list.accounts-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
