/**
 * Mithören bei nativen Sessions (M15, Ticket 62): Wer sich anmeldet, erfährt jedes angenommene
 * Ereignis und jeden Commit und jede Rückmeldung aus Minimaps Git-Aktion, nachdem die Session es
 * verarbeitet hat. Ein Hörer ändert nichts an der Session, hält sie nicht als „beobachtet“ (anders als
 * `subscribe`, das das Löschen des Verlaufs sperrt) und muss sofort zurückkehren.
 */
import type { NativeHappening } from '../../shared/work-contexts/native-facts'
import type { GitPublishOutcome, GitPublishRequest } from '../../shared/sessions/native-git'
import type { Disposable } from '../ports/disposable'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'

/** Ein Ereignis der Session oder ein Commit oder eine Rückmeldung, die Minimap für sie ausführte. */
export type NativeObserver = (entry: Pick<NativeEntry, 'environment' | 'cwd'>, happening: NativeHappening) => void

export function nativeObservers() {
  const observers = new Set<NativeObserver>()
  const notify: NativeObserver = (entry, happening) => {
    for (const observer of observers) observer(entry, happening)
  }
  return {
    notify,
    observe(observer: NativeObserver): Disposable {
      observers.add(observer)
      return { dispose: () => void observers.delete(observer) }
    }
  }
}

type GitAction = (q: GitPublishRequest, allowed: () => boolean) => Promise<NativeReply<GitPublishOutcome>>

/**
 * Die Git-Aktion der Session; ein gelungener Commit und eine gelesene Rückmeldung zum Pull Request
 * (CI, Ticket 62.1) werden danach gemeldet. Die Rückmeldung fragt nichts zusätzlich ab: Sie meldet nur,
 * was der Nutzer oder eine CI-Automation ohnehin abrief.
 */
export function observeGitActions(action: GitAction, entry: NativeEntry, observe?: NativeObserver): GitAction {
  return async (q, allowed) => {
    const reply = await action(q, allowed)
    if (!observe || !('value' in reply)) return reply
    const { value } = reply
    if (value.action === 'commit') observe(entry, { kind: 'git-commit', sessionId: q.sessionId, hash: value.hash })
    if (value.action === 'feedback')
      observe(entry, {
        kind: 'git-feedback',
        sessionId: q.sessionId,
        number: value.number,
        version: q.version,
        items: value.items,
        partial: value.partial
      })
    return reply
  }
}
