/** Bilder vom Handy (remote-control/51): Sie erreichen den Anbieter wie eine angehängte Datei, oder es beginnt nichts. */
import { expect, it, vi } from 'vitest'
import type { RemoteStart } from '@src/shared/remote'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { imageModels } from '@src/main/remote-control/image-models'
import * as v from 'valibot'
import { sessionIdSchema } from '@src/shared/brands'
import { shared, startable } from './computer'

const png = 'data:image/png;base64,iVBORw0KGgo='

async function share({ reads = true, mode = 'complete' as 'complete' | 'wait' } = {}) {
  const provider = fakeNativeProvider(mode)
  const capabilities = vi.fn(async () => ({
    value: {
      ...startable,
      models: startable.models.map((model) => ({ ...model, images: reads })),
      features: { ...startable.features, attachments: 'confirmed' as const }
    }
  }))
  provider.capabilities = capabilities
  const start = vi.spyOn(provider, 'start')
  const parts = await shared({ provider })
  const { starts } = parts.chat
  const order: RemoteStart = {
    request: crypto.randomUUID(),
    project: starts.projects()[0]!.id,
    provider: 'fake',
    model: 'm',
    effort: null,
    profile: 'read-only',
    folder: 'main',
    prompt: 'Was ist das?'
  }
  const begin = (images?: string[]) => starts.start({ ...order, ...(images && { images }) }, () => true)
  return { ...parts, provider, start, capabilities, begin, order }
}

it('beginnt eine Session mit Bild und reicht im selben Chat weitere nach', async () => {
  const { chat, begin, start, capabilities } = await share()
  const started = await begin([png])
  if ('reason' in started) throw Error(started.reason)
  const { id } = started.row
  expect(start.mock.lastCall![0]).toMatchObject({
    references: [{ kind: 'attachment', name: 'bild-1.png' }],
    contents: [{ index: 0, text: png }]
  })
  const view = await chat.read(id)
  expect(view).toMatchObject({ images: true, history: { entries: [{ text: 'Was ist das?', images: 1 }, {}] } })
  const asked = capabilities.mock.calls.length
  await chat.read(id)
  expect(capabilities).toHaveBeenCalledTimes(asked)
  const sent = await chat.send(id, 'Und das?', view!.sequence, undefined, undefined, { images: [png, png] })
  expect(sent).toEqual({ value: true })
  expect(start.mock.lastCall![0].contents).toHaveLength(2)
})

it('beginnt nichts, wenn das Modell keine Bilder liest, und sagt es dem Chat vorher', async () => {
  const { chat, begin, start } = await share({ reads: false })
  expect(await begin([png])).toEqual({ reason: 'changed' })
  expect(start).not.toHaveBeenCalled()
  const started = await begin()
  // Derselbe Aufruf bleibt abgelehnt: Er begann nichts.
  expect(started).toEqual({ reason: 'changed' })
  expect(await chat.list()).toEqual([])
})

it('lehnt Bilder ab, die der Chat nicht nimmt: beschädigt, bei falschem Modell und während eines Auftrags', async () => {
  const { chat, begin, start } = await share()
  const started = await begin()
  if ('reason' in started) throw Error(started.reason)
  const { id } = started.row
  const sequence = (await chat.read(id))!.sequence
  const fake = 'data:image/png;base64,SGFsbG8='
  expect(await chat.send(id, 'Was?', sequence, undefined, undefined, { images: [fake] })).toEqual({
    reason: 'unsuited'
  })
  expect(start).toHaveBeenCalledTimes(1)

  const busy = await share({ mode: 'wait' })
  const steer = vi.fn(async () => ({ value: true as const }))
  busy.provider.steer = steer
  const running = await busy.begin()
  if ('reason' in running) throw Error(running.reason)
  const at = (await busy.chat.read(running.row.id))!.sequence
  expect(await busy.chat.send(running.row.id, 'Was?', at, undefined, undefined, { images: [png] })).toEqual({
    reason: 'unsuited'
  })
  expect(steer).not.toHaveBeenCalled()
})

it('fragt den Anbieter selten und lässt das Lesen eines Chats danach nie darauf warten', async () => {
  let now = 0
  const session = v.parse(sessionIdSchema, crypto.randomUUID())
  const provider = fakeNativeProvider()
  const answer = { value: { ...startable, models: startable.models.map((model) => ({ ...model, images: false })) } }
  const capabilities = vi.fn<typeof provider.capabilities>(async () => answer)
  provider.capabilities = capabilities
  const reads = imageModels({ now: () => now })
  for (let count = 0; count < 5; count += 1) expect(await reads(provider, 'm', session)).toBe(false)
  expect(capabilities).toHaveBeenCalledExactlyOnceWith(session)
  now += 5 * 60_000
  capabilities.mockReturnValue(new Promise(() => {}))
  expect(await reads(provider, 'm', session)).toBe(false)
  expect(capabilities).toHaveBeenCalledTimes(2)
})
