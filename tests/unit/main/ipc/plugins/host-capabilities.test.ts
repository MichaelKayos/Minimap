/**
 * Haupt-Fähigkeiten von Nutzer-Erweiterungen über den Erweiterungs-Host (erweiterungen/35): Stellvertreter im
 * Register `capabilities`, solange die Erweiterung im Host laufen soll. Die Aufsicht ist echt (`createExtensionHost`),
 * Prozess und Verbindung sind Ersatzteile (`tests/fakes/extension-host.ts`); was der Host antwortet, spielt der Test
 * mit `reply`. Den Weg mit dem echten Host prüft `tests/unit/main/ipc/extension-host-round-trip.test.ts`.
 */
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { capabilities as catalog } from '@src/shared/capabilities'
import { method, type CapabilitySpec } from '@src/shared/capabilities/define'
import { extensionHost as contract } from '@src/shared/contract/extension-host'
import { HOST_ACTIVATE_MS } from '@src/shared/extension-api/host-process'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { hostCapabilities } from '@src/main/ipc/plugins/host-capabilities'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import { part, supervised } from '@tests/fakes/extension-host'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const environment = absolutePath('/projekt')
const message = { environment, text: 'Hallo', target: 'human:local' }

/** Ein Haupt-Teil, der `message-delivery` anbietet (Kurzschreibweise wie `part`: `<id>` oder `<id>.<scope>`). */
const bote = (key = 'bote'): MainPart => part(key, undefined, { main: 'main.js', capabilities: ['message-delivery'] })

function setup({
  parts = [bote()],
  keyOf = (id: string, _environment?: string): string | undefined => id,
  specs = undefined as Readonly<Record<string, CapabilitySpec>> | undefined,
  core = [] as string[],
  order = [] as string[],
  shownManifests = (_environment?: string) =>
    order.length ? order.map((id) => ({ id })) : parts.map(({ id }) => ({ id }))
} = {}) {
  const supervisor = supervised([])
  let running = parts
  supervisor.setRead(async () => running)
  const capabilities = createCapabilities(() => core)
  const log = { error: vi.fn() }
  const offered = hostCapabilities({
    capabilities,
    host: supervisor.host,
    keyOf,
    shownManifests,
    order: () => order,
    log,
    specs
  })
  /** Der letzte Aufruf einer Fähigkeit, den der Host bekam. */
  const lastCall = () => {
    const calls = supervisor.connection()?.send.mock.calls ?? []
    const found = calls.filter(([channel]) => channel === contract.capability.channel).at(-1)
    return found?.[1] as { call: number; key: string; method: string; input: unknown } | undefined
  }
  /** Der Host antwortet auf den letzten Aufruf. */
  const answer = async (reply: Parameters<typeof supervisor.host.reply>[1]) => {
    await vi.advanceTimersByTimeAsync(0)
    const call = lastCall()
    if (!call) throw new Error('kein Aufruf')
    supervisor.host.reply(call.call, reply)
  }
  return {
    ...supervisor,
    capabilities,
    log,
    offered,
    lastCall,
    answer,
    setRunning: (next: MainPart[]) => (running = next)
  }
}

