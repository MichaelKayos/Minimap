/**
 * Eine Aktion des Steuerns an ein Fenster geben (agenten-zugriff/10): genau eine Nachricht (`view.steer`) an die Seite
 * dieses Fensters, und seine Antwort (`view.steered`). Ob das Fenster wechselt oder nur vorschlägt (E5), entscheidet
 * die Oberfläche; hier kommt kein Fenster nach vorn. Schließt oder lädt das Fenster neu, gibt es kein Fenster
 * (`no-window`); antwortet es nicht, `unanswered`, und nach dieser Frist wechselt es auch nicht mehr (`until`).
 */
import type { SteerAction, SteerAnswer, SteerCaller } from '../../shared/agent-api/steering'
import { view as contract } from '../../shared/contract/view'
import type { WindowConnection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import type { ScopeOf } from '../page/connection-scope'
import { publish } from '../page/publish'
import { QUESTION_TIMEOUT_MS, readyToAsk, windowQuestions } from '../page/window-question'

/** So viel früher als hier die Wartezeit endet die Frist des Fensters: Seine Antwort soll noch ankommen. */
const ANSWER_MARGIN_MS = 1_000

type SteeredWindow = SteerAnswer | 'no-window' | 'unanswered'

export interface Steering {
  /** Gibt die Aktion dem Fenster `windowId` und wartet auf seine Antwort. */
  steer(windowId: string, request: { action: SteerAction; caller: SteerCaller }): Promise<SteeredWindow>
  /** Die Antwort eines Fensters; nur das gefragte zählt. */
  steered(page: Pick<WindowConnection, 'id'>, answer: { requestId: number; answer: SteerAnswer }): void
}

interface SteeringParts {
  registry: Pick<WindowRegistry, 'pages' | 'windowPresence'>
  scopeOf: ScopeOf
}

export function createSteering({ registry, scopeOf }: SteeringParts): Steering {
  const questions = windowQuestions<SteeredWindow>('no-window')
  return {
    async steer(windowId, request) {
      const page = registry.pages().find(({ id }) => id === windowId)
      if (!page || !readyToAsk(page)) return 'no-window'
      const focused = registry.windowPresence(page.pageId)?.focused ?? false
      const until = Date.now() + QUESTION_TIMEOUT_MS - ANSWER_MARGIN_MS
      return questions.ask(
        page,
        scopeOf,
        (requestId) => publish(page, contract.steer, { requestId, focused, until, ...request }),
        async () => 'unanswered'
      )
    },
    steered: (page, { requestId, answer }) => questions.answer(requestId, answer, page)
  }
}
