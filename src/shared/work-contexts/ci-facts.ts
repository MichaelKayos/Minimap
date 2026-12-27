/**
 * CI-Status für einen Arbeitsstand (M15, Ticket 62.1) aus Quellen, die es ohnehin gibt; es gibt keinen
 * eigenen Abfragedienst:
 *
 * - Minimaps Git-Aktion „Rückmeldung“ (`feedback`): die Checks des Pull Requests der Session, ob der
 *   Nutzer sie im Chat abruft oder eine CI-Automation sie liest.
 * - Ein einzelnes `gh pr checks` des Agenten zum Pull Request des eigenen Branches, nur mit Exit-Code 0.
 *   Exit-Code 8 heißt ausstehend, 1 fehlgeschlagen oder Fehler von `gh`; beides bleibt unbekannt. Mit
 *   `--json`, `--jq`, `--template` oder `--web` endet `gh` mit 0, gleich wie die Checks stehen.
 *
 * Ausstehende, unvollständige oder leere Rückmeldungen ergeben keinen Fakt.
 */
import { factKey, type FactInput } from './events'

type Draft = Omit<FactInput, 'text'>

/** Eine Rückmeldung aus Minimaps Git-Aktion: Pull Request, Stand der Arbeitskopie und Checks. */
export interface GitFeedback {
  kind: 'git-feedback'
  sessionId: string
  number: number
  /** Der Stand der Arbeitskopie, auf den sich die Rückmeldung bezieht. */
  version: string
  items: readonly { kind: 'check' | 'review' | 'comment'; checkState?: 'failed' | 'passed' | 'pending' | undefined }[]
  partial: boolean
}

/**
 * Nur der Pull Request des eigenen Branches, ohne Ausgabeformat, ohne anderes Repository und ohne
 * `--required` (dann belegt Exit-Code 0 nur die Pflicht-Checks).
 */
const CHECKS_COMMAND = /^\s*gh\s+pr\s+checks(?:\s+(?:--watch|--fail-fast|(?:-i|--interval)(?:\s+|=)\d+))*\s*$/

export const isChecksCommand = (command: string): boolean => CHECKS_COMMAND.test(command)

/** Fehlgeschlagen, sobald ein Check fehlschlug; bestanden nur bei vollständiger Liste ohne Ausstehendes. */
function feedbackOutcome({ items, partial }: GitFeedback): 'passed' | 'failed' | undefined {
  const checks = items.filter((item) => item.kind === 'check')
  if (checks.some((check) => check.checkState === 'failed')) return 'failed'
  if (partial || !checks.length) return undefined
  return checks.every((check) => check.checkState === 'passed') ? 'passed' : undefined
}

/** Der CI-Fakt einer Rückmeldung; je Pull Request, Stand und Ergebnis einer. */
export function feedbackFacts(feedback: GitFeedback, at: number): Draft[] {
  const outcome = feedbackOutcome(feedback)
  if (!outcome) return []
  const { sessionId, number, version } = feedback
  return [
    {
      key: factKey(sessionId, 'ci', String(number), version, outcome),
      kind: 'ci',
      outcome,
      subject: `#${number}`,
      source: 'minimap',
      session: sessionId,
      at
    }
  ]
}
