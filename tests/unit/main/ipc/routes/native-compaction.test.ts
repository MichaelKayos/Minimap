import { expect, it, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { setup } from './native-harness'

// Native Verdichtung über die Route (Ticket 71): Eine beobachtende Ansicht liest das Protokoll,
// verdichtet aber nicht; den Auftrag sendet nur die bedienende Ansicht, einmal.

it('sperrt den Auftrag für die beobachtende Ansicht und lässt sie das Protokoll lesen', async () => {
  const { a, b, call, open, provider } = setup('complete')
  const compact = vi.fn(async () => ({ value: true as const }))
  Object.assign(provider, { compact })
  const capabilities = await provider.capabilities()
  if ('reason' in capabilities) throw Error(capabilities.reason)
  vi.spyOn(provider, 'capabilities').mockResolvedValue({
    value: {
      ...capabilities.value,
      features: {
        ...capabilities.value.features,
        'compaction-request': 'confirmed',
        'compaction-completion': 'confirmed'
      }
    }
  })
  const { sessionId } = await open()
  await call(native.snapshot, sessionId, a)
  expect(await call(native.snapshot, sessionId, b)).toMatchObject({ value: { observing: true } })
  expect(await call(native.compact, sessionId, b)).toEqual({ reason: 'busy' })
  expect(compact).not.toHaveBeenCalled()
  expect(await call(native.compactions, sessionId, b)).toEqual({ value: [] })
  const reply = await call(native.compact, sessionId, a)
  expect(reply).toMatchObject({ value: [{ trigger: 'requested', state: 'requested' }] })
  expect(compact).toHaveBeenCalledTimes(1)
  expect(await call(native.compactions, sessionId, b)).toMatchObject({ value: [{ state: 'requested' }] })
})

it('antwortet ohne Fähigkeit des Anbieters mit `unsupported`', async () => {
  const { a, call, open } = setup('complete')
  const { sessionId } = await open()
  await call(native.snapshot, sessionId, a)
  expect(await call(native.compact, sessionId, a)).toEqual({ reason: 'unsupported' })
})

it('entscheidet über einen unklaren Ausgang nur in der bedienenden Ansicht (S-53)', async () => {
  const { a, b, call, open, provider } = setup('complete')
  const compact = vi.fn(async () => ({ reason: 'unclear' as const }))
  Object.assign(provider, { compact })
  const capabilities = await provider.capabilities()
  if ('reason' in capabilities) throw Error(capabilities.reason)
  vi.spyOn(provider, 'capabilities').mockResolvedValue({
    value: {
      ...capabilities.value,
      features: {
        ...capabilities.value.features,
        'compaction-request': 'confirmed',
        'compaction-completion': 'confirmed'
      }
    }
  })
  const { sessionId } = await open()
  await call(native.snapshot, sessionId, a)
  await call(native.snapshot, sessionId, b)
  expect(await call(native.compact, sessionId, a)).toEqual({ reason: 'unclear' })
  expect(await call(native.compactionDone, sessionId, b)).toEqual({ reason: 'busy' })
  expect(await call(native.compactAgain, sessionId, b)).toEqual({ reason: 'busy' })
  expect(compact).toHaveBeenCalledTimes(1)
  expect(await call(native.compactAgain, sessionId, a)).toEqual({ reason: 'unclear' })
  expect(compact).toHaveBeenCalledTimes(2)
  expect(await call(native.compactionDone, sessionId, a)).toMatchObject({
    value: [{ cleared: true }, { state: 'uncertain', cleared: true }]
  })
  expect(compact).toHaveBeenCalledTimes(2)
})
