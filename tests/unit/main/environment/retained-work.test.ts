/** Arbeit hält nur die betroffene Öffnung, solange sie nachweislich oder möglicherweise läuft (ADR 0073). */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { deferred } from '@tests/support/deferred'
import { createRetainedWork } from '@src/main/environment/retained-work'

const root = absolutePath('/projekt')
beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('fragt sofort, hält bei unklarem oder positivem Ergebnis und beendet genau einmal', async () => {
  const works = vi
    .fn(async () => false)
    .mockRejectedValueOnce(new Error('unklar'))
    .mockResolvedValueOnce(true)
  const done = vi.fn()
  createRetainedWork(works)(root, new AbortController().signal, done)
  expect(works).toHaveBeenCalledWith(root)
  await vi.advanceTimersByTimeAsync(2000)
  expect(works).toHaveBeenCalledTimes(2)
  expect(done).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(10000)
  expect(works).toHaveBeenCalledTimes(3)
  expect(done).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('Abbruch vor dem ersten Aufruf oder beim Warten hinterlässt keinen Zeitgeber', async () => {
  const works = vi.fn(async () => true)
  const done = vi.fn()
  const check = createRetainedWork(works)
  check(root, AbortSignal.abort(), done)
  const owner = new AbortController()
  check(root, owner.signal, done)
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.getTimerCount()).toBe(1)
  owner.abort()
  expect(vi.getTimerCount()).toBe(0)
  expect(works).toHaveBeenCalledOnce()
  expect(done).not.toHaveBeenCalled()
})

it('zehn Wechsel mit ausstehender Antwort starten keine parallele Abfrage derselben Öffnung und beenden nur die letzte', async () => {
  const pending = deferred<boolean>()
  const works = vi.fn(() => pending.promise)
  const check = createRetainedWork(works)
  const old = vi.fn()
  const done = vi.fn()
  for (let i = 0; i < 10; i++) {
    const owner = new AbortController()
    check(root, owner.signal, old)
    await vi.advanceTimersByTimeAsync(6000)
    owner.abort()
  }
  check(root, new AbortController().signal, done)
  expect(works).toHaveBeenCalledTimes(11)
  pending.resolve(false)
  await vi.advanceTimersByTimeAsync(0)
  expect(old).not.toHaveBeenCalled()
  expect(done).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})
