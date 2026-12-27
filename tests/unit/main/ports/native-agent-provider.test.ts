import * as v from 'valibot'
import { expect, it } from 'vitest'
import {
  nativeOpen,
  nativeResume,
  nativeStart,
  providerAnswer,
  nativeInterrupt,
  nativeCapabilities
} from '@src/shared/sessions/native-provider'
import { applyNativeEvent, nativeSnapshot, nativeStatus, type NativeEvent } from '@src/shared/sessions/native-session'
import { fakeNativeProvider } from '../../../fakes/native-agent-provider'

const input = v.parse(nativeOpen, {
  sessionId: '0b2bcfa8-161a-4896-ae95-df56a14b722f',
  cwd: '/repo',
  accountId: 'local'
})
const config = { cwd: input.cwd, model: 'm', effort: null, profile: 'read-only' }
const start = v.parse(nativeStart, {
  sessionId: input.sessionId,
  runId: 'run',
  config,
  prompt: 'hello',
  references: []
})

it.each(['reply', 'deny'] as const)('spielt die Rückfrage bis zum Abschluss mit %s durch', async (decision) => {
  const provider = fakeNativeProvider()
  const events: NativeEvent[] = []
  const opened = await provider.open(input, (event) => events.push(event))
  if ('reason' in opened) throw Error(opened.reason)
  expect(await provider.start(start)).toEqual({ value: true })
  const waiting = events.at(-1)
  if (waiting?.kind !== 'requested') throw Error('Rückfrage fehlt')
  const { actionId, requestId, subject } = waiting.request
  const answer = v.parse(providerAnswer, {
    sessionId: input.sessionId,
    runId: start.runId,
    actionId,
    requestId,
    subject,
    decision,
    ...(decision === 'reply' ? { text: 'yes' } : {})
  })
  expect(await provider.answer({ ...answer, subject: 'other' })).toEqual({ reason: 'wrong-request' })
  expect(await provider.answer(answer)).toEqual({ value: true })
  expect(await provider.answer(answer)).toHaveProperty('reason')
  let state = opened.value
  const statuses = events.map((event) => {
    state = v.parse(nativeSnapshot, applyNativeEvent(state, event))
    return nativeStatus(state)
  })
  expect(statuses).toEqual(['running', 'running', 'needs-you', 'running', 'free'])
  expect(state.lastRun?.result.kind).toBe('completed')
})

it('unterbricht, schließt und setzt denselben Thread mit fortlaufender Sequenz fort', async () => {
  const provider = fakeNativeProvider('wait')
  const events: NativeEvent[] = []
  const opened = await provider.open(input, (event) => events.push(event))
  if ('reason' in opened) throw Error(opened.reason)
  await provider.start(start)
  await provider.interrupt(v.parse(nativeInterrupt, { sessionId: input.sessionId, runId: start.runId }))
  await provider.close(input.sessionId)
  expect(events.map((e) => e.kind)).toEqual(['started', 'text-delta', 'interrupted', 'closed'])
  const resumed = await provider.resume(
    v.parse(nativeResume, { ...input, threadId: opened.value.threadId, sequence: 4, lastRun: null }),
    (event) => events.push(event)
  )
  expect(resumed).toMatchObject({ value: { sequence: 4, threadId: opened.value.threadId } })
  await provider.close(input.sessionId)
  expect(events.at(-1)?.sequence).toBe(5)
  const capabilities = await provider.capabilities()
  if ('reason' in capabilities) throw Error(capabilities.reason)
  expect(v.parse(nativeCapabilities, capabilities.value).features.skills).toBe('unconfirmed')
})
