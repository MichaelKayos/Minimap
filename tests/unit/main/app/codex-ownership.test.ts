import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { it, expect, vi } from 'vitest'
import { open, config, bound, setup } from '../adapters/codex/test-server'
import { createNativeSessions } from '@src/main/sessions'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'

it('behält beim Fensterwechsel den Lauf und nach Neustart den Verlauf bis zur bestätigten Freigabe', async () => {
  const data = nativeAppData()
  const first = setup(true)
  const original = createNativeSessions(jsonNativeHistory(data), first.provider, fakeNativeFolders())
  const opened = await original.open(open.cwd)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = original.find(open.cwd, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const one = vi.fn()
  const two = vi.fn()
  const handle = found.value.subscribe(one)
  await found.value.start({
    commandId: 'eins',
    sessionId,
    prompt: 'Auftrag',
    references: [],
    options: { model: config.model, profile: 'approval', effort: 'low' }
  })
  handle.dispose()
  found.value.subscribe(two)
  first.latest().send('item/agentMessage/delta', { ...bound, delta: 'Text' })
  expect(one).toHaveBeenCalledOnce()
  expect(two).toHaveBeenCalledWith(expect.objectContaining({ kind: 'text-delta', text: 'Text' }))
  expect(first.connect).toHaveBeenCalledOnce()
  original.dispose()
  const second = setup(true)
  second.runtime.claim = async () => false
  const restarted = createNativeSessions(jsonNativeHistory(data), second.provider, fakeNativeFolders())
  const read = restarted.find(open.cwd, sessionId)
  if ('reason' in read) throw Error(read.reason)
  expect(read.value.snapshot.phase).toBe('ended')
  expect(read.value.entry.conversation.history[0]?.prompt).toBe('Auftrag')
  expect(await read.value.resume()).toEqual({ reason: 'busy' })
  expect(second.latest().sent.some((item) => item['method'] === 'thread/resume')).toBe(false)
  first.provider.dispose()
  second.runtime.claim = async () => true
  second.runtime.thread = { status: { type: 'active' } }
  expect(await read.value.resume()).toEqual({ reason: 'unclear' })
  second.runtime.thread = { status: { type: 'idle' }, turns: [{ status: 'interrupted' }] }
  expect(await read.value.resume()).toHaveProperty('value.snapshot.phase', 'free')
  expect(second.latest().sent.some((item) => item['method'] === 'turn/start')).toBe(false)
  restarted.dispose()
  second.provider.dispose()
})
