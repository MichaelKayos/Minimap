<script setup lang="ts">
/**
 * Die Kontowahl im Startdialog (mehrere-konten/08, Q3, Q18, C3): unter der Statuszeile von Anbieter und Art, nur wenn
 * der Anbieter mehr als ein Konto hat. Ein abgemeldetes Konto ist wählbar, der Start meldet es zuerst an; die übrigen
 * nicht bereiten stehen mit ihrem Zustand da. Das vorbelegte bleibt gewählt, auch wenn es nicht starten kann: Minimap
 * weicht nicht aus. Darunter die Kontingentfenster des gewählten Kontos, ohne Vorschlag (Q5, Q16), und beim Anmelden
 * das Terminal dafür (`AccountSignIn.vue`).
 */
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import type { AccountState, AccountView } from '../../../../shared/accounts/account'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useProviderQuota } from '../../composables/use-provider-quota'
import { accountReadiness, quotaText, stateWord } from '../../settings/accounts'
import AccountSignIn from './AccountSignIn.vue'

const props = defineProps<{
  accounts: readonly AccountView[]
  /** Wie das gewählte Konto heißt, wenn es nicht unter `accounts` ist: entfernt oder in diesem Projekt aus. */
  missing: string
  disabled: boolean
}>()
const picked = defineModel<AccountView['id'] | undefined>({ required: true })
const signingIn = defineModel<boolean>('signingIn', { required: true })
const emit = defineEmits<{ signedIn: [state: AccountState | undefined] }>()
const t = useMessages()
const { data, refresh } = useProviderQuota()
onMounted(() => void refresh('recent'))

const field = useTemplateRef<HTMLSelectElement>('field')
/** Schließt das Anmelden mit seinem Knopf, geht der Fokus zurück ans Feld, nicht verloren. */
watch(
  signingIn,
  (open) => {
    if (!open && document.activeElement === document.body) field.value?.focus()
  },
  { flush: 'post' }
)

const account = computed(() => props.accounts.find(({ id }) => id === picked.value))
const label = (item: AccountView): string =>
  accountReadiness(item) === 'ready'
    ? item.name
    : [item.name, stateWord(t.value.accounts, item.state)].filter(Boolean).join(' · ')
/** Die Kontingentfenster, auch am Limit; ein Konto ohne gelesene Fenster hat keine Zeile. */
const detail = computed(() => {
  if (!account.value) return ''
  const windows = data.value.find(({ instanceId }) => instanceId === picked.value)?.windows ?? []
  return quotaText(t.value.providerSettings.quotaPanel, windows, currentLocale())
})
</script>

<template>
  <label class="field account-choice">
    <span class="caption">{{ t.accounts.account }}</span>
    <select ref="field" v-model="picked" class="session-account" name="session-account" :disabled="disabled">
      <option v-if="picked && !account" :value="picked" disabled>{{ missing }}</option>
      <option
        v-for="item in accounts"
        :key="item.id"
        :value="item.id"
        :disabled="accountReadiness(item) === 'blocked' && item.id !== picked"
      >
        {{ label(item) }}
      </option>
    </select>
    <small v-if="detail" role="status">{{ detail }}</small>
  </label>
  <AccountSignIn
    v-if="signingIn && account"
    :account="account"
    @done="(state) => emit('signedIn', state)"
    @cancel="signingIn = false"
  />
</template>

<style scoped>
.account-choice select {
  width: 100%;
}
small {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
</style>
