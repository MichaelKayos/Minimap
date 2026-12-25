import type { SessionId } from '../../shared/brands'
import type { SessionServerFiles } from '../ports/session-server-files'
import {
  createSessions,
  sessionActions,
  sessionToolsWaker,
  type SessionToolsRegister,
  type Sessions
} from '../sessions'

type SessionOptions = Parameters<typeof createSessions>[0]
type ActionOptions = Parameters<typeof sessionActions>[1]

/** Was Sessions und ihre Aktionen von den Terminals brauchen. */
type SessionTerminals = ActionOptions['terminals'] &
  Pick<SessionOptions, 'isAttached' | 'onAttachmentsChanged' | 'isStopping'> & {
    clearedTerminal: SessionOptions['sessionCleared']
  }

/** Was Sessions und ihre Aktionen von den Worktrees des Ports `Git` brauchen (architecture/134). */
type SessionWorktrees = ActionOptions['worktrees'] & {
  rootsOf: NonNullable<SessionOptions['worktreeRootsOf']>
  removedOf: NonNullable<SessionOptions['removedWorktreesOf']>
  sessionsChanged: NonNullable<SessionOptions['sessionCwdsChanged']>
}

type Shared = Pick<SessionOptions, 'platform' | 'cli' | 'data'> & Pick<ActionOptions, 'platform' | 'cli' | 'data'>
type OwnSessionOptions = Omit<
  SessionOptions,
  | keyof Shared
  | 'gitFiles'
  | 'isAttached'
  | 'onAttachmentsChanged'
  | 'sessionCleared'
  | 'isStopping'
  | 'worktreeRootsOf'
  | 'removedWorktreesOf'
  | 'sessionCwdsChanged'
>
/** `sessionTools`: die Anbieter von `session-tools`; vor jedem Fortsetzen fragt `wake` sie alle (erweiterungen/36). */
type OwnActionOptions = Omit<ActionOptions, keyof Shared | 'terminals' | 'worktrees' | 'wake'> & {
  sessionTools?: SessionToolsRegister | undefined
  /** Danach ein neues Token in der Datei des Servers `minimap` (agenten-zugriff/27). */
  sessionServerFiles?: Omit<SessionServerFiles, 'start'> | undefined
}

/**
 * Die Sessions und die Bündel für Fortsetzen, Beenden, Umbenennen und Archivieren: Terminals und Worktrees
 * reicht der Zusammenbau einmal, beide Seiten nehmen sich daraus, was sie brauchen.
 */
export function wireSessions(
  shared: Shared & Pick<SessionOptions, 'gitFiles'> & { terminals: SessionTerminals; worktrees: SessionWorktrees },
  own: OwnSessionOptions,
  action: OwnActionOptions
): { sessions: Sessions; actions: ReturnType<typeof sessionActions> } {
  const { terminals, worktrees, gitFiles, ...common } = shared
  const { sessionTools, sessionServerFiles, ...actionParts } = action
  const watched = createSessions({
    ...common,
    ...own,
    gitFiles,
    isAttached: terminals.isAttached,
    onAttachmentsChanged: terminals.onAttachmentsChanged,
    sessionCleared(sessionId, movedTo) {
      terminals.clearedTerminal(sessionId, movedTo)
      sessionServerFiles?.moved(sessionId, movedTo)
    },
    isStopping: terminals.isStopping,
    worktreeRootsOf: worktrees.rootsOf,
    removedWorktreesOf: worktrees.removedOf,
    sessionCwdsChanged: worktrees.sessionsChanged
  })
  // Wer eine Session beendet, vergisst ihren Ort; ohne Fenster meldet kein Ereignis ihr Ende (agenten-zugriff/29). Geht
  // danach wieder ein Fenster auf, zählt, was in der Zwischenzeit endete.
  const sessions: Sessions = {
    ...watched,
    forgetLocation(sessionId) {
      watched.forgetLocation(sessionId)
      void sessionServerFiles?.end(sessionId)
    },
    watchStatus() {
      watched.watchStatus()
      void sessionServerFiles?.endGone()
    }
  }
  const tools = sessionToolsWaker(sessionTools)
  const wake = async (sessionId: SessionId): Promise<void> => {
    await tools(sessionId)
    await sessionServerFiles?.wake(sessionId)
  }
  return { sessions, actions: sessionActions(sessions, { ...common, ...actionParts, wake, terminals, worktrees }) }
}
