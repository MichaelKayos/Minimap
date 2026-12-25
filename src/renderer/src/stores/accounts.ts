/**
 * Die Konten der Anbieter in der Reihenfolge des Eintragens; die Liste folgt jeder Änderung, auch aus einem anderen
 * Fenster (`App.vue` lässt sie folgen). `names` und `nameOf` entscheiden als einzige Stelle, wo ein Kontoname steht (Q7).
 * Dazu, was die Einstellungen an den Konten ändern (mehrere-konten/06): eintragen, umbenennen, entfernen, an- und abmelden
 * (mehrere-konten/07) und den Kontozustand neu lesen. Scheitert eine Anfrage ganz, gilt sie als nicht gespeichert und steht im Protokoll.
 */
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { AccountReason, AccountView } from '../../../shared/accounts/account'
import type { LoginOptions, LoginReason } from '../../../shared/accounts/login'
import { followValue } from '../../../shared/contract/follow-value'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { accountOf, type AccountOwner } from '../sessions/session-identity'
import type { LoginOutcome } from '../settings/accounts'
import { reportError } from '../errors/report-error'

type Id = AccountView['id']

const unsaved: { reason: AccountReason; running?: number } = { reason: 'unsaved' }

export const useAccountsStore = defineStore('accounts', () => {
  const accounts = shallowRef<AccountView[]>([])
  const follow = followOnce(() => [
    followValue(api.accounts.onChanged, api.accounts.list, (list) => (accounts.value = list), {
      onError: (error) => reportError('Konten lesen', error)
    })
  ])
  /** Je Instanz der Name des Kontos; leer, solange kein Anbieter mehr als ein Konto hat (Q7). */
  const names = computed(() => {
    const several = ({ provider }: AccountView) =>
      accounts.value.filter((account) => account.provider === provider).length > 1
    return new Map<string, string>(accounts.value.filter(several).map(({ id, name }) => [id, name]))
  })
  /** Der Name, den eine Session neben ihrem Anbieter nennt, oder nichts: ein einziges oder ein nicht eingetragenes Konto. */
  const nameOf = (session: AccountOwner): string | undefined => names.value.get(accountOf(session))
  const add = (input: { name: string; folder: string; create: boolean }) =>
    api.accounts.add({ provider: 'claude', ...input }).catch((error) => {
      reportError('Konto hinzufügen', error)
      return unsaved
    })
  const rename = (id: Id, name: string) =>
    api.accounts.rename({ id, name }).catch((error) => {
      reportError('Konto umbenennen', error)
      return unsaved
    })
  const remove = (id: Id) =>
    api.accounts.remove({ id }).catch((error) => {
      reportError('Konto entfernen', error)
      return unsaved
    })
  /** Liest den Zustand eines Kontos oder aller neu; das Ergebnis kommt mit der Liste. Wartet auf nichts. */
  function check(id?: Id): void {
    api.accounts.check(id === undefined ? {} : { id }).catch((error) => reportError('Kontozustand lesen', error))
  }
  /** Was die CLI des Kontos zum An- und Abmelden anbietet (mehrere-konten/07). */
  const loginOptions = (id: Id): Promise<LoginOptions | { reason: LoginReason }> =>
    api.accounts.loginOptions({ id }).catch((error) => {
      reportError('Anmeldebefehl lesen', error)
      return { reason: 'failed' }
    })
  /** Der Befehl im Terminal dieser Verbindung; antwortet erst mit seinem Ende. */
  const login = (input: Parameters<typeof api.accounts.login>[0]): Promise<LoginOutcome> =>
    api.accounts.login(input).catch((error) => {
      reportError('Konto an- oder abmelden', error)
      return { reason: 'failed' }
    })
  return { accounts, names, nameOf, follow, add, rename, remove, check, loginOptions, login }
})
