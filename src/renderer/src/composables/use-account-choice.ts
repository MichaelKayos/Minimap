import { computed, onMounted, ref, watch, type Ref } from 'vue'
import { FIRST_ACCOUNT, type AccountState, type AccountView } from '../../../shared/accounts/account'
import { accountAllowed, defaultAccountOf, isClaudeInstance } from '../../../shared/accounts/instance'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import { accountReadiness, stateWord } from '../settings/accounts'
import { useAccountsStore } from '../stores/accounts'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useMessages } from './use-i18n'

type Id = AccountView['id']

/**
 * In welchem Konto der Dialog „Neue Session“ startet (mehrere-konten/08): vorbelegt mit dem Standardkonto des Ordners,
 * sonst dem für alle Ordner. Ist es entfernt oder nicht bereit, bleibt es dabei, bis der Nutzer selbst wählt. Mit
 * einem einzigen Konto gibt es keine Wahl (`visible`), dann nennt der Start auch keins.
 */
export function useAccountChoice(selected: Ref<ProviderTarget | undefined>) {
  const store = useAccountsStore()
  const providers = useProviderSettingsStore()
  const t = useMessages()
  const picked = ref<Id>()
  /** Eben hier angemeldet: gilt, bis die Liste den neuen Zustand meldet. */
  const signedIn = ref<Id>()
  const signingIn = ref(false)
  const claude = computed(() => !!selected.value && isClaudeInstance(selected.value.instanceId))
  /** Ob das Konto in diesem Projekt an ist (mehrere-konten/18). */
  const isOn = (account: string) => accountAllowed(providers.current, account)
  const accounts = computed(() =>
    store.accounts
      .filter(({ provider, id: key }) => provider === FIRST_ACCOUNT.provider && isOn(key))
      .map((item) => (item.id === signedIn.value ? { ...item, state: { kind: 'signed-in' as const } } : item))
  )
  const standard = computed(() => providers.current && defaultAccountOf(providers.current))
  const visible = computed(() => {
    if (!claude.value || !store.accounts.length) return false
    return accounts.value.length > 1 || (!!standard.value && accounts.value[0]?.id !== standard.value)
  })
  const id = computed({
    get: () => picked.value ?? standard.value,
    set: (next) => (picked.value = next)
  })
  const account = computed(() => (visible.value ? accounts.value.find((item) => item.id === id.value) : undefined))
  const readiness = computed(() => {
    if (!visible.value) return 'ready'
    return account.value ? accountReadiness(account.value) : 'blocked'
  })
  /** Ein gewähltes Konto, das hier nicht zur Wahl steht: in diesem Projekt aus oder nicht mehr eingetragen. */
  const missingName = computed(() => {
    const off = store.accounts.find((item) => item.id === id.value)
    if (off && providers.current?.projectUnknown) return t.value.failures.refusals['project-unknown']
    return off ? t.value.accounts.offHere(off.name) : t.value.accounts.removed
  })
  /** Warum der Start gesperrt ist, als Wort. */
  const reason = computed(() => {
    if (readiness.value !== 'blocked') return undefined
    if (account.value) return stateWord(t.value.accounts, account.value.state)
    // Ohne lesbares Standardkonto ist keins vorbelegt; der Nutzer wählt.
    return id.value && missingName.value
  })

  /** Das Ziel im gewählten Konto; ein anderer Anbieter bleibt, ein entferntes Konto hat keins. */
  function located(target: ProviderTarget | undefined): ProviderTarget | undefined {
    if (!target || !claude.value) return target
    const instanceId = visible.value ? account.value?.id : (standard.value ?? target.instanceId)
    return instanceId && { ...target, instanceId }
  }
  /** Ob der Start nach dem Anmelden weitergeht; ein doppeltes Konto (Q18) etwa startet nicht. */
  function signInDone(state: AccountState | undefined): boolean {
    signingIn.value = false
    if (state && state.kind !== 'signed-in') return false
    signedIn.value = account.value?.id
    return true
  }

  watch(id, () => (signingIn.value = false))
  watch(
    () => store.accounts,
    (list) => {
      if (list.find((item) => item.id === signedIn.value)?.state?.kind !== 'signed-out') signedIn.value = undefined
    }
  )
  onMounted(() => {
    if (store.accounts.length > 1) store.check()
  })
  return { accounts, missingName, visible, id, account, readiness, reason, signingIn, located, signInDone }
}
