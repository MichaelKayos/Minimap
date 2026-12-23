import type { SessionId } from '../../shared/brands'
import type { InteractionSessions } from '../ports/interaction-launch'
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
  /** Danach ein neues Token für `minimap-interactions` (Q96); ohne Erweiterung leert der Behälter die Datei (R5). */
  contributions?: { interactionSessions: Pick<InteractionSessions, 'wake'> } | undefined
}

/**
 * Die Sessions und die Bündel für Fortsetzen, Beenden, Umbenennen und Archivieren: Terminals und Worktrees
 * reicht der Zusammenbau einmal, beide Seiten nehmen sich daraus, was sie brauchen.
 */
export function wireSessions(
  shared: Shared & { terminals: SessionTerminals; worktrees: SessionWorktrees },
  own: OwnSessionOptions,
  action: OwnActionOptions
): { sessions: Sessions; actions: ReturnType<typeof sessionActions> } {
  const { terminals, worktrees, ...common } = shared
  const sessions = createSessions({
    ...common,
    ...own,
    isAttached: terminals.isAttached,
    onAttachmentsChanged: terminals.onAttachmentsChanged,
    sessionCleared: terminals.clearedTerminal,
    isStopping: terminals.isStopping,
    worktreeRootsOf: worktrees.rootsOf,
    removedWorktreesOf: worktrees.removedOf,
    sessionCwdsChanged: worktrees.sessionsChanged
  })
  const { sessionTools, contributions, ...actionParts } = action
  const tools = sessionToolsWaker(sessionTools)
  const wake = async (sessionId: SessionId): Promise<void> => {
    await tools(sessionId)
    await contributions?.interactionSessions.wake(sessionId)
  }
  return { sessions, actions: sessionActions(sessions, { ...common, ...actionParts, wake, terminals, worktrees }) }
}
