/** Ob die Session eines geprüften Workflowschritts noch arbeitet (workflows/73). */
import { expect, it } from 'vitest'
import { sessionActivity } from '@src/main/app/workflow-session-activity'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

const root = absolutePath('/projects/demo')
type Changes = Parameters<typeof session>[0]

function activityOf(changes: Changes, { known = true, id = 'a' } = {}) {
  const none = { dispose: () => undefined }
  const activity = sessionActivity(
    {
      statusKnown: () => known,
      environmentSessions: async () => [session({ id: 'a', ...changes })],
      onListed: () => none
    },
    { list: () => ({ revision: 0, sessions: [] }), onChanged: () => none }
  )
  return activity(root, sid(id))
}

it.each([
  [{ status: 'running' }, 'working'],
  [{ status: 'needs-you' }, 'asking'],
  [{ status: 'free' }, 'resting'],
  [{ status: 'ended' }, 'resting'],
  [{ kind: 'native', status: undefined }, 'resting'],
  [{ status: undefined }, undefined]
] as [Changes, string | undefined][])('%j ist %s', async (changes, expected) => {
  expect(await activityOf(changes)).toBe(expected)
})

it('unterscheidet eine Liste, die nicht lesbar ist, von einer ohne die Session', async () => {
  expect(await activityOf({ status: 'free' }, { known: false })).toBeUndefined()
  expect(await activityOf({ status: 'free' }, { known: false, id: 'andere' })).toBeUndefined()
  expect(await activityOf({ status: 'free' }, { id: 'andere' })).toBe('unlisted')
})
