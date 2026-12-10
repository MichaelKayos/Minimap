/** „Beenden“ aus einem Fenster: mit Rückfrage und Meldung. */
import type { StopPhase } from '../../shared/session-progress'
import { messages } from '../../shared/i18n/current'
import { timeOperation } from '../../shared/util/timing'
import { runningOf, stopRunning, type StopDependencies } from './stop'
import type { Page } from '../ports/page'
import type { StopQuestions } from './stop-question'
import { detailOf, showNotice } from '../page/window-notice'
import type { DialogHost } from '../ports/host-dialog'
import type { ScopeOf } from '../page/window-scope'

/** In der Oberfläche des Fensters, nicht als Meldung des Systems. */
function confirmed(
  { askStop }: Pick<StopQuestions, 'askStop'>,
  contents: Page,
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
  sessionId: string
  title: string
  contents: Page
  progress: (phase: StopPhase) => void
}

const lookup = (deps: StopDependencies, sessionId: string, fresh: boolean) =>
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
}: StopRequest): Promise<boolean> {
  progress('confirming')
  if (!(await confirmed(question, contents, deps.scopeOf, title, true))) return false
  if (await stopRunning(deps, sessionId, progress)) return true
  // Ist die bisherige ID verschwunden, kann /bg sie weitergeführt haben.
  const continuation = await deps.continuationOf(sessionId)
  if (continuation && continuation !== sessionId) {
    progress('checking')
    const running = await lookup(deps, continuation, true)
    if (running) await stopRunning(deps, running.id, progress, running)
  }
  return true
}

/** Ohne Terminal: Die Liste sagt, ob und unter welcher ID die Session läuft. */
async function stopListed(
  { deps, question, sessionId, title, contents, progress }: StopRequest,
  fresh: boolean
): Promise<boolean> {
  let running = await lookup(deps, sessionId, fresh)
  // Rückfrage nur bei Status *läuft*.
  if (running?.status === 'running') {
    progress('confirming')
    if (!(await confirmed(question, contents, deps.scopeOf, title))) return false
    // Während der Rückfrage kann `/bg` ihr eine neue ID gegeben haben.
    progress('checking')
    running = await lookup(deps, sessionId, fresh)
  }
  if (running) await stopRunning(deps, running.id, progress, fresh ? running : undefined)
  // Sie war schon beendet. Das Fenster hatte noch den alten Stand.
  else deps.schedulePush()
  return true
}

/**
 * „Beenden“ aus einem Fenster. Die Sessions, für die eine Rückfrage oder das Beenden noch läuft, gehören zu diesem
 * Objekt, im Zusammenbau gebaut (technik/170).
 */
export function createStopFromWindow(question: Pick<StopQuestions, 'askStop'>) {
  const requested = new Set<string>()

  /** `true`: Die Session läuft nicht mehr. */
  return async function stopFromWindow(
    deps: StopFromWindowDependencies,
    sessionId: string,
    title: string,
    contents: Page,
    progress: (phase: StopPhase) => void
  ): Promise<boolean> {
    if (requested.has(sessionId)) return false
    requested.add(sessionId)
    const request: StopRequest = { deps, question, sessionId, title, contents, progress }
    try {
      const fresh = deps.platform.id === 'win32'
      return fresh && deps.terminals.hasTerminalWork(sessionId)
        ? await stopWithTerminal(request)
        : await stopListed(request, fresh)
    } catch (error) {
      // Im Fenster, das gefragt hat (U8). Ist es zu, als Dialog.
      showNotice(deps.dialog, contents, { message: messages().dialogs.stop.failed(title), detail: detailOf(error) })
      return false
    } finally {
      requested.delete(sessionId)
    }
  }
}
