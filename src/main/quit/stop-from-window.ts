/** „Beenden“ aus einem Fenster: mit Rückfrage und Meldung. */
import { failureOf, type Failure } from '../../shared/failure'
import type { StopSessionResult } from '../../shared/session'
import type { StopPhase } from '../../shared/session-progress'
import { messages } from '../../shared/i18n/current'
import { timeOperation } from '../../shared/util/timing'
import { runningOf, type StopDependencies } from './stop'
import type { WindowConnection } from '../ports/connection'
import type { StopQuestions } from './stop-question'
import { showNotice } from '../page/window-notice'
import type { DialogHost } from '../ports/host-dialog'
import type { ScopeOf } from '../page/connection-scope'
import type { SessionId } from '../../shared/brands'

/** In der Oberfläche des Fensters, nicht als Meldung des Systems. */
function confirmed(
  { askStop }: Pick<StopQuestions, 'askStop'>,
  contents: WindowConnection,
  scopeOf: ScopeOf,
  title: string,
  attached = false
): Promise<boolean> {
  const text = messages().dialogs.stop
  return askStop(contents, scopeOf, {
    message: attached ? text.question(title) : text.stillRunning(title),
    detail: attached ? `${text.disconnects} ${text.canResume}` : text.canResume
  })
}

/** Wie `StopDependencies`, dazu der Dialog des Systems für Meldungen ohne Fenster und der Bereich der Fenster. */
export type StopFromWindowDependencies = StopDependencies & { dialog: Pick<DialogHost, 'message'>; scopeOf: ScopeOf }

interface StopRequest {
  deps: StopFromWindowDependencies
  question: Pick<StopQuestions, 'askStop'>
  sessionId: SessionId
  title: string
  contents: WindowConnection
  progress: (phase: StopPhase) => void
}

/** Ohne Fehler nicht beendet: „Abbrechen“ oder schon ein Beenden aus einem Fenster. */
const notStopped: StopSessionResult = { ok: true, stopped: false }
const stopped: StopSessionResult = { ok: true, stopped: true }

/** Der ausdrücklich verlangte Stopp bleibt gültig, auch wenn ein gleichzeitiges App-Ende abbricht. */
const requestedHere = () => true

const lookup = (deps: StopDependencies, sessionId: SessionId, fresh: boolean) =>
  timeOperation('sessions:stop.lookup', () => runningOf(deps, sessionId, fresh))

/**
 * Unter Windows mit offenem Terminal: vor dem Trennen fragen, denn „Abbrechen“
 * lässt das Terminal offen. Ob die Session beendet werden darf, entscheidet
 * danach allein die frische Abfrage.
 */
async function stopWithTerminal({
  deps,
  question,
  sessionId,
  title,
  contents,
  progress
}: StopRequest): Promise<StopSessionResult> {
  progress('confirming')
  if (!(await confirmed(question, contents, deps.scopeOf, title, true))) return notStopped
  const confirmForce = async () => {
    const text = messages().failures.stop
    return (
      (await question.askStop(contents, deps.scopeOf, {
        message: text.unresponsive,
        detail: text.force,
        action: text.forceAction
      })) && !contents.isClosed()
    )
  }
  const first = await deps.stopTerminal({ ...deps, confirmForce }, sessionId, progress, undefined, requestedHere)
  if (!first.ok || first.stopped) return first
  // Ist die bisherige ID verschwunden, kann /bg sie weitergeführt haben.
  const continuation = await deps.continuationOf(sessionId)
  if (continuation && continuation !== sessionId) {
    progress('checking')
    const running = await lookup(deps, continuation, true)
    const next = running && (await deps.stopTerminal(deps, running.id, progress, running, requestedHere))
    if (next && !next.ok) return next
  }
  return stopped
}

/** Ohne Terminal: Die Liste sagt, ob und unter welcher ID die Session läuft. */
async function stopListed(
  { deps, question, sessionId, title, contents, progress }: StopRequest,
  fresh: boolean
): Promise<StopSessionResult> {
  let running = await lookup(deps, sessionId, fresh)
  // Rückfrage nur bei Status *läuft*.
  if (running?.status === 'running') {
    progress('confirming')
    if (!(await confirmed(question, contents, deps.scopeOf, title))) return notStopped
    // Während der Rückfrage kann `/bg` ihr eine neue ID gegeben haben.
    progress('checking')
    running = await lookup(deps, sessionId, fresh)
  }
  if (running) {
    const result = await deps.stopTerminal(deps, running.id, progress, fresh ? running : undefined, requestedHere)
    if (!result.ok) return result
    return stopped
  }
  // Sie war schon beendet. Ein älterer Öffnungswunsch darf sie nicht wieder wecken.
  return deps.terminals.stopSession(sessionId, async () => {
    deps.schedulePush()
    return stopped
  })
}

/**
 * „Beenden“ aus einem Fenster. Die Sessions, für die eine Rückfrage oder das Beenden noch läuft, gehören zu diesem
 * Objekt, im Zusammenbau gebaut (architecture/94).
 */
export function createStopFromWindow(question: Pick<StopQuestions, 'askStop'>) {
  const requested = new Set<string>()

  /** `stopped: true`: Die Session läuft nicht mehr. Ein Fehler steht im Ergebnis, die Meldung zeigt das Fenster. */
  return async function stopFromWindow(
    deps: StopFromWindowDependencies,
    sessionId: SessionId,
    title: string,
    contents: WindowConnection,
    progress: (phase: StopPhase) => void
  ): Promise<StopSessionResult> {
    if (requested.has(sessionId)) return notStopped
    requested.add(sessionId)
    const request: StopRequest = { deps, question, sessionId, title, contents, progress }
    // Im Fenster, das gefragt hat (U8). Ist es zu, als Dialog.
    const failed = (failure: Failure): StopSessionResult => {
      showNotice(deps.dialog, contents, { message: messages().dialogs.stop.failed(title), detail: failure.message })
      return { ok: false, failure }
    }
    try {
      const fresh = deps.platform.id === 'win32'
      const isDirect = deps.terminals.isDirectTerminal?.(sessionId) ?? false
      const result =
        isDirect || (fresh && deps.terminals.hasTerminalWork(sessionId))
          ? await stopWithTerminal(request)
          : await stopListed(request, fresh)
      return result.ok ? result : failed(result.failure)
    } catch (error) {
      // Was nicht vorkommen darf, etwa eine gescheiterte Abfrage der Liste.
      return failed(failureOf(error))
    } finally {
      requested.delete(sessionId)
    }
  }
}
