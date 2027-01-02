/** Eingänge des Session-Dienstes im Hauptprozess. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ClaudeData } from '../ports/claude-data'
import type { ClaudeCli } from '../ports/claude-cli'
import type { Disposable } from '../ports/disposable'
import type { HostPlatform } from '../ports/host-platform'
import type { OriginStores } from '../ports/session-origins'
import type { GitFiles } from '../ports/git-files'
import type { WindowRegistry } from '../ports/window-registry'
import type { EventSink } from '../ports/event-sink'
import type { Logger } from '../ports/logger'
import type { SessionRegister } from './session-register'
/** Was die Sessions-Daten von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface SessionSources {
  sessionRegister?: SessionRegister | undefined
  headlessRoot?: AbsolutePath | undefined
  enabled?(): boolean
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'listAgents' | 'accountOf'>
  data: ClaudeData
  /** Für das Projekt eines Worktrees, den kein Fenster beobachtet (remote-control/08). */
  gitFiles: Pick<GitFiles, 'kind' | 'readText'>
  origins: OriginStores
  registry: Pick<WindowRegistry, 'startPage' | 'environmentPages' | 'showAttention' | 'focusedPage'>
  /** Ein Fenster der App bekommt den Fokus. Die Abfrage des Status läuft dann sofort (sessions/47). */
  onFocus(listener: () => void): Disposable
  /** Hat die App ein Terminal der Session offen? (`terminals.ts`) */
  isAttached(sessionId: SessionId): boolean
  /**
   * Ein Terminal geht auf oder zu (`onAttachmentsChanged` in `terminals.ts`); hat
   * sich sein `attach` von selbst beendet, kommt die ID mit. Der Abbau meldet ab.
   */
  onAttachmentsChanged(listener: (exitedId?: SessionId) => void): Disposable
  /** Die Session läuft nach `/clear` unter der neuen ID `movedTo` (`clearedTerminal` in `terminals.ts`, terminal/32). */
  sessionCleared(sessionId: SessionId, movedTo: SessionId): void
  /** Hält die App die Session gerade an? (`stop.ts`) */
  isStopping(sessionId: SessionId): boolean
  /** Die Umgebungen der Startseite (`open-environment.ts`). */
  recentEnvironments(): readonly { path: AbsolutePath }[]
  /** Jede offene Umgebung, auch ohne Fenster (agenten-zugriff/47); ohne Angabe nur die der Fenster. */
  openEnvironments?(): readonly AbsolutePath[]
  /** Ebenso, ohne die, die nur ein Client-Token öffnete: Ein Gerät sieht sie nicht als offen. Ohne Angabe alle. */
  chosenEnvironments?(): readonly AbsolutePath[]
  /**
   * Sessions, die Erweiterungen selbst führen (`ownSessions`, Inbox: ihre Turns), auch aus früheren Läufen. Die Liste
   * zeigt sie nicht (erweiterungen/08).
   */
  pluginSessions?(): Promise<ReadonlySet<SessionId>>
  /** Dieselbe Claude-ID darf nicht gleichzeitig im Terminal fortgesetzt werden. */
  nativeClaudeIds?(): SessionId[]
  /**
   * Die Ordner der Worktrees einer Umgebung, sofort aus dem letzten Stand
   * (`createWorktrees` in `src/main/git/`); leer ohne Git und solange kein
   * Fenster der Umgebung sie beobachtet. Ändern sie sich, ruft der Zusammenbau `schedulePush`.
   */
  worktreeRootsOf(environmentPath: string): readonly string[]
  /**
   * Die entfernten Worktrees einer Umgebung (worktree-management/11): Ihre
   * Sessions gehören weiter dazu, nur lesbar, als „Worktree entfernt“.
   */
  removedWorktreesOf?(environmentPath: string): readonly string[]
  /** In diesen Ordnern kam oder ging eine Session der Umgebung, oder eine in einem Worktree hat einen anderen Status. */
  sessionCwdsChanged?(environmentPath: string, folders: readonly string[]): void
  /**
   * Der Sink der Ereignisse: Status und Ende der Sessions (erweiterungen/14, Quelle `session-events.ts`). Die nativen
   * Sessions melden über `watchNative` (session-ereignisse/02).
   */
  events?: Pick<EventSink, 'publish'> | undefined
  log: Pick<Logger, 'error' | 'info'>
}
