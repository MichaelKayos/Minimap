/**
 * Der Auflöser zu den Diensten einer Umgebung (agenten-zugriff/54): je Art von Aufrufer, und wann ein Dienst endet. Der
 * Aufrufer `plugin` ist hier ein Test-Aufrufer; am Tor gibt es ihn erst mit agenten-zugriff/48.
 */
import { describe, expect, it, vi } from 'vitest'
import { createEnvironmentServices } from '@src/main/environment'
import type { PathCaller } from '@src/main/ports/data-folder'
import type { ServiceCaller, ServiceDefinitions } from '@src/main/ports/environment-services'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

const A = absolutePath('/projekte/a')
const B = absolutePath('/projekte/b')
const owner: ServiceCaller = { kind: 'owner' }
const external: ServiceCaller = { kind: 'external' }
const plugin: ServiceCaller = { kind: 'plugin', id: 'uhr' }

/** Ein Dienst, der sagt, der wievielte er ist, für welche Umgebung und für wen. */
interface Probe {
  number: number
  environment: AbsolutePath | undefined
  viewer: PathCaller['kind']
}
interface Services {
  notes: Probe
  profile: Probe
}

/** Ein Versprechen, das der Test selbst erfüllt. */
function gate() {
  let resolve = (): void => undefined
  const promise = new Promise<void>((done) => (resolve = done))
  return { promise, resolve: () => resolve() }
}

function setup({ open = [A], on = () => true }: { open?: AbsolutePath[]; on?: (at?: AbsolutePath) => boolean } = {}) {
  const live = new Set<number>()
  const failures = { create: false, dispose: false }
  let made = 0
  const probe = (environment?: AbsolutePath) => {
    if (failures.create) throw new Error('Anlegen')
    const number = ++made
    live.add(number)
    return {
      for: ({ kind }: PathCaller): Probe => ({ number, environment, viewer: kind }),
      dispose() {
        live.delete(number)
        if (failures.dispose) throw new Error('Beenden')
      }
    }
  }
  const services: ServiceDefinitions<Services> = {
    notes: { create: (environment) => probe(environment) },
    profile: { wholeProfile: true, create: () => probe() }
  }
  const log = { error: vi.fn() }
  const resolver = createEnvironmentServices<Services>({
    services,
    openEnvironments: () => open,
    extensionOn: (id, environment) => id === 'uhr' && on(environment),
    pathPlatform: 'posix',
    log
  })
  const ask = (caller: ServiceCaller, environment?: AbsolutePath, name: keyof Services = 'notes') =>
    resolver.use(name, { caller, environment }, async (service) => service)
  const close = (environment: AbsolutePath) => {
    open.splice(open.indexOf(environment), 1)
    resolver.environmentClosed()
  }
  return { resolver, ask, close, open, live, log, failures }
}

describe('je Art von Aufrufer', () => {
  it.each(['owner', 'external', 'minimap-agent'] as const)('%s: der Dienst der genannten Umgebung', async (kind) => {
    const { ask } = setup({ open: [A, B] })
    expect(await ask({ kind }, A)).toEqual({ number: 1, environment: A, viewer: kind })
    expect(await ask({ kind }, B)).toEqual({ number: 2, environment: B, viewer: kind })
    expect(await ask({ kind }, A)).toMatchObject({ number: 1 })
  })

  it('nimmt die Umgebung nur als Wert: Eine im Aufrufer zählt nicht', async () => {
    const { ask } = setup({ open: [A, B] })
    const caller = { kind: 'owner', environment: B } as const
    expect(await ask(caller, A)).toMatchObject({ environment: A })
    expect(await ask(caller)).toEqual({ reason: 'environment-not-open' })
  })

  it('owner ohne Umgebung bekommt nur, was für das ganze Profil gilt', async () => {
    const { ask } = setup()
    expect(await ask(owner)).toEqual({ reason: 'environment-not-open' })
    expect(await ask(owner, undefined, 'profile')).toEqual({ number: 1, environment: undefined, viewer: 'owner' })
  })

  it('plugin: nur eine offene Umgebung, in der die Erweiterung an ist', async () => {
    const { ask, live } = setup({ open: [A, B], on: (environment) => environment !== B })
    expect(await ask(plugin, A)).toMatchObject({ environment: A, viewer: 'extension' })
    expect(await ask(plugin, B)).toEqual({ reason: 'extension-off' })
    const closed = absolutePath('/projekte/zu')
    expect(await ask(plugin, closed)).toEqual({ reason: 'environment-not-open' })
    expect(await ask(plugin, closed, 'profile')).toEqual({ reason: 'environment-not-open' })
    expect(live.size).toBe(1)
  })

  it('plugin ohne Umgebung: nur, was für das ganze Profil gilt, und nur solange die Erweiterung läuft', async () => {
    const { ask } = setup()
    expect(await ask(plugin)).toEqual({ reason: 'environment-not-open' })
    expect(await ask(plugin, undefined, 'profile')).toMatchObject({ viewer: 'extension' })
    expect(await ask({ kind: 'plugin', id: 'andere' }, undefined, 'profile')).toEqual({ reason: 'extension-off' })
  })
})

