/** Ein Turn hat eine eigene Kennung, auch wenn der Anbieter einen bestehenden Dialog fortsetzt. */
import type { BeginTurn } from '../ports/harness-turn'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { SessionEndReason, SessionRecord } from '../../shared/sessions/session-record'
import type { RunService } from './session-service'

export function singleRun(
  book: RunService | undefined,
  source: NonNullable<SessionRecord['origin']['singleTurn']>,
  provider: string,
  cwd: AbsolutePath,
  handle?: SessionId,
  environment = cwd,
  agent?: string,
  ref?: string
): ((reason: SessionEndReason) => void) | { reason: 'storage' | 'busy' } {
  if (!book) return () => {}
  return book.commands.run({
    ...(handle && { handle }),
    kind: 'native',
    holder: 'core',
    place: { environment, cwd, ...(source === 'autopilot' && environment !== cwd && { worktree: cwd }) },
    provider,
    origin: {
      automatic: true,
      singleTurn: source,
      ...(ref && (source === 'autopilot' || source === 'inbox') && { starter: source, starterRef: ref }),
      ...(agent && { agent })
    }
  })
}

export function beginTurn(book: RunService | undefined): BeginTurn {
  return (source, provider, cwd, environment, turn) => {
    const run = turn?.ephemeral ? turn : undefined
    return singleRun(
      book,
      source,
      provider,
      cwd,
      run?.session.id,
      environment,
      run?.agentId,
      source === 'autopilot' ? turn?.threadId : turn?.deliveryId
    )
  }
}
