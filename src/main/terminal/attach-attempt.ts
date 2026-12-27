/**
 * Ein Anhängen an eine Session in Schritten: die kurze ID suchen, prüfen,
 * dann die PTY starten oder ablehnen. Die Reihenfolge und das Warten
 * dazwischen entscheidet `nextAccess`; die Schritte lösen ihre Wirkungen aus,
 * ausgeführt in `terminals.ts` (sessions/48). Hier steht nur, was jeder
 * Schritt an Ein- und Ausgabe tut und wie das Anhängen endet.
 */
import type { Failure } from '../../shared/failure'
import type { LaunchContext } from '../../shared/sessions/session-access-model'
import type { AccessEffect, AccessEvent } from '../../shared/sessions/session-access'
import type { AttachSessionResult } from '../../shared/terminal'
import type { AttachId } from '../adapters/claude-cli'
import type { AttachTarget } from './terminal-runtime'

/**
 * Was das Anhängen an Ein- und Ausgabe braucht; kommt von der Route. Die
 * Reihenfolge der Stufen und das Warten dazwischen entscheidet `nextAccess`.
 */
export interface AttachSteps {
  /** Die Verbindung im Fenster, die zu diesem Versuch gehört. */
  connection?: string
  /** Die Umgebung des Fensters, wenn bekannt: Nur Starts, deren Session dazu gehören kann, halten auf. */
  environment?: string | undefined
  /** Die kurze ID, wenn kein eigener Start oder kein eigenes Fortsetzen sie schon nennt. */
  lookUp(): Promise<AttachId | undefined>
  /**
   * Prüft vor dem Anhängen. `false`: ohne Fehler nicht anhängen; ein `Failure`
   * wird das Ergebnis. `own`: Das Fenster hat die Session selbst gestartet oder fortgesetzt.
   */
  check(found: {
    attachId?: AttachId | undefined
    direct?: true | undefined
    own: boolean
    launch?: LaunchContext | undefined
  }): Promise<AttachTarget | Failure | false>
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
  dispatch(event: AccessEvent): readonly AccessEffect[]
  /** Ist das Anhängen zu Ende, kennen die Terminals es nicht mehr. */
  forget(): void
  busy(): Failure
  /** Bittet mit der geprüften Startumgebung um Freigabe und führt den erlaubten Spawn aus. */
  admit(target: AttachTarget, generation: number): AttachSessionResult | undefined
}

/** Ohne Fehler nicht angehängt. */
const notAttached: AttachSessionResult = { ok: true, attached: false }

/** Ein schon offenes Terminal zählt nur für die Verbindung, der es gehört. */
export function attachAdmission(
  effects: readonly AccessEffect[],
  differentConnection: boolean,
  busy: () => Failure
): AttachSessionResult | undefined {
  if (!effects.some((effect) => effect.kind === 'attach-admitted')) return undefined
  const refused = effects.find((effect) => effect.kind === 'refused')
  if (refused?.reason === 'ending' || (!refused && differentConnection)) return { ok: false, failure: busy() }
  return refused ? notAttached : { ok: true, attached: true }
}

/**
 * Die Schritte des Anhängens `attempt` und sein Ergebnis. `attached: false`:
 * ohne Fehler nicht angehängt; ein `Failure` eines Schritts wird das Ergebnis.
 * Nur was nicht vorkommen darf (eine Ausnahme), lässt das Ergebnis scheitern.
 */
export function attachAttempt({ attempt, steps, dispatch, forget, admit, busy }: AttemptParts): {
  run: AttemptRun
  result: Promise<AttachSessionResult>
} {
  let run!: AttemptRun
  const result = new Promise<AttachSessionResult>((resolve, reject) => {
    let target: { generation: number; context: AttachTarget } | undefined
    const finish = (outcome: () => void): void => {
      forget()
      dispatch({ type: 'attach-end', attempt })
      outcome()
    }
    const fail = (error: unknown): void => finish(() => reject(error))
    function failed(type: 'looked-up' | 'checked', generation: number, outcome: () => void): void {
      const effects = dispatch({ type, attempt, generation, failed: true })
      if (effects.some((effect) => effect.kind === 'attach-rejected')) finish(outcome)
    }
    run = {
      'look-up': ({ attachId, direct, generation }) =>
        void (attachId || direct ? Promise.resolve(attachId) : steps.lookUp()).then(
          (found) => dispatch({ type: 'looked-up', attempt, generation, ...(found && { attachId: found }) }),
          (error: unknown) => failed('looked-up', generation, () => reject(error))
        ),
      check: ({ attachId, direct, own, generation, launch }) =>
        void steps.check({ attachId, direct, own, launch }).then(
          (checked) => {
            if (!checked) return failed('checked', generation, () => resolve(notAttached))
            if ('kind' in checked) return failed('checked', generation, () => resolve({ ok: false, failure: checked }))
            if (!target || target.generation < generation) target = { generation, context: checked }
            dispatch({ type: 'checked', attempt, generation })
          },
          (error: unknown) => failed('checked', generation, () => reject(error))
        ),
      ready: ({ generation }) =>
        void Promise.resolve().then(() => {
          try {
            if (target?.generation !== generation) return
            // Auch nach dem Warten auf das Ende der alten PTY gelten die aktuellen Regeln.
            const failure = target.context.permission?.()
            if (failure) return finish(() => resolve({ ok: false, failure }))
            const attached = admit(target.context, generation)
            if (attached) finish(() => resolve(attached))
          } catch (error) {
            fail(error)
          }
        }),
      denied: ({ reason }) => finish(() => resolve(reason === 'busy' ? { ok: false, failure: busy() } : notAttached))
    }
  })
  return { run, result }
}
