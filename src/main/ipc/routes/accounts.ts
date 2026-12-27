/** Die Konten für das Fenster (mehrere-konten/02); jede Änderung geht mit der ganzen Liste an alle offenen Seiten. */
import { accounts as contract } from '../../../shared/contract/accounts'
import { broadcaster } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { DialogHost } from '../../ports/host-dialog'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AccountLogins, AccountRegister } from '../../providers'
import type { StateSource } from '../../page/state-source'
import type { AccountView } from '../../../shared/accounts/account'
import type { AppRouter } from '../sender'
import { loginTerminals, type LoginRouteParts } from './login-terminals'

/** Das Register der Konten mit seinen Änderungen, wie der Zusammenbau es baut (`app/account-parts.ts`). */
export type Accounts = AccountRegister &
  AccountLogins & {
    onChanged: StateSource<[accounts: AccountView[]]>['on']
    /** Liest den Zustand eines Kontos oder aller neu (`providers/account-states.ts`). */
    check(id?: string): Promise<void>
  }

export function routeAccounts(
  router: AppRouter,
  accounts: Accounts,
  registry: Pick<WindowRegistry, 'pages'>,
  dialog: Pick<DialogHost, 'chooseFolder'>,
  login: LoginRouteParts
): Disposable {
  const broadcast = broadcaster(() => registry.pages())
  const following = accounts.onChanged((list) => broadcast(contract.changed, list))
  const terminals = loginTerminals(login)
  const area = router.area(contract, {
    list: () => accounts.list(),
    add: (input) => accounts.add(input),
    rename: ({ id, name }) => accounts.rename(id, name),
    remove: ({ id }) => accounts.remove(id),
    check: ({ id }) => accounts.check(id),
    loginOptions: ({ id }) => accounts.loginOptions(id),
    login: async ({ size, connection, ...request }, page) => {
      const terminal = terminals.open(page, { size, connection })
      return accounts.login(request, terminal).finally(() => terminal.dispose())
    },
    closeLogin: ({ connection }, page) => terminals.close(page, connection),
    chooseFolder: async (_input, page) => {
      // Ein Konfigurationsordner beginnt mit einem Punkt.
      const folder = await dialog.chooseFolder(page, { hidden: true })
      return folder === null ? { reason: 'cancelled' } : { folder: accounts.shown(folder) }
    }
  })
  return {
    dispose() {
      following.dispose()
      area.dispose()
    }
  }
}
