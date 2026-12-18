import { it, expect, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { setup } from './native-harness'

it('bindet den Werkzeugbestand an Projekt, Anbieter und schreibendes Fenster', async () => {
  const read = vi.fn().mockResolvedValue({ provider: 'claude', records: [], partial: false })
  const { call, a, b, other, open } = setup('complete', undefined, undefined, read)
  const unknown = await open()
  expect(await call(native.inventory, unknown.sessionId, a)).toEqual({ reason: 'unsupported' })
  const result = await call(native.open, { providerId: 'claude', folder: 'root' }, a)
  if ('reason' in result) throw Error(result.reason)
  const id = result.value.snapshot.sessionId
  await call(native.snapshot, id, a)
  expect(await call(native.inventory, id, other)).toEqual({ reason: 'missing' })
  expect(await call(native.inventory, id, b)).toEqual({ reason: 'busy' })
  expect(read).not.toHaveBeenCalled()
  expect(await call(native.inventory, id, a)).toMatchObject({ value: { provider: 'claude' } })
  expect(read).toHaveBeenCalledWith('claude', '/root')
  read.mockRejectedValueOnce(Error('secret'))
  expect(await call(native.inventory, id, a)).toEqual({ reason: 'unavailable' })
})
it('verwirft Ergebnisse nach einer Änderung der Richtlinie', async () => {
  let allowed = true
  const read = vi.fn(async () => {
    allowed = false
    return { provider: 'claude' as const, records: [], partial: false }
  })
  const { call, a } = setup('complete', undefined, () => allowed, read)
  const result = await call(native.open, { providerId: 'claude', folder: 'root' }, a)
  if ('reason' in result) throw Error(result.reason)
  const id = result.value.snapshot.sessionId
  expect(await call(native.inventory, id, a)).toEqual({ reason: 'permission-required' })
  expect(await call(native.inventory, id, a)).toEqual({ reason: 'permission-required' })
  expect(read).toHaveBeenCalledTimes(1)
})
