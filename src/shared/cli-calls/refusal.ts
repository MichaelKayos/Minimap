/**
 * Ein Grund, aus dem ein Lauf nicht begann, als Fehler für die Oberfläche (cli-aufrufe/08): die Art aus `FailureKind`,
 * die Meldung das Wort aus `failures.refusals`, damit Dialog, Autopilot und `attach` „Flag gesperrt“ zeigen statt eines
 * gescheiterten Prozesses. `program-missing` (als Grund eines Laufs `not-installed`) ist `not-started`: Es lief sicher
 * kein Prozess. `too-large` ist kein Grund des Startdiensts, sondern des Prompts (P6), und nennt dazu den Ausweg.
 */
import type { Failure } from '../failure'
import { messages } from '../i18n/current'
import { stopReasonOf, type CallRefusal, type StartRefusal } from './types'

export function refusalFailure(given: StartRefusal | CallRefusal): Failure {
  const { failures } = messages()
  if (given === 'too-large') return { kind: given, message: failures.newSession.promptTooLong }
  const reason = given === 'not-installed' ? given : stopReasonOf(given)
  return { kind: reason === 'not-installed' ? 'not-started' : reason, message: failures.refusals[reason] }
}
