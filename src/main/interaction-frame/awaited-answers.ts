/**
 * Auf welche neuen Antworten Workflow-Läufe und Ticketläufe des Autopiloten gerade warten (workflow-board/94 und 96): Die Läufe melden es über den Port
 * `WorkflowDecisions`, der App-Rahmen bietet danach „Noch einmal freigeben“ an. Nur im Speicher; nach einem Neustart meldet
 * der nächste Takt der Läufe es wieder.
 */
import { sameJson } from '../../shared/interactions/canonical-json'
import type { AwaitedAnswer, AwaitingRuns } from '../../shared/interactions/release-again'
import type { Disposable } from '../ports/disposable'

/** Die Zustandsquelle (`page/state-source.ts`) gibt der Zusammenbau herein: Der Rahmen kennt die Fensterschicht nicht. */
interface Changes {
  on(listener: (environmentId: string) => void): Disposable
  emit(environmentId: string): void
}

export function createAwaitedAnswers(changes: Changes) {
  /** Je Art von Läufen und Umgebung: Workflows und Autopilot melden getrennt, keiner löscht den Stand des anderen. */
  const reported = {
    workflow: new Map<string, readonly AwaitedAnswer[]>(),
    autopilot: new Map<string, readonly AwaitedAnswer[]>()
  } satisfies Record<AwaitingRuns, Map<string, readonly AwaitedAnswer[]>>
  const by = (kind: AwaitingRuns, environmentId: string): readonly AwaitedAnswer[] =>
    reported[kind].get(environmentId) ?? []
  const of = (environmentId: string) => [...by('workflow', environmentId), ...by('autopilot', environmentId)]
  return {
    of,
    /** Der ganze Stand einer Umgebung für Läufe dieser Art; er ersetzt den vorigen. Derselbe noch einmal meldet nichts. */
    report(environmentId: string, answers: readonly AwaitedAnswer[], kind: AwaitingRuns): void {
      const next = answers.map(({ interactionId, eventId }) => ({ interactionId, eventId }))
      if (sameJson(by(kind, environmentId), next)) return
      reported[kind].set(environmentId, next)
      changes.emit(environmentId)
    },
    onChange: changes.on
  }
}

export type AwaitedAnswers = ReturnType<typeof createAwaitedAnswers>
