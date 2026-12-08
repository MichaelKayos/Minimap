import { expect, it } from 'vitest'
import { rateLimit, rateLimitPer } from '../../../src/main/rate-limit'

it('lässt je Zeitfenster nur die Grenze durch und nennt danach einmal, wie viele verworfen wurden', () => {
  const limit = rateLimit(2, 1000)
  expect([0, 10, 20, 30].map((now) => limit.take(now).allowed)).toEqual([true, true, false, false])
  expect(limit.take(1000)).toEqual({ allowed: true, droppedBefore: 2 })
  expect(limit.take(1001)).toEqual({ allowed: true, droppedBefore: 0 })
})

it('zählt je Schlüssel für sich', () => {
  const of = rateLimitPer<object>(1, 1000)
  const first = {}
  const second = {}
  expect(of(first).take(0).allowed).toBe(true)
  expect(of(first).take(1).allowed).toBe(false)
  expect(of(second).take(1).allowed).toBe(true)
})
