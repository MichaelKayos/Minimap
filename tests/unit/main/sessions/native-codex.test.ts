import { it, expect } from 'vitest'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createNativeSessions } from '@src/main/sessions'
import { open, config, bound, setup } from '../adapters/codex/test-server'
it('führt Text und bestätigtes Ende im selben Eintrag des nativen Registers', async () => {
  const { provider, latest } = setup()
  const sessions = createNativeSessions(
    {
      readChecked: () => ({ ok: true, value: undefined }),
      update: (_file, change) => {
        change(undefined)
      }
    },
    provider,
    fakeNativeFolders()
  )
  const opened = await sessions.open(open.cwd)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = sessions.find(open.cwd, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const started = await found.value.start({
    commandId: 'one',
    sessionId,
    prompt: 'Test',
    references: [],
    options: { model: config.model, profile: 'read-only', effort: 'low' }
  })
  expect(started).toMatchObject({ value: { snapshot: { sessionId, phase: 'active' } } })
  latest().send('item/agentMessage/delta', { ...bound, delta: 'Text' })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  expect(found.value.replay(0)).toMatchObject({
    events: [
      { sessionId, kind: 'started' },
      { sessionId, kind: 'text-delta', text: 'Text' },
      { sessionId, kind: 'completed' }
    ]
  })
  expect(found.value.snapshot.lastRun?.result.kind).toBe('completed')
  sessions.dispose()
  provider.dispose()
})
