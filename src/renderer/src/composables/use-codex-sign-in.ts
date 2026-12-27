/**
 * Ob die Codex-CLI abgemeldet ist, während im Startdialog ihr Terminal gewählt ist (mehrere-konten/15). Jede Wahl liest
 * den Zustand neu; er kommt mit der Kontenliste. Ein abgemeldetes Codex startet trotzdem und kann sich im Terminal
 * anmelden (D14), darum ist das nur ein Hinweis.
 */
import { computed, watch, type Ref } from 'vue'
import { targets } from '../../../shared/provider-settings'
import { useAccountsStore } from '../stores/accounts'

export function useCodexSignedOut(chosen: Ref<boolean>) {
  const store = useAccountsStore()
  const id = targets.direct.instanceId
  watch(chosen, (now) => now && store.check(id), { immediate: true })
  return computed(
    () => chosen.value && store.accounts.some((account) => account.id === id && account.state?.kind === 'signed-out')
  )
}
