import { it, expect } from 'vitest'
import { autopilotQueue, type QueueInput } from '@src/shared/autopilot/queue'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { feature } from '../../builders'
import { ENV, ticket, world, worktreeOf as ticketWorktree } from './watcher-world'

it('hält den fremden Anspruch genau sieben Tage und beachtet den lokalen Worktree', async () => {
  const workflow = await world().deps.workflowConfigOf(ENV)
  const queue = (input: Pick<QueueInput, 'tickets' | 'claims' | 'now'> & Partial<Pick<QueueInput, 'worktrees'>>) =>
    autopilotQueue({
      workflow,
      features: [feature({ id: 'f', autopilot: true })],
      sessions: [],
      worktrees: [],
      autopilot: DEFAULT_AUTOPILOT,
      ...input
    })
  const claims = [{ branch: 'minimap/f/01-test', time: 100, feature: 'f', number: '01' }]
  const input = { tickets: [ticket('01')], claims, now: 100 + 7 * 86400000 }
  expect(queue(input)).toMatchObject({ remote: [{ branch: claims[0]?.branch }], pickable: [], stuck: [] })
  expect(queue({ ...input, now: input.now + 1 })).toMatchObject({ expired: [ticket('01').path], pickable: [] })
  expect(queue({ ...input, worktrees: [ticketWorktree('01')] }).pickable).toHaveLength(0)
  expect(
    queue({ ...input, worktrees: [{ ...ticketWorktree('01'), branch: 'minimap/f/01-test' }] }).pickable
  ).toHaveLength(1)
})