describe('Stellvertreter für Haupt-Fähigkeiten im Erweiterungs-Host (erweiterungen/35)', () => {
  it('die Probe bote stellt zu: Der Weg des Workflows über capabilities.get kommt beim Host an', async () => {
    const { host, connect, capabilities, answer, lastCall } = setup()
    expect(capabilities.get('message-delivery')).toBeUndefined()
    await host.refresh()
    connect()
    const delivery = capabilities.get('message-delivery')
    const sent = delivery?.deliver(message)
    await answer({ output: { value: { threadId: 't1' } } })
    expect(await sent).toEqual({ value: { threadId: 't1' } })
    expect(lastCall()).toMatchObject({ key: 'bote', capability: 'message-delivery', method: 'deliver', input: message })
  })

  it('eine ungültige Antwort ist bei deliver uncertain, kein Wurf; ungültige Eingabe geht gar nicht hinaus (unavailable)', async () => {
    const { host, connect, capabilities, answer, lastCall, log } = setup()
    await host.refresh()
    connect()
    const delivery = capabilities.get('message-delivery')
    for (const output of [{ value: { threadId: '' } }, { reason: 'fremd' }, 'geheim']) {
      const sent = delivery?.deliver(message)
      await answer({ output })
      expect(await sent).toEqual({ reason: 'uncertain' })
    }
    const before = lastCall()
    expect(await delivery?.deliver({ ...message, target: '' })).toEqual({ reason: 'unavailable' })
    expect(lastCall()).toBe(before)
    expect(log.error.mock.calls.flat().join(' ')).not.toContain('geheim')
  })

  it('Antwortet der Host mit einem Grund des eigenen Weges (load-failed), ist das unavailable', async () => {
    const { host, connect, capabilities, answer } = setup()
    await host.refresh()
    connect()
    const sent = capabilities.get('message-delivery')?.deliver(message)
    await answer({ reason: 'load-failed' })
    expect(await sent).toEqual({ reason: 'unavailable' })
  })

  it('nie gesendet (keine Verbindung in der Frist, keine Instanz): unavailable', async () => {
    const { host, capabilities } = setup({ keyOf: (id, root) => (root === environment ? id : undefined) })
    await host.refresh()
    const delivery = capabilities.get('message-delivery')
    const waiting = delivery?.deliver(message)
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
    expect(await waiting).toEqual({ reason: 'unavailable' })
    // Keine Instanz für diese Umgebung.
    expect(await delivery?.deliver({ ...message, environment: absolutePath('/anders') })).toEqual({
      reason: 'unavailable'
    })
  })

  it('Frist nach dem Senden oder Absturz danach: deliver (schreibt) gibt uncertain', async () => {
    const { host, hosts, connect, capabilities } = setup()
    await host.refresh()
    connect()
    const late = capabilities.get('message-delivery')?.deliver(message)
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
    expect(await late).toEqual({ reason: 'uncertain' })

    const crashed = capabilities.get('message-delivery')?.deliver(message)
    await vi.advanceTimersByTimeAsync(0)
    hosts.started[0]?.exit(1)
    expect(await crashed).toEqual({ reason: 'uncertain' })
  })

  it('beauftragt nach einer möglicherweise zugestellten Nachricht keinen Ersatzanbieter', async () => {
    const { host, connect, capabilities, lastCall } = setup({
      parts: [bote('erster'), bote('ersatz')],
      order: ['erster', 'ersatz']
    })
    await host.refresh()
    const connection = connect()
    const result = capabilities.get('message-delivery')?.deliver(message)
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
    expect(await result).toEqual({ reason: 'uncertain' })
    expect(connection.send.mock.calls.filter(([name]) => name === contract.capability.channel)).toHaveLength(1)
    expect(lastCall()?.key).toBe('erster')
    host.dispose()
  })

  it('eine Methode, die nur liest, gibt auch nach dem Senden unavailable', async () => {
    const reading = {
      ...catalog['message-delivery'],
      main: { methods: { peek: method({ input: v.undefined(), output: v.string(), reasons: [], sync: false }) } }
    }
    const { host, connect, capabilities } = setup({ specs: { ...catalog, 'message-delivery': reading } })
    await host.refresh()
    connect()
    const peek = (capabilities.get('message-delivery') as unknown as { peek(): Promise<unknown> }).peek()
    await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
    expect(await peek).toEqual({ reason: 'unavailable' })
  })

  it('abgeschaltet oder fehlgeschlagen: Der Anbieter fällt ohne Neustart heraus; wieder an, ist er zurück', async () => {
    const { host, capabilities, setDisabled } = setup()
    await host.refresh()
    expect(capabilities.get('message-delivery')).toBeDefined()
    setDisabled(['bote'])
    await host.refresh()
    expect(capabilities.get('message-delivery')).toBeUndefined()
    setDisabled([])
    await host.refresh()
    expect(capabilities.get('message-delivery')).toBeDefined()
    host.failed('bote', 'load-failed')
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('Ordner zu: Die Instanz aus dem Ordner endet, mit ihr der Anbieter', async () => {
    const { host, capabilities, setRunning } = setup({ parts: [bote('bote.f1')] })
    await host.refresh()
    expect(capabilities.get('message-delivery')).toBeDefined()
    setRunning([])
    await host.refresh()
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('ein Kern-Anbieter geht vor, die Nutzer-Erweiterung steht zurück; ohne ihn stellt sie zu', async () => {
    const { host, capabilities } = setup({ core: ['inbox'] })
    await host.refresh()
    const user = capabilities.get('message-delivery')
    const inbox = { deliver: vi.fn(async () => ({ value: { threadId: 'inbox' } })) }
    const added = capabilities.add('inbox', 'message-delivery', inbox)
    expect(capabilities.get('message-delivery')).toBe(inbox)
    added.dispose()
    expect(capabilities.get('message-delivery')).toBe(user)
  })

  it('ein Manifest mit review-threads (am Leser vorbei) meldet keinen Stellvertreter an', async () => {
    const one = bote('pruefer')
    const forged = { ...one, manifest: { ...one.manifest, capabilities: ['review-threads', 'gibt-es-nicht'] } }
    const { host, capabilities } = setup({ parts: [forged] })
    await host.refresh()
    expect(capabilities.get('review-threads')).toBeUndefined()
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('die Instanz nach Q16: Nutzerdaten vor Ordner, aus einem Ordner nur die der Umgebung, einmal je Erweiterung', async () => {
    const keyOf = vi.fn((id: string, root?: string) => (root === environment ? `${id}.f1` : undefined))
    const { host, connect, capabilities, answer, lastCall } = setup({
      parts: [bote('bote.f1'), bote('bote.f2')],
      keyOf
    })
    await host.refresh()
    connect()
    const sent = capabilities.get('message-delivery')?.deliver(message)
    await answer({ output: { value: { threadId: 't' } } })
    expect(await sent).toEqual({ value: { threadId: 't' } })
    expect(keyOf).toHaveBeenCalledWith('bote', environment)
    expect(lastCall()?.key).toBe('bote.f1')
  })

  it('zwei Nutzer-Anbieter: Es gilt die Folge des Registers, nicht die Startfolge des Hosts (uses)', async () => {
    // erster nutzt zweiter: Der Host startet zweiter zuerst; im Register (und im Fenster) steht erster vorn.
    const { host, connect, capabilities, answer, lastCall } = setup({
      parts: [bote('zweiter'), bote('erster>zweiter')],
      order: ['erster', 'zweiter']
    })
    await host.refresh()
    connect()
    const sent = capabilities.get('message-delivery')?.deliver(message)
    await answer({ output: { value: { threadId: 't' } } })
    expect(await sent).toEqual({ value: { threadId: 't' } })
    expect(lastCall()?.key).toBe('erster')
  })

  it('zwei Ordner mit je eigenem Anbieter: Je Umgebung antwortet der des Ordners', async () => {
    const zweite = absolutePath('/zweites-projekt')
    const keys: Record<string, Record<string, string>> = { [environment]: { a: 'a.f1' }, [zweite]: { b: 'b.f2' } }
    const { host, connect, capabilities, answer, lastCall } = setup({
      parts: [bote('a.f1'), bote('b.f2')],
      keyOf: (id, root) => keys[root ?? '']?.[id],
      order: ['a', 'b']
    })
    await host.refresh()
    connect()
    const delivery = capabilities.get('message-delivery')
    for (const [root, key] of [
      [environment, 'a.f1'],
      [zweite, 'b.f2']
    ] as const) {
      const sent = delivery?.deliver({ ...message, environment: root })
      await answer({ output: { value: { threadId: key } } })
      expect(await sent).toEqual({ value: { threadId: key } })
      expect(lastCall()?.key).toBe(key)
    }
    expect(await delivery?.deliver({ ...message, environment: absolutePath('/ohne') })).toEqual({
      reason: 'unavailable'
    })
  })

  it.each([
    ['z', 'a', 'z'],
    ['a', 'z', 'z']
  ])('nur die Reihenfolge im Zielordner zählt (%s, %s, %s)', async (...order) => {
    const other = absolutePath('/anderes-projekt')
    const visible = vi.fn((root?: string) => (root === environment ? [{ id: 'a' }, { id: 'z' }] : [{ id: 'z' }]))
    const local = [bote('a.f2'), bote('z.f2')]
    const { host, connect, capabilities, answer, lastCall, setRunning } = setup({
      parts: [bote('z.f1'), ...local],
      order,
      shownManifests: visible,
      keyOf: (id, root) => (root === environment ? id + '.f2' : root === other ? id + '.f1' : undefined)
    })
    await host.refresh()
    connect()
    for (const root of [other, environment, environment]) {
      const sent = capabilities.get('message-delivery')?.deliver({ ...message, environment: root })
      await answer({ output: { value: { threadId: 't' } } })
      expect(await sent).toEqual({ value: { threadId: 't' } })
      expect(lastCall()?.key).toBe(root === other ? 'z.f1' : 'a.f2')
      if (visible.mock.calls.length === 2) {
        setRunning(local)
        await host.refresh()
        connect()
      }
    }
    visible.mockReturnValue([])
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ reason: 'unavailable' })
  })

  it('nach dispose ist kein Stellvertreter mehr angemeldet', async () => {
    const { host, capabilities, offered } = setup()
    await host.refresh()
    offered.dispose()
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })
})
