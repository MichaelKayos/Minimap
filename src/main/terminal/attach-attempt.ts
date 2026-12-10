/**
 * Ein Anhängen an eine Session in Schritten: die kurze ID suchen, prüfen,
 * dann die PTY starten oder ablehnen. Die Reihenfolge und das Warten
 * dazwischen entscheidet `nextAccess`; die Schritte lösen ihre Wirkungen aus,
 * ausgeführt in `terminals.ts` (sessions/48). Hier steht nur, was jeder
 * Schritt an Ein- und Ausgabe tut und wie das Anhängen endet.
 */
import type { Failure } from '../../shared/failure'
import type { AccessEffect, AccessEvent } from '../../shared/sessions/session-access'
import type { AttachSessionResult } from '../../shared/terminal'
import type { AttachId } from '../adapters/claude-cli'
import type { AttachTarget } from './terminal-runtime'

/**
 * Was das Anhängen an Ein- und Ausgabe braucht; kommt von der Route. Die
 * Reihenfolge der Stufen und das Warten dazwischen entscheidet `nextAccess`.
 */
export interface AttachSteps {
  /** Die Umgebung des Fensters, wenn bekannt: Nur Starts, deren Session dazu gehören kann, halten auf. */
  environment?: string | undefined
  /** Die kurze ID, wenn kein eigener Start oder kein eigenes Fortsetzen sie schon nennt. */
  lookUp(): Promise<AttachId | undefined>
  /**
   * Prüft vor dem Anhängen. `false`: ohne Fehler nicht anhängen; ein `Failure`
   * wird das Ergebnis. `own`: Das Fenster hat die Session selbst gestartet oder fortgesetzt.
   */
  check(found: { attachId?: AttachId | undefined; own: boolean }): Promise<AttachTarget | Failure | false>
}

/** Die Schritte eines Anhängens, ausgelöst durch die Wirkungen des Zugangs. */
export type AttemptRun = {
  [K in 'look-up' | 'check' | 'ready' | 'denied']: (effect: Extract<AccessEffect, { kind: K }>) => void
}

/** Was ein Anhängen von den Terminals braucht. */
interface AttemptParts {
  attempt: number
  steps: AttachSteps
  /** Gilt ein Ereignis des Zugangs (`dispatch` in `terminals.ts`). */
  dispatch(event: AccessEvent): unknown
  /** Ist das Anhängen zu Ende, kennen die Terminals es nicht mehr. */
  forget(): void
  /** Das Fenster, das fragt, ging beim Warten weg. */
  gone(): boolean
  /** Startet die PTY (`attachTerminal`); `attached: false`: Ein anderes Fenster hat die Session offen. */
  attach(target: AttachTarget): AttachSessionResult
}

/** Ohne Fehler nicht angehängt. */
const notAttached: AttachSessionResult = { ok: true, attached: false }

/**
 * Die Schritte des Anhängens `attempt` und sein Ergebnis. `attached: false`:
 * ohne Fehler nicht angehängt; ein `Failure` eines Schritts wird das Ergebnis.
 * Nur was nicht vorkommen darf (eine Ausnahme), lässt das Ergebnis scheitern.
 */
export function attachAttempt({ attempt, steps, dispatch, forget, gone, attach }: AttemptParts): {
  run: AttemptRun
  result: Promise<AttachSessionResult>
} {
  let run!: AttemptRun
  const result = new Promise<AttachSessionResult>((resolve, reject) => {
    let target: AttachTarget | undefined
    const finish = (outcome: () => void): void => {
      forget()
      dispatch({ type: 'attach-end', attempt })
      outcome()
    }
    const fail = (error: unknown): void => finish(() => reject(error))
    run = {
      'look-up': ({ attachId }) =>
        void (attachId ? Promise.resolve(attachId as AttachId) : steps.lookUp()).then(
          (found) => dispatch({ type: 'looked-up', attempt, ...(found && { attachId: found }) }),
          fail
        ),
      check: ({ attachId, own }) =>
        void steps.check({ attachId: attachId as AttachId | undefined, own }).then((checked) => {
          if (!checked) return finish(() => resolve(notAttached))
          if ('kind' in checked) return finish(() => resolve({ ok: false, failure: checked }))
          target = checked
          dispatch({ type: 'checked', attempt })
        }, fail),
      // Nach dem laufenden Schritt: Hier beginnt die PTY, das Ereignis kann noch Wirkungen haben.
      ready: () =>
        void Promise.resolve().then(() => {
          if (gone()) return finish(() => resolve(notAttached))
          try {
            const attached = attach(target!)
            finish(() => resolve(attached))
          } catch (error) {
            fail(error)
          }
        }),
      denied: () => finish(() => resolve(notAttached))
    }
  })
  return { run, result }
}
