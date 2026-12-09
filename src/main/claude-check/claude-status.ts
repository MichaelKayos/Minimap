/**
 * Die Prüfung von Claude Code im Hintergrund (app-rahmen/32): Sie beginnt beim
 * Start, ohne dass ein Fenster darauf wartet, und meldet jeden neuen Stand an
 * alle Fenster. Ein Erfolg gilt bis zum Ende der App; nach einem Fehler prüft
 * erst „Erneut prüfen“ wieder. Nie laufen zwei Prüfungen zugleich.
 */
import type { ClaudeCheckResult, ClaudeStatus } from '../../shared/claude-check'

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
  let current: ClaudeStatus | undefined
  let running: Promise<ClaudeStatus> | undefined

  function set(next: ClaudeStatus): void {
    current = next
    changed(next)
  }

  function run(): Promise<ClaudeStatus> {
    set({ state: 'checking' })
    const started = check()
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
      })
      .then((status) => {
        running = undefined
        set(status)
        return status
      })
    running = started
    return started
  }

  return {
    status() {
      if (!current) void run()
      return current!
    },
    start() {
      if (!current) void run()
    },
    recheck() {
      if (running) return running
      if (current?.state === 'ok') return Promise.resolve(current)
      return run()
    }
  }
}
