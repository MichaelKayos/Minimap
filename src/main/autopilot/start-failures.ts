import type { Failure } from '../../shared/failure'
import { maskCredentials } from '../../shared/util/credentials'
import type { PrepareResult } from '../../shared/git/worktree-preparation'
import {
  keptAffected,
  keptOutput,
  maskedCommands,
  type UnattendedStartOutcome
} from '../../shared/autopilot/unattended-start'

type StartFailure = Extract<UnattendedStartOutcome, { reason: string }>
/**
 * Eine gescheiterte Vorbereitung: als Ausgabe nur, was die Befehle schrieben
 * (Q78); `setup-approval`, wenn die Befehle noch nicht zugelassen sind. Welche
 * Befehle oder Dateien es betrifft, ist keine Ausgabe: Sie stehen in
 * `affected` (Q82), die Befehle ohne Zustimmung oder die Dateien, die sich
 * nicht kopieren ließen. Geheimnisse in den Befehlen sind maskiert, Pfade bleiben.
 */
export function preparationFailure(
  path: string,
  captured: string,
  prepared: Exclude<PrepareResult, { ok: true }>
): StartFailure {
  const output = keptOutput(captured.trimEnd())
  const affected = keptAffected(
    'approval' in prepared ? maskedCommands(prepared.approval) : 'files' in prepared ? prepared.files : []
  )
  return {
    reason: 'prepare-failed',
    worktree: path,
    ...(output && { output }),
    ...(affected && { affected }),
    failure: 'approval' in prepared ? 'setup-approval' : 'preparation-failed'
  }
}

export function launchFailure(
  worktree: string,
  { kind, message }: Failure,
  progress: { launched: boolean; verified: boolean },
  verifyCopy = false
): StartFailure {
  const output = keptOutput(toolOutput(message))
  return {
    reason: 'start-failed',
    worktree,
    ...(output && { output }),
    failure: kind,
    ...(progress.verified && verifyCopy && { copyVerified: true as const }),
    ...(progress.launched && { launched: true as const })
  }
}

/**
 * Ein Wurf beim Start (darf nicht vorkommen) für Protokoll und Stand, beide ohne Geheimnisse: Die Meldung kann den
 * Befehl mit seinen Variablen nennen.
 */
export function thrownFailure(thrown: unknown): { error: Error; failure: StartFailure } {
  const message = thrown instanceof Error ? thrown.message : String(thrown)
  const error = new Error(maskCredentials(message))
  if (thrown instanceof Error && thrown.stack) error.stack = maskCredentials(thrown.stack)
  return { error, failure: { reason: 'start-failed', output: keptOutput(message) } }
}

/**
 * Die Ausgabe von Claude in der Meldung eines gescheiterten Starts: Die erste
 * Zeile ist immer ein Satz der App (`Failed`), danach folgt, was Claude schrieb.
 * Den Satz nennt schon das Wort der Ursache (Q78); ohne Ausgabe bleibt nichts.
 */
function toolOutput(message: string): string {
  const lineBreak = message.indexOf('\n')
  return lineBreak < 0 ? '' : message.slice(lineBreak + 1).trim()
}
