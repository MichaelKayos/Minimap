/**
 * Baustein „Beenden“: lässt eine Session im Hintergrund mit `claude stop`
 * aufhören. Die Unterhaltung bleibt. `claude attach` weckt eine gestoppte
 * Session wieder auf. Darum trennt die App erst ihr eigenes `attach` und hängt
 * sich währenddessen nicht neu an.
 */
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import type { StopPhase } from '../../shared/session-progress'
import { messages } from '../../shared/i18n/current'
import { timeOperation } from '../../shared/util/timing'
import { Failed } from '../../shared/failure'
import type { AttachId } from '../ports/claude-cli'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import type { StopSessionResult } from '../../shared/session'
import type { SessionId } from '../../shared/brands'
import type { StopDependencies } from '../quit'

const unconditional = () => true

/**
 * Beendet die Session, die unter genau dieser ID läuft. `stopped: false`: Die
 * geprüfte ID läuft nicht mehr oder die Zustimmung ist erloschen. Scheitert das Beenden, steht der Grund im
 * Ergebnis: `busy` (das `attach` endete nicht), `elsewhere` (nicht im
 * Hintergrund), `cli-failed` (`claude stop`).
 */
export function stopRunning(
  deps: StopDependencies,
  sessionId: SessionId,
  progress: (phase: StopPhase) => void = () => {},
  justChecked?: ListedNow,
  valid?: () => boolean
): Promise<StopSessionResult> {
  return deps.terminals.stopSession(
    sessionId,
    (allowed = valid ?? unconditional) =>
      halt(deps, sessionId, progress, justChecked, allowed).finally(() => {
        deps.forgetLocation(sessionId)
        deps.schedulePush()
      }),
    valid
  )
}

const busy = (): StopSessionResult => ({
  ok: false,
  failure: { kind: 'busy', message: messages().failures.rename.changing }
})
const skipped = { ok: true, stopped: false } as const

/** Direkt vor dem Trennen prüfen. Ein direkter Lauf ist mit dem Trennen schon beendet. */
async function detach(
  deps: StopDependencies,
  sessionId: SessionId,
  direct: boolean,
  valid: () => boolean
): Promise<StopSessionResult | undefined> {
  if (deps.mayStop && !deps.mayStop(sessionId)) return busy()
  await deps.pushNow()
  if (!valid()) return skipped
  if (deps.mayStop && !deps.mayStop(sessionId)) return busy()
  const failure = await (deps.confirmForce
    ? deps.terminals.closeTerminal(sessionId, deps.confirmForce)
    : deps.terminals.closeTerminal(sessionId))
  if (failure) return { ok: false, failure }
  return direct ? { ok: true, stopped: true } : undefined
}

async function halt(
  deps: StopDependencies,
  sessionId: SessionId,
  progress: (phase: StopPhase) => void,
  justChecked: ListedNow | undefined,
  valid: () => boolean
): Promise<StopSessionResult> {
  const direct = deps.terminals.isDirectTerminal?.(sessionId) ?? false
  let listed = justChecked
  // Ohne Attach kann `stop` direkt auf die frische Abfrage folgen. Nach einem
  // Trennen wird der Ort erneut abgefragt, damit kein alter Stand gilt.
  if (direct || listed?.location !== 'background' || !listed.attachId || deps.terminals.hasTerminalWork(sessionId)) {
    progress('disconnecting')
    const result = await timeOperation('sessions:stop.detach', () => detach(deps, sessionId, direct, valid))
    if (result) return result
    if (!valid()) return skipped
    progress('verifying')
    listed = await timeOperation('sessions:stop.verify', () => deps.listedAfresh(sessionId))
  }
  if (!listed || !valid()) return skipped
  const { location, attachId } = listed
  // Nur im Hintergrund. Eine Session in einem Terminal beendet die App nie.
  if (location !== 'background' || !attachId) {
    return { ok: false, failure: { kind: 'elsewhere', message: messages().failures.common.notInBackground } }
  }
  progress('stopping')
  return valid() ? stopBackground(deps, sessionId, attachId, valid) : skipped
}

async function stopBackground(
  deps: StopDependencies,
  sessionId: SessionId,
  attachId: AttachId,
  valid: () => boolean
): Promise<StopSessionResult> {
  if (deps.mayStop && !deps.mayStop(sessionId)) return busy()
  const ended = deps.stopping?.(sessionId)
  const beforeRun = (): undefined => {
    if (!valid()) throw new Failed(withdrawn)
    if (deps.mayStop && !deps.mayStop(sessionId)) throw new Failed('busy', messages().failures.rename.changing)
  }
  const result = await cliStop(deps, attachId, valid === unconditional && !deps.mayStop ? undefined : beforeRun)
  if (!result.ok || !result.stopped || !ended) return result
  for (let count = 0; count < 12; count++) {
    if (ended()) return result
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return ended() ? result : { ok: false, failure: { kind: 'busy', message: messages().failures.stop.unresponsive } }
}

// Der Kontoweg reicht die Fehlerdaten unverändert weiter. Nur dieser Widerruf ist kein Startfehler.
const withdrawn = { kind: 'not-started', message: '' } as const

/**
 * `claude stop` für die kurze ID; scheitert er, `cli-failed` mit seiner Ausgabe. Lässt sich der Aufruf nicht
 * zusammensetzen, kommt der Grund des Startdiensts mit seinem Wort (cli-aufrufe/08).
 */
async function cliStop(
  deps: StopDependencies,
  attachId: AttachId,
  beforeRun?: () => undefined
): Promise<StopSessionResult> {
  let ran
  try {
    ran = await timeOperation('sessions:stop.cli', () =>
      beforeRun ? deps.cli.stop(attachId, beforeRun) : deps.cli.stop(attachId)
    )
  } catch (error) {
    if (error instanceof Failed) return error.failure === withdrawn ? skipped : { ok: false, failure: error.failure }
    throw error
  }
  const { stdout, stderr, exitCode } = ran
  if (exitCode === 0) return { ok: true, stopped: true }
  // Farben und andere Steuerfolgen gehören nicht in die Meldung (B11).
  const output = stripVTControlCharacters(`${stderr}${stdout}`).trim()
  const message = `${messages().failures.common.commandFailed('claude stop', exitCode)}\n${output}`
  return { ok: false, failure: { kind: 'cli-failed', message } }
}
