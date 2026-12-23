/**
 * Die Beiträge der Interaktionsseiten und der Inbox an den Kern (agent-driven-interactions), vor und nach dem Start
 * ihrer Erweiterung (erweiterungen/19, Regel in `./core-activation.ts`): Was nur fragt (`switchOffWork`, `isGuest`),
 * liest nur eine gestartete Erweiterung und bleibt sonst neutral; ohne Start gibt es weder Arbeit noch Gäste. Wer einen
 * Dienst braucht (`interactionLaunch`, `interactionSessions`, `workflowDecisions`, `handoverInbox`) oder ein Warten
 * meldet (`decisionWaits`: die Inbox merkt es für ihren Autopilot-Lauf), startet sie; startet sie nicht
 * (abgeschaltet), fehlt der Dienst wie ohne die Erweiterung.
 */
import type { Contributes } from './core-activation'
import type { MainContributions } from './contributions'

type ServiceKey = 'handoverInbox' | 'workflowDecisions' | 'interactionSessions'

export function serviceContributions<O>(
  contributes: Contributes<O>,
  started: () => O | undefined,
  activate: () => O | undefined,
  facade: MainContributions
): void {
  const { switchOffWork, isGuest, decisionWaits, interactionLaunch } = contributes
  if (switchOffWork) facade.switchOffWork = () => withOwn(started(), switchOffWork, 0)
  if (isGuest) facade.isGuest = (page) => withOwn(started(), (own) => isGuest(own, page), false)
  if (decisionWaits) facade.decisionWaits = (wait) => withOwn(activate(), (own) => decisionWaits(own, wait), undefined)
  if (interactionLaunch)
    facade.interactionLaunch = (run) =>
      withOwn(activate(), (own) => interactionLaunch(own, run), Promise.resolve(undefined))
  for (const key of ['handoverInbox', 'workflowDecisions', 'interactionSessions'] as const satisfies ServiceKey[]) {
    const service = contributes[key] as ((own: O) => MainContributions[typeof key]) | undefined
    if (!service) continue
    // Gelesen erst, wenn der Kern den Dienst braucht: Der Behälter fragt `one.<key>` und startet so die Erweiterung.
    Object.defineProperty(facade, key, {
      enumerable: true,
      get: () => withOwn(activate(), service, undefined)
    })
  }
}

const withOwn = <O, R>(own: O | undefined, call: (own: O) => R, neutral: R): R => (own ? call(own) : neutral)
