import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { FOLDER_ANSWER_MS, folderProbe } from '@src/shared/accounts/folder-answer'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('meldet einen schweigenden Ordner nach der Grenze, danach sofort und ohne neuen Zugriff, bis er antwortet', async () => {
  let answer = () => {}
  const look = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)))
  const probe = folderProbe(look)
  const first = probe.ask()
  await vi.advanceTimersByTimeAsync(FOLDER_ANSWER_MS)
  expect(await first).toBeUndefined()
  expect(probe.isSilent()).toBe(true)
  expect(await probe.ask()).toBeUndefined()
  expect(look).toHaveBeenCalledOnce()
  const waiting = probe.answered()
  answer()
  expect(await waiting).toEqual({ found: true })
  expect(probe.isSilent()).toBe(false)
  look.mockResolvedValue(undefined)
  expect(await probe.ask()).toEqual({ found: true })
  expect(look).toHaveBeenCalledTimes(2)
})

it('gibt den Fehler eines nicht lesbaren Ordners weiter', async () => {
  const error = new Error('weg')
  expect(await folderProbe(async () => Promise.reject(error)).ask()).toEqual({ error })
})
