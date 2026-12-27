/**
 * Die Terminals zum An- und Abmelden je Fenster (mehrere-konten/07): Jedes gehört dem Seitenaufruf, der fragte. Schließt
 * das Fenster es, lädt es neu oder geht zu, bevor der Befehl startete, startet er nicht mehr; danach endet er.
 */
import { tmpdir } from 'node:os'
import type { StartScreen } from '../../../shared/terminal'
import type { ScopeOf } from '../../page/connection-scope'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { LoginTerminal } from '../../providers'
import { runInLoginTerminal, type LoginTerminalParts, type Terminals } from '../../terminal'

export interface LoginRouteParts extends LoginTerminalParts {
  terminals: LoginTerminalParts['terminals'] & Pick<Terminals, 'close'>
  scopeOf: ScopeOf
}

export function loginTerminals({ scopeOf, ...parts }: LoginRouteParts) {
  const open = new Map<string, { requestId: number; closed: boolean }>()
  /** Start-Terminals zählen je Fenster; negative Nummern treffen nie die einer neuen Session. */
  let lastRequest = 0
  const keyOf = (page: WindowConnection, connection: string) => `${page.id} ${connection}`

  return {
    open(page: WindowConnection, screen: StartScreen & { connection: string }): LoginTerminal & Disposable {
      const scope = scopeOf(page)
      const key = keyOf(page, screen.connection)
      const entry = { requestId: --lastRequest, closed: false }
      open.set(key, entry)
      return {
        wanted: () => !entry.closed && scope.alive && !page.isClosed(),
        // Nicht im Ordner der Umgebung: Dessen Einstellungen gehören nicht zur Anmeldung.
        run: (command) => runInLoginTerminal(parts, command, tmpdir(), screen, page, entry.requestId),
        dispose: () => void (open.get(key) === entry && open.delete(key))
      }
    },
    close(page: WindowConnection, connection: string): void {
      const entry = open.get(keyOf(page, connection))
      if (!entry) return
      entry.closed = true
      parts.terminals.close({ kind: 'start', requestId: entry.requestId }, page)
    }
  }
}
