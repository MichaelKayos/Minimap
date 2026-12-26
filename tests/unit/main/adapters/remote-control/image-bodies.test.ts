/** Nur Nachrichten und Starts dürfen groß sein (remote-control/51), und nur so groß wie ihre Bilder. */
import { afterEach, expect, it, vi } from 'vitest'
import type { RemoteChat } from '@src/main/ports/remote-control'
import { IMAGE_CHARS, MAX_IMAGES } from '@src/shared/remote/images'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})
const image = 'data:image/png;base64,' + 'A'.repeat(IMAGE_CHARS - 100)

it('nimmt eine Nachricht mit so vielen Bildern an, wie eine trägt, und sonst nichts Großes', async () => {
  const send = vi.fn<RemoteChat['send']>(async () => ({ value: true }))
  const { call } = await pairedDevice(fakeRemoteChat({ send }), cleanups, { control: true })
  const target = { id: crypto.randomUUID(), sequence: 1 }
  const images = Array<string>(MAX_IMAGES).fill(image)
  expect((await call('/prompt', { ...target, prompt: 'Sieh an', images })).status).toBe(204)
  expect(send.mock.calls[0]![5]).toEqual({ images })
  const file = { name: 'notiz.md', text: '# Notiz' }
  expect((await call('/prompt', { ...target, prompt: 'x', images, files: [file] })).status).toBe(400)
  const large = 'x'.repeat(40_000)
  expect((await call('/action', { ...target, decision: 'type', text: large })).status).toBe(400)
  expect((await call('/prompt', { ...target, prompt: 'x', images: [...images, image] })).status).toBe(400)
  expect(send).toHaveBeenCalledOnce()
})
