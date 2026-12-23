import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dev, electron, owner, setup as setupWith } from './guest-electron-fake'

vi.mock('electron', async () => (await import('./guest-electron-fake')).electronModule)

const { electronBrowserHost } = await import('@src/main/adapters/electron/browser-host')

beforeEach(() => {
  electron.views.length = 0
  electron.sessions.clear()
})

describe('View-Adapter: Prüfung des Gastes vor dem Laden (Auftrag 03)', () => {
  it('lädt einen Gast nicht, dessen Abschottung die Policy verneint, und räumt ihn weg', async () => {
    const { host, policy, view } = setupWith(electronBrowserHost)
    const checkGuest = vi.fn(async () => ({ reason: 'capability-unavailable' as const }))
    Object.assign(policy, { checkGuest })
    expect(await host.open(owner, { tabId: 't1', slot: 0, address: dev })).toEqual({
      reason: 'capability-unavailable'
    })
    expect(checkGuest).toHaveBeenCalledWith(view().webContents)
    expect(view().webContents.loadURL).not.toHaveBeenCalled()
    expect(view().webContents.close).toHaveBeenCalledOnce()
    expect(electron.sessions.get('studio:1:http://localhost:5173')!.clearStorageData).toHaveBeenCalledOnce()
  })

  it('lädt, wenn die Prüfung nichts einwendet; ohne Prüfung wie bisher', async () => {
    const checked = setupWith(electronBrowserHost)
    const checkGuest = vi.fn(async () => undefined)
    Object.assign(checked.policy, { checkGuest })
    expect(await checked.open()).toEqual({ tabId: 't1', documentEpoch: 1 })
    expect(checkGuest).toHaveBeenCalledOnce()
    await checked.host.close('t1')
    const plain = setupWith(electronBrowserHost)
    expect(await plain.open()).toEqual({ tabId: 't1', documentEpoch: 1 })
  })

  it('gibt „gone“, wenn der Tab während der Prüfung geschlossen wird', async () => {
    const { host, policy, view } = setupWith(electronBrowserHost)
    let release: (value: undefined) => void = () => undefined
    Object.assign(policy, { checkGuest: () => new Promise((done) => (release = done)) })
    const opening = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await vi.waitFor(() => expect(electron.views).toHaveLength(1))
    await host.close('t1')
    release(undefined)
    expect(await opening).toEqual({ reason: 'gone' })
    expect(view().webContents.loadURL).not.toHaveBeenCalled()
  })
})

describe('View-Adapter: Vorbereitung und Freigabe einer Partition', () => {
  it('merkt sich nur eine gelungene Vorbereitung: Nach einem Fehlschlag versucht der nächste Gast es neu', async () => {
    const { host, policy, open } = setupWith(electronBrowserHost)
    policy.prepareSession.mockResolvedValueOnce({ reason: 'capability-unavailable' })
    expect(await host.open(owner, { tabId: 't1', slot: 0, address: dev })).toEqual({
      reason: 'capability-unavailable'
    })
    expect(await open('t2')).toEqual({ tabId: 't2', documentEpoch: 1 })
    expect(policy.prepareSession).toHaveBeenCalledTimes(2)
    await host.close('t2')
    expect(await open('t3')).toEqual({ tabId: 't3', documentEpoch: 1 })
    expect(policy.prepareSession).toHaveBeenCalledTimes(2)
  })

  it('eine Vorbereitung, die wirft, ist eine Ablehnung und wird beim nächsten Gast wiederholt', async () => {
    const { host, policy, open } = setupWith(electronBrowserHost)
    policy.prepareSession.mockRejectedValueOnce(new Error('schon belegt'))
    expect(await host.open(owner, { tabId: 't1', slot: 0, address: dev })).toEqual({
      reason: 'capability-unavailable'
    })
    expect(await open('t2')).toEqual({ tabId: 't2', documentEpoch: 1 })
  })

  it('lädt keinen Gast, dessen eigene Vorbereitung scheiterte, auch wenn er auf das Leeren wartete', async () => {
    const { host, policy, view } = setupWith(electronBrowserHost)
    policy.prepareSession.mockResolvedValue({ reason: 'capability-unavailable' })
    let clearing = () => {}
    const cleared = vi.fn(async (): Promise<void> => undefined)
    cleared.mockImplementationOnce(() => new Promise<void>((done) => (clearing = done)))
    electron.sessions.set('studio:1:http://localhost:5173', {
      name: 'studio:1:http://localhost:5173',
      clearStorageData: cleared
    })
    const first = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    // Der erste Gast ist abgewiesen und wird weggeräumt; das Leeren seiner Partition hängt noch.
    await vi.waitFor(() => expect(cleared).toHaveBeenCalledOnce())
    const second = host.open(owner, { tabId: 't2', slot: 0, address: dev })
    await vi.waitFor(() => expect(electron.views).toHaveLength(2))
    clearing()
    expect(await first).toEqual({ reason: 'capability-unavailable' })
    expect(await second).toEqual({ reason: 'capability-unavailable' })
    expect(view().webContents.loadURL).not.toHaveBeenCalled()
  })

  it('gibt eine Partition, deren Leeren scheiterte, der Policy nicht frei', async () => {
    const { host, policy, open } = setupWith(electronBrowserHost)
    const released = vi.fn(async () => undefined)
    Object.assign(policy, { released })
    await open('t1')
    electron.sessions.get('studio:1:http://localhost:5173')!.clearStorageData.mockRejectedValueOnce(new Error('voll'))
    await host.close('t1')
    expect(released).not.toHaveBeenCalled()
    await open('t2')
    await host.close('t2')
    expect(released).toHaveBeenCalledExactlyOnceWith('studio:1:http://localhost:5173')
  })
})
