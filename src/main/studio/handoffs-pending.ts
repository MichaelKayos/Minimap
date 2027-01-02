/**
 * Ob für einen Prototyp oder eine Session ein Auftrag aussteht (N5), für die
 * Token-Blöcke (design-systems/08, D23). Die Routen der Aufträge und der
 * Designsysteme teilen es; den Stand hält allein die Warteschlange der
 * Aufträge, sie meldet sich hier an. Ohne sie steht nichts aus. Lebt so lange
 * wie die Routen, kein Modulzustand.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { HandoffQueue } from './handoff-queue'

type Source = Pick<HandoffQueue, 'pending' | 'running'>

export interface HandoffsPending extends Source {
  /** Die Warteschlange meldet sich an, bis `dispose`. */
  provide(source: Source): Disposable
}

export function createHandoffsPending(): HandoffsPending {
  let current: Source | undefined
  return {
    pending: (environment: AbsolutePath, prototype: string, session: SessionId | undefined) =>
      current?.pending(environment, prototype, session) ?? false,
    running: (root) => current?.running(root) ?? 0,
    provide(source) {
      current = source
      return {
        dispose: () => {
          if (current === source) current = undefined
        }
      }
    }
  }
}
