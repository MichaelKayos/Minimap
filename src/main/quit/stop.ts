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
import type { AttachId, ClaudeCli } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import type { StopSessionResult } from '../../shared/session'
import type { Terminals } from '../terminal'
import type { SessionId } from '../../shared/brands'
import type { EndFree } from '../../shared/git/worktree-holds'

export interface StopDependencies {
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'stop'>
  /** Fragt dafür neu ab. `undefined`: Die Session läuft nicht. */
  listedNow(sessionId: SessionId): Promise<ListedNow | undefined>
  /** Beginnt die Abfrage erst jetzt, auch wenn gerade eine ältere läuft. */
  listedAfresh(sessionId: SessionId): Promise<ListedNow | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: SessionId): Promise<SessionId | undefined>
  /** Meldet jedem Fenster den neuen Stand und wartet, bis er abgeschickt ist. */
  pushNow(): Promise<void>
  /** Der Ort gilt erst wieder nach einer neuen Abfrage. */
  forgetLocation(sessionId: SessionId): void
  schedulePush(): void
  /**
   * Der Zugang zu den Sessions (`terminal/terminals.ts`): Solange ein Beenden
   * läuft, hängt die App die Session nicht an; vorher trennt sie ihr `attach`.
   */
  terminals: Pick<Terminals, 'stopSession' | 'stopsSucceeded' | 'closeTerminal' | 'hasTerminalWork'> &
    Partial<Pick<Terminals, 'isDirectTerminal'>>
}

/**
 * Die laufende Session, mit der ID, unter der sie jetzt läuft. Nach `/bg` ist
 * das eine neue; die Liste eines Fensters kann dafür noch zu alt sein.
 * `undefined`: Sie läuft nicht.
 */
export async function runningOf(
  { listedNow, listedAfresh, continuationOf }: StopDependencies,
  sessionId: SessionId,
  fresh = false
): Promise<(ListedNow & { id: SessionId }) | undefined> {
  const list = fresh ? listedAfresh : listedNow
  const seen = new Set<SessionId>()
  let current: SessionId | undefined = sessionId
  while (current && !seen.has(current)) {
    seen.add(current)
    const listed = await list(current)
    if (listed) return { ...listed, id: current }
    current = await continuationOf(current)
  }
  return undefined
}

/**
 * Beendet die Session, die unter genau dieser ID läuft. `stopped: false`: Die
 * geprüfte ID läuft nicht mehr. Scheitert das Beenden, steht der Grund im
 * Ergebnis: `busy` (das `attach` endete nicht), `elsewhere` (nicht im
 * Hintergrund), `cli-failed` (`claude stop`).
 */
export function stopRunning(
  deps: StopDependencies,
  sessionId: SessionId,
  progress: (phase: StopPhase) => void = () => {},
  justChecked?: ListedNow
): Promise<StopSessionResult> {
  // Läuft schon ein Beenden der Session, gilt dessen Ergebnis.
  return deps.terminals.stopSession(sessionId, () =>
    halt(deps, sessionId, progress, justChecked).finally(() => {
      deps.forgetLocation(sessionId)
      deps.schedulePush()
    })
  )
}

async function halt(
  deps: StopDependencies,
  sessionId: SessionId,
  progress: (phase: StopPhase) => void,
  justChecked: ListedNow | undefined
): Promise<StopSessionResult> {
  if (deps.terminals.isDirectTerminal?.(sessionId)) {
    progress('disconnecting')
    const failure = await timeOperation('sessions:stop.detach', async () => {
      await deps.pushNow()
      return deps.terminals.closeTerminal(sessionId)
    })
    return failure ? { ok: false, failure } : { ok: true, stopped: true }
  }
  let listed = justChecked
  // Ohne Attach kann `stop` direkt auf die frische Abfrage folgen. Nach einem
  // Trennen wird der Ort erneut abgefragt, damit kein alter Stand gilt.
  if (listed?.location !== 'background' || !listed.attachId || deps.terminals.hasTerminalWork(sessionId)) {
    progress('disconnecting')
    const failure = await timeOperation('sessions:stop.detach', async () => {
      await deps.pushNow()
      return deps.terminals.closeTerminal(sessionId)
    })
    if (failure) return { ok: false, failure }
    progress('verifying')
    listed = await timeOperation('sessions:stop.verify', () => deps.listedAfresh(sessionId))
  }
  if (!listed) return { ok: true, stopped: false }
  const { location, attachId } = listed
  // Nur im Hintergrund. Eine Session in einem Terminal beendet die App nie.
  if (location !== 'background' || !attachId) {
    return { ok: false, failure: { kind: 'elsewhere', message: messages().failures.common.notInBackground } }
  }
  progress('stopping')
  return cliStop(deps, attachId)
}

/**
 * `claude stop` für die kurze ID; scheitert er, `cli-failed` mit seiner Ausgabe. Lässt sich der Aufruf nicht
 * zusammensetzen, kommt der Grund des Startdiensts mit seinem Wort (cli-aufrufe/08).
 */
async function cliStop(deps: StopDependencies, attachId: AttachId): Promise<StopSessionResult> {
  let ran
  try {
    ran = await timeOperation('sessions:stop.cli', () => deps.cli.stop(attachId))
  } catch (error) {
    if (error instanceof Failed) return { ok: false, failure: error.failure }
    throw error
  }
  const { stdout, stderr, exitCode } = ran
  if (exitCode === 0) return { ok: true, stopped: true }
  // Farben und andere Steuerfolgen gehören nicht in die Meldung (B11).
  const output = stripVTControlCharacters(`${stderr}${stdout}`).trim()
  const message = `${messages().failures.common.commandFailed('claude stop', exitCode)}\n${output}`
  return { ok: false, failure: { kind: 'cli-failed', message } }
}

/**
 * Beendet eine freie Session vor dem Aufräumen ihres Worktrees
 * (worktree-management/18, Q38), ohne eigene Rückfrage: Die Rückfrage am
 * Worktree nannte sie schon. Frisch nachgesehen, auch unter der ID nach `/bg`;
 * arbeitet sie inzwischen oder braucht sie den Nutzer, beendet Minimap sie
 * nicht (`working`). Scheitert das Beenden, `failed`, nie „arbeitet“ (Q38).
 */
export async function stopIfFree(deps: StopDependencies, sessionId: SessionId): Promise<EndFree> {
  const running = await runningOf(deps, sessionId, true)
  if (!running) return 'ended'
  if (running.status !== 'free') return 'working'
  const stopped = await stopRunning(deps, running.id, undefined, running)
  if (stopped.ok) return 'ended'
  // Nicht im Hintergrund: Sie läuft in einem Terminal, das beendet Minimap nie.
  return stopped.failure.kind === 'elsewhere' ? 'working' : 'failed'
}
