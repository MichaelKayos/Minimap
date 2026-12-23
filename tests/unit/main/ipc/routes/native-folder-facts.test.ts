import { it, expect, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { setup, setupWithFacts } from './native-harness'

function reader() {
  return {
    facts: vi.fn().mockResolvedValue({
      value: { repository: { name: 'a/b', url: 'https://github.com/a/b' }, memory: true }
    }),
    openMemory: vi.fn().mockResolvedValue({ value: true })
  }
}

it('liest Repository und Gedächtnis des Ordners einer Session, auch für ein beobachtendes Fenster', async () => {
  const reads = reader()
  const { call, a, b, other } = setupWithFacts(reads)
  const result = await call(native.open, { providerId: 'claude', folder: 'root' }, a)
  if ('reason' in result) throw Error(result.reason)
  const id = result.value.snapshot.sessionId
  await call(native.snapshot, id, a)
  expect(await call(native.folderFacts, id, other)).toEqual({ reason: 'missing' })
  expect(await call(native.folderFacts, id, b)).toEqual({
    value: { repository: { name: 'a/b', url: 'https://github.com/a/b' }, memory: true }
  })
  expect(reads.facts).toHaveBeenCalledWith('claude', '/root')
  expect(await call(native.openMemory, id, a)).toEqual({ value: true })
  reads.openMemory.mockResolvedValueOnce({ reason: 'missing' })
  expect(await call(native.openMemory, id, a)).toEqual({ reason: 'missing' })
})

it('ohne Leser: nicht unterstützt', async () => {
  const { call, a } = setup('complete')
  const result = await call(native.open, { providerId: 'claude', folder: 'root' }, a)
  if ('reason' in result) throw Error(result.reason)
  expect(await call(native.folderFacts, result.value.snapshot.sessionId, a)).toEqual({ reason: 'unsupported' })
  expect(await call(native.openMemory, result.value.snapshot.sessionId, a)).toEqual({ reason: 'unsupported' })
})
