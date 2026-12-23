/**
 * Ein Grund des Startdiensts als Fehler für die Oberfläche (cli-aufrufe/08): die Art aus `FailureKind`, die Meldung das
 * Wort des Teils „Aufruf“ (`cliCalls.view.reasons`), damit Dialog, Autopilot und `attach` „Flag gesperrt“ zeigen statt
 * eines gescheiterten Prozesses. `program-missing` ist `not-started`: Es lief sicher kein Prozess.
 */
import type { Failure } from '../failure'
import { cliCallMessages } from '../i18n/cli-calls'
import { processLanguage } from '../i18n/current'
import type { CliCallReason } from './types'

export function refusalFailure(reason: CliCallReason): Failure {
  const message = cliCallMessages[processLanguage()].cliCalls.view.reasons[reason]
  return { kind: reason === 'program-missing' ? 'not-started' : reason, message }
}
