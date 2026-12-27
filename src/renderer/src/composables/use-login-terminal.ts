import type { AccountView } from '../../../shared/accounts/account'
import type { LoginAction, LoginMethod } from '../../../shared/accounts/login'
import { api } from '../app/api'
import type { LoginOutcome } from '../settings/accounts'
import { useAccountsStore } from '../stores/accounts'
import { useOverlaysStore } from '../stores/overlays'
import { terminalKeysFor } from '../terminal/terminal-keys'
import { useCommandTerminal } from './use-command-terminal'
import type { TerminalViewModel } from './use-terminal-view'

export interface LoginTerminalProps {
  /** Das Konto, also die Instanz. */
  account: AccountView['id']
  action: LoginAction
  /** Womit angemeldet wird; ohne Angabe die erste Art, die die CLI anbietet. */
  method?: LoginMethod | undefined
}

/**
 * Das Terminal, in dem die CLI ein Konto an- oder abmeldet (mehrere-konten/07, `LoginTerminal.vue`). Es startet den
 * Befehl, sobald es seine Größe kennt, und meldet sein Ende mit `ended`. Links öffnen den Browser, Einfügen geht wie in
 * jedem Terminal: Manche Anmeldung verlangt einen Code aus dem Browser. Verschwindet es, endet der Befehl.
 */
export function useLoginTerminal(props: LoginTerminalProps, ended: (outcome: LoginOutcome) => void): TerminalViewModel {
  const store = useAccountsStore()
  const overlays = useOverlaysStore()
  /** Im Startdialog liegt dieser schon offen; das Terminal steht darin, nicht darunter. */
  const around = overlays.top?.id
  const covered = () => overlays.covered && overlays.top?.id !== around
  let running = true

  const { view, intent } = useCommandTerminal(
    [() => props.account],
    ({ size, connection }) => {
      const keys = terminalKeysFor(api.host, 'shell')
      if (keys)
        view.bindActions(keys, {
          alive: () => running,
          menuAllowed: () => true,
          clipboard: {
            allowed: () => running && !covered(),
            intent: () => intent(true, view.terminal.element),
            insert: (text) => view.terminal.paste(text)
          }
        })
      const { account: id, action, method } = props
      void store.login({ id, action, ...(method && { method }), size, connection }).then((outcome) => {
        if (!running) return
        running = false
        ended(outcome)
      })
    },
    (connection) => {
      running = false
      api.accounts.closeLogin({ connection })
    },
    { openLink: (_event, url) => void api.app.openExternal({ url }) },
    covered
  )
  return view
}
