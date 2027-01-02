import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Terminals } from '../terminal'
import { startNewSession } from './new-session'

type Shell = Pick<Terminals, 'openShell' | 'prepareSession'>
type Opening = Parameters<Terminals['openShell']>[3] & { sessionId: SessionId; agent: string; cwd: AbsolutePath }
/** Direkte Agenten-Shells haben bereits einen geprüften Befehl. Die Reservierung
 * geht genau dann an den Beobachter über, wenn die PTY den Ordner übernimmt. */
function direct(
  terminals: Shell,
  environment: AbsolutePath,
  page: Parameters<Shell['openShell']>[0],
  shellId: string,
  opening: Opening
) {
  const ticket = terminals.prepareSession({
    direct: true,
    handle: opening.sessionId,
    place: { environment, cwd: opening.cwd },
    provider: opening.agent
  })
  if ('reason' in ticket) return false
  let taken = false
  try {
    terminals.openShell(
      page,
      shellId,
      { cols: 100, rows: 30 },
      {
        ...opening,
        takeFolderUse() {
          const lease = opening.takeFolderUse?.()
          taken = true
          return lease
        }
      }
    )
    return taken
  } finally {
    if (!taken) ticket.failed()
  }
}
export const terminalStarts = {
  direct,
  start(...args: Parameters<typeof startNewSession>) {
    return startNewSession(...args)
  }
}
