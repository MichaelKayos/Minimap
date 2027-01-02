/** Öffnungsgründe im Zusammenspiel mit den echten Dienstlebenszeiten (architecture/168). */
import { describe, expect, it, vi } from 'vitest'
import { createEnvironmentService } from '@src/main/environment/environment-service'
import { createEnvironmentServices } from '@src/main/environment'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { deferred } from '@tests/support/deferred'

const root = absolutePath('C:/repo')
const other = absolutePath('C:/worktree')
const target = { caller: { kind: 'owner' }, environment: root } as const

function profile(worksIn: (folder: AbsolutePath) => Promise<boolean> = async () => false) {
  const sources = new Set<AbsolutePath>()
  const stopped = vi.fn()
  const started = vi.fn(() => ({ for: () => true, dispose: stopped }))
  const visibilityChanged = vi.fn()
  const resolver = createEnvironmentServices<{ probe: boolean }>({
    services: { probe: { fromOpening: true, create: started } },
    openEnvironments: (): readonly AbsolutePath[] => service.openEnvironments(),
    whileOpen(folder) {
      sources.add(folder)
      return {
        dispose: () => {
          sources.delete(folder)
        }
      }
    },
    extensionOn: () => true,
    pathPlatform: 'win32',
    log: { error: vi.fn() }
  })
  const service = createEnvironmentService(
    {
      worksIn,
      opened: resolver.environmentOpened,
      closed: resolver.environmentClosed,
      visibilityChanged,
      pathPlatform: 'win32'
    },
    async (path) => (path === '/link' ? root : absolutePath(path)),
    () => async () => false
  )
  return { service, resolver, sources, started, stopped, visibilityChanged }
}

describe('Öffnungsgründe je Profil (ADR 0073)', () => {
  it.each([true, false])('Fenster zuerst %s, ein Dienst je realem Ordner', async (first) => {
    const { service, started, sources } = profile()
    const show = () => service.windowOpened(absolutePath('c:/REPO'))
    const before = first ? show() : undefined
    await Promise.all([service.openWithoutWindow('/link'), service.openWithoutWindow(root)])
    const window = before ?? show()
    window.dispose()
    window.dispose()
    expect(started).toHaveBeenCalledOnce()
    expect(service.chosenEnvironments()).toHaveLength(1)
    service.windowOpened(other)
    expect(sources.size).toBe(2)
    expect(started).toHaveBeenCalledTimes(2)
  })

  it('trennt Clients, Profile und Fenster, auch bei doppelter Freigabe', async () => {
    const { service, started, visibilityChanged, sources } = profile()
    const second = profile()
    const client = (clientId: string) => service.openWithoutWindow(root, () => true, { clientId })
    await Promise.all([client('A'), client('B'), client('B'), second.service.openWithoutWindow(root)])
    expect(service.chosenEnvironments()).toEqual([])
    const first = service.windowOpened(root)
    const last = service.windowOpened(root)
    first.dispose()
    first.dispose()
    expect(service.chosenEnvironments()).toEqual([root])
    last.dispose()
    service.clientRevoked('A')
    await Promise.resolve()
    expect(service.chosenEnvironments()).toEqual([])
    expect(visibilityChanged).toHaveBeenCalledTimes(2)
    expect(started).toHaveBeenCalledOnce()
    expect(sources.has(root)).toBe(true)
    service.clientRevoked('B')
    await Promise.resolve()
    expect(sources.size).toBe(0)
    expect(second.service.chosenEnvironments()).toEqual([root])
  })

  it('nur der Auftrag bleibt nach Widerruf und letztem Fenster, bis er endet', async () => {
    vi.useFakeTimers()
    try {
      const works = vi.fn(async () => false).mockResolvedValueOnce(true)
      const { service, sources, stopped } = profile(works)
      const window = service.windowOpened(root)
      await service.openWithoutWindow(root, () => true, { clientId: 'A' })
      window.dispose()
      expect(works).not.toHaveBeenCalled()
      service.clientRevoked('A')
      await vi.advanceTimersByTimeAsync(0)
      expect(service.chosenEnvironments()).toEqual([])
      expect(sources.has(root)).toBe(true)
      await vi.advanceTimersByTimeAsync(2000)
      expect(sources.size).toBe(0)
      expect(stopped).toHaveBeenCalledOnce()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('eine neue Übernahme überholt das Ergebnis der alten Arbeitsprüfung', async () => {
    const work = deferred<boolean>()
    const { service, resolver, started } = profile(() => work.promise)
    const window = service.windowOpened(root)
    const signal = resolver.signalFor(root)
    window.dispose()
    expect(service.chosenEnvironments()).toEqual([])
    expect(service.openEnvironments()).toEqual([root])
    const again = service.windowOpened(root)
    work.resolve(false)
    await work.promise
    expect(signal.aborted).toBe(false)
    expect(started).toHaveBeenCalledOnce()
    again.dispose()
    await work.promise
    expect(signal.aborted).toBe(true)
  })

  it('zehn Wechsel mit offenen Aufrufen und Abos lassen keine alte Quelle zurück', async () => {
    const { service, resolver, sources, started, stopped } = profile()
    let window = service.windowOpened(root)
    for (let i = 0; i < 10; i++) {
      const old = resolver.signalFor(root)
      const watch = new AbortController()
      resolver.until(watch.signal, 'probe', target)
      const pending = deferred<void>()
      const call = resolver.use('probe', target, () => pending.promise)
      window.dispose()
      await Promise.resolve()
      expect(old.aborted).toBe(true)
      expect(sources.size).toBe(0)
      window = service.windowOpened(root)
      pending.resolve()
      await call
      watch.abort()
      expect(resolver.signalFor(root).aborted).toBe(false)
      expect(sources.size).toBe(1)
    }
    window.dispose()
    await Promise.resolve()
    expect(sources.size).toBe(0)
    expect(started).toHaveBeenCalledTimes(11)
    expect(stopped).toHaveBeenCalledTimes(11)
    await resolver.use('probe', target, async () => true)
    expect(service.openEnvironments()).toEqual([])
    expect(stopped).toHaveBeenCalledTimes(12)
  })
})
