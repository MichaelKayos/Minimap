/** Die Freigabe beginnt mit der App (remote-control/78): ohne Einladung, und erneut, solange das WLAN fehlt. */
import { expect, it, vi } from 'vitest'
import { fakeRemoteShare } from '@tests/fakes/remote-share'
import { shareable } from './computer'

/** Ein Rechner beim Start der App; `wait` hält jeden neuen Versuch an, bis der Test ihn freigibt. */
function starting() {
  const waits: (() => void)[] = []
  const wait = vi.fn(() => new Promise<void>((resolve) => void waits.push(resolve)))
  const parts = shareable({ sources: { clock: { now: () => 0, wait } } })
  return { ...parts, wait, next: () => waits.shift()?.() }
}

it('beginnt ohne Einladung; von Hand eingeschaltet lädt die Freigabe ein', async () => {
  const { shares, host } = starting()
  await shares.launch()
  expect(await shares.change({ enabled: true, inspect: true })).toHaveProperty('url')
  expect(host.mock.calls[0]?.[2]).toBe(false)
  await shares.change({ enabled: false })
  await shares.change({ enabled: true })
  expect(host.mock.calls[1]?.[2]).toBe(true)
})

it('versucht es erneut, solange das Netzwerk fehlt, und nennt jeden anderen Grund im Dialog und im Protokoll', async () => {
  const { shares, host, wait, next } = starting()
  host.mockResolvedValueOnce({ reason: 'network' }).mockResolvedValueOnce(fakeRemoteShare())
  const launched = shares.launch()
  await vi.waitFor(() => expect(wait).toHaveBeenCalledOnce())
  expect(await shares.change({ enabled: true, inspect: true })).toEqual({ reason: 'off', launch: 'waiting' })
  next()
  await launched
  expect(await shares.change({ enabled: true, inspect: true })).toHaveProperty('url')

  const broken = starting()
  broken.host.mockResolvedValue({ reason: 'certificate' })
  await broken.shares.launch()
  expect(broken.host).toHaveBeenCalledOnce()
  expect(broken.sources.log.warn).toHaveBeenCalledWith('remote-control.launch', { reason: 'certificate' })
  expect(await broken.shares.change({ enabled: true, inspect: true })).toEqual({ reason: 'off', launch: 'certificate' })
  await broken.shares.change({ enabled: false })
  expect(await broken.shares.change({ enabled: true, inspect: true })).toEqual({ reason: 'off' })
})

it('schaltet nicht mehr ein, nachdem jemand am Rechner ausgeschaltet hat', async () => {
  const { shares, host, wait, next } = starting()
  host.mockResolvedValueOnce({ reason: 'network' })
  const launched = shares.launch()
  await vi.waitFor(() => expect(wait).toHaveBeenCalledOnce())
  await shares.change({ enabled: false })
  next()
  await launched
  expect(host).toHaveBeenCalledOnce()
})