describe('Lebensdauer', () => {
  it('zwei gleichzeitige erste Aufrufe ergeben einen Dienst, auch in anderer Schreibung', async () => {
    const { ask, live } = setup()
    const both = await Promise.all([ask(owner, A), ask(external, absolutePath(`${A}/`))])
    expect(both).toMatchObject([
      { number: 1, environment: A },
      { number: 1, environment: A }
    ])
    expect(live.size).toBe(1)
  })

  it('schließt die Umgebung, endet ihr Dienst; der einer anderen und der des Profils bleiben', async () => {
    const { ask, close, live } = setup({ open: [A, B] })
    await ask(owner, A)
    await ask(owner, B)
    await ask(owner, A, 'profile')
    close(A)
    expect([...live]).toEqual([2, 3])
  })

  it('schließt sie während eines Aufrufs, endet der Dienst sofort, und der Aufruf arbeitet zu Ende', async () => {
    const { resolver, ask, close, open, live } = setup()
    const wait = gate()
    const running = resolver.use('notes', { caller: owner, environment: A }, async ({ number }) => {
      await wait.promise
      return number
    })
    close(A)
    expect(live.size).toBe(0)
    // Gleich wieder offen: Der alte Aufruf nimmt dem neuen Dienst am Ende nichts weg.
    open.push(A)
    expect(await ask(owner, A)).toMatchObject({ number: 2 })
    wait.resolve()
    expect(await running).toBe(1)
    expect([...live]).toEqual([2])
    expect(await ask(owner, A)).toMatchObject({ number: 2 })
  })

  it('in einer nicht offenen Umgebung lebt er nur für die laufenden Aufrufe, auch wenn eine andere schließt', async () => {
    const { resolver, ask, close, live } = setup({ open: [B] })
    const wait = gate()
    const running = resolver.use('notes', { caller: external, environment: A }, () => wait.promise)
    expect(await ask(external, A)).toMatchObject({ number: 1 })
    close(B)
    expect(live.size).toBe(1)
    wait.resolve()
    await running
    expect(live.size).toBe(0)
  })

  it('öffnet sie während eines Aufrufs, bleibt er bis zum Schließen', async () => {
    const { resolver, close, open, live } = setup({ open: [B] })
    await resolver.use('notes', { caller: external, environment: A }, async () => void open.push(A))
    expect(live.size).toBe(1)
    close(A)
    expect(live.size).toBe(0)
  })

  it('ein Strom hält ihn, bis sein Signal abbricht', async () => {
    const { resolver, live } = setup({ open: [] })
    const at = { caller: external, environment: A }
    const gone = new AbortController()
    expect(resolver.until(gone.signal, 'notes', at)).toMatchObject({ number: 1 })
    expect(live.size).toBe(1)
    gone.abort()
    expect(live.size).toBe(0)
    resolver.until(gone.signal, 'notes', at)
    expect(live.size).toBe(0)
    expect(resolver.until(gone.signal, 'notes', { caller: owner, environment: undefined })).toEqual({
      reason: 'environment-not-open'
    })
  })

  it('wirft der Aufruf oder das Anlegen, bleibt nichts zurück, und der nächste Aufruf geht', async () => {
    const { resolver, ask, live, failures } = setup({ open: [] })
    const at = { caller: external, environment: A }
    await expect(resolver.use('notes', at, () => Promise.reject(new Error('Aufruf')))).rejects.toThrow('Aufruf')
    expect(live.size).toBe(0)
    failures.create = true
    await expect(ask(external, A)).rejects.toThrow('Anlegen')
    failures.create = false
    expect(await ask(external, A)).toMatchObject({ number: 2 })
  })

  it('der Abbau beendet jeden, auch nach einem Fehler; danach gibt es keinen mehr', async () => {
    const { resolver, ask, live, log, failures } = setup({ open: [A, B] })
    await ask(owner, A)
    await ask(owner, B)
    await ask(owner, A, 'profile')
    failures.dispose = true
    resolver.dispose()
    expect(live.size).toBe(0)
    expect(log.error).toHaveBeenCalledTimes(3)
    expect(await ask(owner, A)).toEqual({ reason: 'environment-not-open' })
  })
})

