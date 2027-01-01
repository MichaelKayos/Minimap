/** Wie ein Auftrag ausging, lässt sich mit seiner Kennung nachfragen; er geschieht nur einmal (remote-control/54). */
import { afterEach, expect, it, vi } from 'vitest'
import { outcomes } from '@src/main/adapters/remote-control/outcomes'
import type { RemoteChat } from '@src/main/ports/remote-control'
import { deferred } from '@tests/support/deferred'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})
const request = crypto.randomUUID()
const order = { id: crypto.randomUUID(), sequence: 1, prompt: 'Weiter', request }

it('gibt eine Nachricht nur einmal weiter, auch wenn sie nach einem Abriss noch einmal ankommt', async () => {
  const send = vi.fn<RemoteChat['send']>(async () => ({ reason: 'busy' }))
  const { call } = await pairedDevice(fakeRemoteChat({ send }), cleanups, {})
  expect((await call('/outcome', { request })).status).toBe(404)
  const refused = { status: 409, data: '{"reason":"busy"}' }
  expect(await call('/prompt', order)).toEqual(refused)
  expect(await call('/prompt', order)).toEqual(refused)
  expect(await call('/outcome', { request })).toEqual(refused)
  expect((await call('/outcome', { request: 'x' })).status).toBe(400)
  expect(send).toHaveBeenCalledOnce()
})

it('meldet den Eingang, bevor der Agent startet; der Auftrag läuft ohne das Handy weiter und gilt einmal (358)', async () => {
  const { promise: started, resolve: start } = deferred<Awaited<ReturnType<RemoteChat['send']>>>()
  const send = vi.fn<RemoteChat['send']>(() => started)
  // Die Geduld sonst ist lang: Den Eingang meldet der Rechner viel früher.
  const { call } = await pairedDevice(fakeRemoteChat({ send }), cleanups, {})
  const began = performance.now()
  expect(await call('/prompt', order)).toMatchObject({ status: 202 })
  expect(performance.now() - began).toBeLessThan(2_000)
  const ended = call('/outcome', { request })
  start({ value: true })
  expect((await ended).status).toBe(204)
  // Auch eine Seite der vorigen Fassung, die den ganzen Auftrag noch einmal schickt, startet nichts Zweites.
  expect((await call('/prompt', order)).status).toBe(204)
  expect(send).toHaveBeenCalledOnce()
})

it('nennt einen Auftrag nur dem Gerät, das ihn schickte, und vergisst ihn nach zehn Minuten', async () => {
  let now = 0
  const kept = outcomes(() => now)
  expect(await kept.keep('a', request, Promise.reject(new Error('mittendrin')))).toEqual({ status: 500 })
  expect(await kept.find('a', request)).toEqual({ status: 500 })
  expect(kept.find('b', request)).toBeUndefined()
  now = 10 * 60_000
  expect(kept.find('a', request)).toBeUndefined()
})
