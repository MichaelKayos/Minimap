/** Anhängen an eine Session, deren Konto im Projekt aus ist (mehrere-konten/22, D25). */
import { expect, it, vi } from 'vitest'
import { fakePage } from '@tests/fakes/connection'
import { aid, sid } from '@tests/fakes/session-id'
import { ENVIRONMENT, world } from './terminal-route-harness'

const work = 'claude:arbeit'
const page = () => ({ ...fakePage(1), isClosed: () => false, send: vi.fn() })
const refused = { ok: false, failure: { kind: 'account-off', message: 'Konto in diesem Projekt aus' } }

function setup(off = work) {
  const stop = vi.fn((_root: string, id: string) => (id === off ? ('account-off' as const) : undefined))
  const place = () => ({ account: work, attachId: aid('fern') })
  return { app: world(undefined, undefined, place, stop), stop }
}

it('hängt eine laufende Session weiter an', async () => {
  const { app } = setup()
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz'), hasProcess: true })
  expect(await app.attach(sid('s'), page())).toEqual({ ok: true, attached: true })
})

it('weckt keine Session ohne Prozess und nennt den Grund', async () => {
  const { app, stop } = setup()
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz'), hasProcess: false, status: 'needs-you' })
  expect(await app.attach(sid('s'), page())).toEqual(refused)
  expect(stop).toHaveBeenCalledWith(ENVIRONMENT, work, ENVIRONMENT)
  expect(app.ptys.spawned).toEqual([])
})

it('weckt auch keine, die nur noch ihr Job nennt', async () => {
  const { app } = setup()
  app.liveJobAttachId.mockResolvedValue(aid('kurz'))
  expect(await app.attach(sid('s'), page())).toEqual(refused)
  expect(app.ptys.spawned).toEqual([])
})

it('weckt eine Session ohne Prozess, wenn ihr Konto an ist', async () => {
  const { app } = setup('claude:anderes')
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz'), hasProcess: false })
  expect(await app.attach(sid('s'), page())).toEqual({ ok: true, attached: true })
})

it('nimmt ohne bekanntes Konto das erste', async () => {
  const stop = vi.fn(() => 'project-unknown' as const)
  const app = world(undefined, undefined, undefined, stop)
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz'), hasProcess: false })
  expect(await app.attach(sid('s'), page())).toMatchObject({ failure: { kind: 'project-unknown' } })
  expect(stop).toHaveBeenCalledWith(ENVIRONMENT, 'claude', ENVIRONMENT)
})

it('weckt keine, deren Konto erst während des Anhängens ausgeht', async () => {
  const { app, stop } = setup()
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz'), hasProcess: false })
  stop.mockReturnValueOnce(undefined)
  expect(await app.attach(sid('s'), page())).toEqual(refused)
  expect(app.ptys.spawned).toEqual([])
})