describe('mit dem Öffnen (`fromOpening`, workflow-board/77)', () => {
  function opening() {
    const open: AbsolutePath[] = []
    const live: AbsolutePath[] = []
    let fails = false
    const log = { error: vi.fn() }
    const resolver = createEnvironmentServices<{ watch: number; notes: number }>({
      services: {
        watch: {
          fromOpening: true,
          create(environment) {
            if (fails) throw new Error('Anlegen')
            live.push(environment)
            return { for: () => 1, dispose: () => void live.splice(live.indexOf(environment), 1) }
          }
        },
        notes: {
          create() {
            throw new Error('Danach fragte niemand.')
          }
        }
      },
      openEnvironments: () => open,
      extensionOn: () => false,
      pathPlatform: 'posix',
      log
    })
    return { resolver, open, live, log, failing: (on: boolean) => (fails = on) }
  }

  it('entsteht einmal je offener Umgebung, ohne Aufruf, und endet mit ihr', () => {
    const { resolver, open, live, log } = opening()
    open.push(A)
    resolver.environmentOpened()
    open.push(B)
    resolver.environmentOpened()
    expect(live).toEqual([A, B])
    open.shift()
    resolver.environmentClosed()
    expect(live).toEqual([B])
    resolver.dispose()
    expect(live).toEqual([])
    resolver.environmentOpened()
    expect(live).toEqual([])
    expect(log.error).not.toHaveBeenCalled()
  })

  it('scheitert er, öffnet die Umgebung trotzdem, und der erste Aufruf versucht es noch einmal', async () => {
    const { resolver, open, live, log, failing } = opening()
    open.push(A)
    failing(true)
    resolver.environmentOpened()
    expect(log.error).toHaveBeenCalledOnce()
    failing(false)
    expect(await resolver.use('watch', { caller: owner, environment: A }, async (one) => one)).toBe(1)
    expect(live).toEqual([A])
  })
})

describe('was an der offenen Umgebung hängt (`whileOpen`)', () => {
  it('beginnt einmal je Umgebung, auch wenn sie noch einmal öffnet, und endet erst, wenn niemand sie offen hält', () => {
    const open: AbsolutePath[] = []
    const live: AbsolutePath[] = []
    const whileOpen = vi.fn((environment: AbsolutePath) => {
      live.push(environment)
      return { dispose: () => void live.splice(live.indexOf(environment), 1) }
    })
    const log = { error: vi.fn() }
    const resolver = createEnvironmentServices<Record<never, never>>({
      services: {},
      openEnvironments: () => open,
      whileOpen,
      extensionOn: () => false,
      pathPlatform: 'posix',
      log
    })
    whileOpen.mockImplementationOnce(() => {
      throw new Error('Anlegen')
    })
    open.push(A)
    resolver.environmentOpened()
    expect(log.error).toHaveBeenCalledOnce()
    resolver.environmentOpened()
    resolver.environmentOpened()
    expect(live).toEqual([A])
    // Ein Fenster schließt, die Umgebung bleibt ohne Fenster offen.
    resolver.environmentClosed()
    expect(live).toEqual([A])
    open.pop()
    resolver.environmentClosed()
    expect(live).toEqual([])
    open.push(A)
    resolver.environmentOpened()
    resolver.dispose()
    expect(live).toEqual([])
  })
})

it('beendet nur die geschlossene Umgebung und gibt ihr beim Wiederöffnen eine neue Lebensdauer', () => {
  const { resolver, close, open } = setup({ open: [A, B] })
  resolver.environmentOpened()
  const original = resolver.signalFor(A)
  expect(original.aborted).toBe(false)
  close(A)
  expect(original.aborted).toBe(true)
  expect(resolver.signalFor(A).aborted).toBe(true)
  expect(resolver.signalFor(B).aborted).toBe(false)
  open.push(A)
  resolver.environmentOpened()
  const again = resolver.signalFor(A)
  expect(again.aborted).toBe(false)
  resolver.dispose()
  expect(again.aborted).toBe(true)
})
