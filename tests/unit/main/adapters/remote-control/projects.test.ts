// Wer am Server die geschlossenen Projekte sieht und öffnet (remote-control/83), geprüft mit gültigem Zugang.
import { afterEach, expect, it, vi } from 'vitest'
import type { RemoteProjects } from '@src/main/ports/remote-control'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const open = { id: crypto.randomUUID(), name: 'minimap' }
const closed = { id: crypto.randomUUID(), name: 'shop', closed: true as const }

it('nennt und öffnet geschlossene Projekte nur mit dem Recht zu starten', async () => {
  const projects = { list: () => [open, closed], open: vi.fn<RemoteProjects['open']>(async () => ({})) }
  const { call, grant } = await pairedDevice(fakeRemoteChat({ projects }), cleanups, { control: true })
  const order = { request: crypto.randomUUID(), project: closed.id }
  expect(await call('/switcher')).toEqual({ status: 200, data: JSON.stringify([open]) })
  expect((await call('/switcher', order)).status).toBe(403)
  expect(projects.open).not.toHaveBeenCalled()
  await grant({ start: true })
  expect(await call('/switcher')).toEqual({ status: 200, data: JSON.stringify([open, closed]) })
  expect(await call('/switcher', order)).toEqual({ status: 200, data: '{}' })
  expect((await call('/switcher', { ...order, path: '/home' })).status).toBe(400)
  expect(projects.open).toHaveBeenCalledOnce()
})
