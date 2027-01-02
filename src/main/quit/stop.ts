/**
 * Baustein „Beenden“: lässt eine Session im Hintergrund mit `claude stop`
 * aufhören. Die Unterhaltung bleibt. `claude attach` weckt eine gestoppte
 * Session wieder auf. Darum trennt die App erst ihr eigenes `attach` und hängt
 * sich währenddessen nicht neu an.
 */
import type { ClaudeCli } from '../ports/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import type { Terminals } from '../terminal'
import type { SessionId } from '../../shared/brands'
import type { EndFree } from '../../shared/git/worktree-holds'

export interface StopDependencies {
  /** Der Zusammenbau reicht nur den Stoppbefehl des Session-Dienstes. */
  stopTerminal(
    deps: StopDependencies,
    id: SessionId,
    progress?: (phase: import('../../shared/session-progress').StopPhase) => void,
    listed?: ListedNow,
    valid?: () => boolean
  ): Promise<import('../../shared/session').StopSessionResult>
  stopping?: ((id: SessionId) => (() => boolean) | undefined) | undefined
  mayStop?: (id: SessionId) => boolean
  confirmForce?: () => Promise<boolean>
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
  const stopped = await deps.stopTerminal(deps, running.id, undefined, running)
  if (stopped.ok) return 'ended'
  // Nicht im Hintergrund: Sie läuft in einem Terminal, das beendet Minimap nie.
  return stopped.failure.kind === 'elsewhere' ? 'working' : 'failed'
}
