/** Der Start am übergebenen Pull Request (remote-control/24): sein Worktree, sein Branch, keine wartende Rückfrage. */
import { expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import {
  environment,
  launchOf,
  put,
  read,
  started,
  startDependencies,
  TICKET,
  ticketText,
  useStartWorld,
  worktree
} from './start-ticket-world'

useStartWorld()

it('nimmt das Ticket aus dem Worktree des Pull Requests und nennt dessen Branch als Ziel', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, create } = startDependencies(cli, { existing: worktree })
  await put(worktree, TICKET, ticketText())
  const place = { worktree, branch: 'minimap/csv', number: 12 }
  expect(await startTicketUnattended(deps, environment, TICKET, { place })).toEqual({
    sessionId: expect.any(String),
    worktree
  })
  expect(create).not.toHaveBeenCalled()
  const { prompt } = launchOf(cli)
  expect(prompt).toContain('Pull Request #12')
  expect(prompt).toContain('git push origin HEAD:refs/heads/minimap/csv')
  expect(prompt).toContain('Bei einer offenen Frage warte nicht')
  expect(await read(worktree)).toContain('sessions:')
})
