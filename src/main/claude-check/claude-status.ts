/**
 * Die Prüfung von Claude Code im Hintergrund (app-rahmen/32): Sie beginnt beim
 * Start, ohne dass ein Fenster darauf wartet, und meldet jeden neuen Stand an
 * alle Fenster. Ein Erfolg gilt bis zum Ende der App; nach einem Fehler prüft
 * erst „Erneut prüfen“ wieder. Nie laufen zwei Prüfungen zugleich.
 */
import type { ClaudeCheckResult, ClaudeStatus } from '../../shared/claude-check'
import { createStatusKeeper } from './status-keeper'

export interface ClaudeStatusKeeper {
  /** Der Stand jetzt. Vor dem ersten `start` gilt die Prüfung als laufend und beginnt. */
  status(): ClaudeStatus
  /** Beginnt die Prüfung, falls sie noch nie lief. */
  start(): void
  /** Prüft nach einem Fehler neu; läuft schon eine Prüfung oder hat sie geklappt, gilt deren Ergebnis. */
  recheck(): Promise<ClaudeStatus>
}

const statusOf = (result: ClaudeCheckResult): ClaudeStatus =>
  result.ok ? { state: 'ok' } : { state: 'failed', missing: result.missing, fix: result.fix, details: result.details }

export function claudeStatusKeeper(
  check: () => Promise<ClaudeCheckResult>,
  changed: (status: ClaudeStatus) => void,
  onError: (error: unknown) => void = () => undefined
): ClaudeStatusKeeper {
  return createStatusKeeper({
    checking: () => ({ state: 'checking' }),
    run: () =>
      check()
        .then(statusOf)
        .catch((error: unknown): ClaudeStatus => {
          // `checkClaude` fängt selbst; das hier wäre ein Fehler im Ablauf.
          onError(error)
          return {
            state: 'failed',
            missing: error instanceof Error ? error.message : String(error),
            fix: { kind: 'install', command: '' },
            details: ''
          }
        }),
    changed,
    skipRecheck: (current) => current?.state === 'ok'
  })
}
