/**
 * Die Beiträge der Interaktionsseiten und der Inbox an den Kern (agent-driven-interactions), vor und nach dem Start
 * ihrer Erweiterung (erweiterungen/19, Regel in `./core-activation.ts`): Was nur fragt (`switchOffWork`, `isGuest`),
 * liest nur eine gestartete Erweiterung und bleibt sonst neutral; ohne Start gibt es weder Arbeit noch Gäste. Wer einen
 * Dienst braucht (`workflowDecisions`, `pullRequestFacts`, `pullRequestClaims`, `autopilotTemplates`, `handoverInbox`,
 * `agentChats`, `ecsModel`), ein Warten meldet (`decisionWaits`: die Inbox merkt es für ihren Autopilot-Lauf) oder fragt
 * (`askAutopilotQuestion`), startet sie; startet sie nicht
 * (abgeschaltet), fehlt der Dienst wie ohne die Erweiterung.
 */
import type { Contributes } from './core-activation'
import type { MainContributions } from './contributions'

const SERVICES = [
  'handoverInbox',
  'agentChats',
  'ecsModel',
  'workflowDecisions',
  'pullRequestFacts',
  'pullRequestClaims',
  'autopilotTemplates'
] as const

export function serviceContributions<O>(
  contributes: Contributes<O>,
  started: () => O | undefined,
  activate: () => O | undefined,
  facade: MainContributions
): void {
  const { switchOffWork, isGuest, decisionWaits, askAutopilotQuestion } = contributes
  if (switchOffWork) facade.switchOffWork = () => withOwn(started(), switchOffWork, 0)
  if (isGuest) facade.isGuest = (page) => withOwn(started(), (own) => isGuest(own, page), false)
  if (decisionWaits) facade.decisionWaits = (wait) => withOwn(activate(), (own) => decisionWaits(own, wait), undefined)
  if (askAutopilotQuestion)
    facade.askAutopilotQuestion = (root, ask) =>
      withOwn(activate(), (own) => askAutopilotQuestion(own, root, ask), Promise.resolve('unavailable' as const))
  for (const key of SERVICES) {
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
