import { sessionControl, type NativeSessions, type SessionService } from '../../sessions'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
/** Eine Entscheidung darf nur die noch zuständige Seite beantworten. */
import { messages } from '../../../shared/i18n/current'
import type { WindowConnection } from '../../ports/connection'
import type { ScopeOf } from '../../page/connection-scope'
import type { Quit } from '../../quit'

export function sessionDecision(
  window: WindowConnection,
  scopeOf: ScopeOf,
  current: () => boolean,
  ask?: Quit['askStop']
) {
  if (!ask) return
  const scope = scopeOf(window)
  const text = messages().failures.stop
  return {
    window,
    current: () => scope.alive && !window.isClosed() && !window.isLoading() && !window.isCrashed() && current(),
    confirm(action: 'release' | 'stop' | 'force') {
      const prompts = {
        release: { message: text.unclear, detail: text.verify, action: text.resumeAction },
        stop: { message: text.previous, detail: `${messages().dialogs.stop.canResume} ${text.detached}` },
        force: { message: text.unresponsive, detail: `${text.force} ${text.detached}`, action: text.forceAction }
      }
      return ask!(window, scopeOf, prompts[action])
    }
  }
}

// Einzelturns haben keinen wieder zu öffnenden Chat. Die gleiche Rückfrage wie im
// Chat steht dafür im Autopilot-Dialog des Projekts, nie im Hintergrund.
export async function verifyInterruptedTurns(
  service: SessionService,
  root: AbsolutePath,
  page: WindowConnection,
  scopeOf: ScopeOf,
  current: () => boolean,
  ask: Quit['askStop']
) {
  for (const row of service.read.snapshot().records) {
    if (
      row.place.environment !== root ||
      row.lifecycle !== 'unclear' ||
      row.origin.singleTurn !== 'autopilot' ||
      row.origin.starter !== 'autopilot' ||
      !row.origin.starterRef
    )
      continue
    const decision = sessionDecision(page, scopeOf, current, (owner, scope, question) =>
      ask(owner, scope, {
        ...question,
        detail: row.origin.starterRef + '\n' + messages().failures.stop.verifyTicket,
        action: messages().failures.stop.releaseTicket
      })
    )
    if (!decision?.current()) return
    if ((await service.commands.settle(row.id, decision)) !== 'clear') return
  }
}

type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']

export function nativeResumption(
  sessions: NativeSessions,
  scopeOf: ScopeOf,
  rootOf: (page: WindowConnection) => AbsolutePath | undefined,
  observing: (page: WindowConnection, id: SessionId) => boolean,
  askStop?: Quit['askStop']
) {
  return async (page: WindowConnection, item: Item, action: 'login' | 'resume' | 'verify') => {
    const current = () =>
      rootOf(page) === item.entry.environment && !observing(page, item.snapshot.sessionId) && item.permits()
    const decision = action === 'verify' ? sessionDecision(page, scopeOf, current, askStop) : undefined
    const resumed =
      action === 'login'
        ? await sessionControl.resume('login', item)
        : await sessionControl.resume('native', item, decision)
    if ('value' in resumed) sessions.revive(item)
    return resumed
  }
}
