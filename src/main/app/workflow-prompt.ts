import type { SessionId } from '../../shared/brands'
import type { Session } from '../../shared/session'
export { deliverPrompt } from '../terminal'
export function targetSession(sessions: Session[], target: string): SessionId | undefined {
  const matches = sessions.filter(
    (session) => target === 'selected:' + session.id || (session.title && target === 'named:' + session.title)
  )
  const item = matches[0]
  if (!item || matches.length !== 1 || item.archived || item.worktreeRemoved) return undefined
  if (item.location === 'nowhere') return item.status === 'ended' ? item.id : undefined
  if (item.location !== 'app' && item.location !== 'background') return undefined
  return item.status === 'free' ? item.id : undefined
}
