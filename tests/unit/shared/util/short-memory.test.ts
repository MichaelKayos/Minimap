import { expect, it, vi } from 'vitest'
import { shortMemory } from '@src/shared/util/short-memory'
import { fakeClock } from '@tests/fakes/clock'

it('fragt gleichzeitige Leser und neue innerhalb der Frist einmal, danach neu', async () => {
  const clock = fakeClock()
  const memory = shortMemory<number>(() => 100, clock.now)
  const load = vi.fn(async () => load.mock.calls.length)
  expect(await Promise.all([memory('a', load), memory('a', load)])).toEqual([1, 1])
  clock.advance(99)
  expect(await memory('a', load)).toBe(1)
  expect(await memory('b', load)).toBe(2)
  clock.advance(1)
  expect(await memory('a', load)).toBe(3)
})

it('lässt die Antwort über ihre Frist entscheiden und merkt sich keinen Fehlschlag', async () => {
  const memory = shortMemory<string>((value) => (value === 'gut' ? 100 : 0), fakeClock().now)
  const load = vi.fn(async () => 'schlecht')
  await memory('a', load)
  load.mockRejectedValueOnce(new Error('kaputt'))
  await expect(memory('a', load)).rejects.toThrow('kaputt')
  load.mockResolvedValueOnce('gut')
  expect(await memory('a', load)).toBe('gut')
  expect(await memory('a', load)).toBe('gut')
  expect(load).toHaveBeenCalledTimes(3)
})
