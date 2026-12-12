/** Begrenzte Wartezeit und Signale beim Beenden einer PTY. */
export type KillMode = 'hangup' | 'terminate' | 'force'

/** So lange darf ein Prozess nach der Bitte zum Enden brauchen, bevor die App ihn hart beendet. */
const FORCE_AFTER_MS = 3_000
/** So lange wartet sie danach noch auf sein Ende. */
const GIVE_UP_AFTER_MS = 1_000
/** Nach dem harten Beenden: So lange noch, dann gilt der Prozess als verloren. */
export const LOST_AFTER_MS = 5_000
// --- Beenden: bitten, nach N s hart beenden (Anhängen und Start-Terminal) ---

export type EndingTimer = 'force' | 'give-up' | 'lost'

/** Ein Prozess, den die App zu Ende bittet und, endet er nicht, hart beendet. */
export interface Ending {
  /** Erst ab dem Start der PTY läuft die Frist: Vorher liest ein ConPTY die Bitte nicht. */
  readonly started: boolean
  /** asked: gebeten; forced: hart beendet; over: zu Ende oder verloren. */
  readonly stage: 'asked' | 'forced' | 'over'
}

export type EndingEvent =
  | { readonly type: 'started' }
  | { readonly type: 'timeout'; readonly timer: EndingTimer }
  | { readonly type: 'exit' }

export type EndingEffect =
  | { readonly kind: 'kill'; readonly mode: KillMode }
  | { readonly kind: 'set-timer'; readonly timer: EndingTimer; readonly ms: number }
  | { readonly kind: 'clear-timer'; readonly timer: EndingTimer }
  /** Wer auf das Ende wartet, wartet nicht länger: Es kam, oder die App gibt auf. */
  | { readonly kind: 'settled' }
  /** Endete auch nach `force` nicht: gilt als verloren. */
  | { readonly kind: 'lost' }

interface EndingStep {
  readonly ending: Ending
  readonly effects: readonly EndingEffect[]
}

const forceTimer: EndingEffect = { kind: 'set-timer', timer: 'force', ms: FORCE_AFTER_MS }

/**
 * Bittet den Prozess zu enden. Der Kill steht in jeder Folge zuletzt: Endet
 * der Prozess darauf sofort, sind die Zeitgeber schon gesetzt und werden mit
 * dem Ende wieder gelöscht.
 */
export function beginEnding(ask: Exclude<KillMode, 'force'>, started: boolean): EndingStep {
  return {
    ending: { started, stage: 'asked' },
    effects: [...(started ? [forceTimer] : []), { kind: 'kill', mode: ask }]
  }
}

const unchanged = (ending: Ending): EndingStep => ({ ending, effects: [] })

function endingStarted(ending: Ending): EndingStep {
  if (ending.started) return unchanged(ending)
  return { ending: { ...ending, started: true }, effects: ending.stage === 'asked' ? [forceTimer] : [] }
}

function endingTimeout(ending: Ending, timer: EndingTimer): EndingStep {
  if (timer === 'force') {
    if (ending.stage !== 'asked') return unchanged(ending)
    return {
      ending: { ...ending, stage: 'forced' },
      effects: [
        { kind: 'set-timer', timer: 'give-up', ms: GIVE_UP_AFTER_MS },
        { kind: 'set-timer', timer: 'lost', ms: LOST_AFTER_MS },
        { kind: 'kill', mode: 'force' }
      ]
    }
  }
  if (timer === 'give-up') return { ending, effects: [{ kind: 'settled' }] }
  return { ending: { ...ending, stage: 'over' }, effects: [{ kind: 'lost' }, { kind: 'settled' }] }
}

/** Die Zeitgeber, die in dieser Stufe noch laufen können. */
function pendingTimers(ending: Ending): EndingTimer[] {
  if (ending.stage === 'forced') return ['give-up', 'lost']
  return ending.started ? ['force'] : []
}

function endingExit(ending: Ending): EndingStep {
  return {
    ending: { ...ending, stage: 'over' },
    effects: [
      ...pendingTimers(ending).map((timer): EndingEffect => ({ kind: 'clear-timer', timer })),
      { kind: 'settled' }
    ]
  }
}

/** Ein Schritt des Beendens. Ist es vorbei, ändert nichts mehr etwas. */
export function stepEnding(ending: Ending, event: EndingEvent): EndingStep {
  if (ending.stage === 'over') return unchanged(ending)
  if (event.type === 'started') return endingStarted(ending)
  if (event.type === 'timeout') return endingTimeout(ending, event.timer)
  return endingExit(ending)
}
