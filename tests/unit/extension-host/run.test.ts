/**
 * Der Erweiterungs-Host nach dem Verbinden (erweiterungen/12): holt die Haupt-Teile vom Kern, startet sie der Reihe
 * nach, meldet vor ihrem Code, wem ein Absturz gälte, beantwortet Aufrufe des eigenen Vertrags nach den Schemas der
 * Erweiterung und Lebenszeichen. Den Kern spielt `fakeCore` über ein `MessageChannel` von Node; den echten Router
 * hinter dem Adapter prüft die Aufsicht (`tests/unit/main/ipc/plugins/extension-host.test.ts`).
 */
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extensionHost } from '@src/shared/contract/extension-host'
import { events } from '@src/shared/contract/events/subscribe'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { portStream } from '@src/shared/contract/message-port'
import { runHost } from '@src/extension-host/run'
import { HOST_ACTIVATE_MS } from '@src/shared/extension-api/host-process'
import { fakeCore } from '@tests/connection-ipc/fake-core'
import { channelMain } from '@tests/connection-ipc/node-port'

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

const manifest = (id: string, uses: string[] = []) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  uses,
  messages: { en: {} }
})
const count = { name: 'zaehlen', input: v.object({ von: v.number() }), output: v.number() }

/** Kern und Host über einen echten Port: `seen` hält, was der Host dem Kern sagt; `nutzer>basis` nutzt `basis`. */
async function hosted(
  modules: Record<string, unknown>,
  parts = Object.keys(modules),
  answers: Readonly<Record<string, (input: unknown) => unknown>> = {}
) {
  const { port1, port2 } = channelMain()
  cleanups.push(() => (port1.close(), port2.close()))
  const core = fakeCore(portStream(port1), {
    [extensionHost.parts.channel]: () =>
      parts.map((spec) => {
        const [key = spec, uses = ''] = spec.split('>')
        return { key, manifest: manifest(key.split('.')[0] ?? key, uses ? uses.split(',') : []), code: key }
      }),
    ...answers
  })
  const connected = await connectFrames(portStream(port2), { build: 'build-1' })
  if ('reason' in connected) throw new Error(connected.reason)
  const load = vi.fn(async ({ code }: { code: string }) => {
    if (!(code in modules)) throw new SyntaxError('kaputt')
    return { default: modules[code] }
  })
  const done = runHost(connected, load)
  const said = (channel: string) => core.messages.filter((one) => one.channel === channel).map(({ input }) => input)
  const seen = () =>
    core.messages.flatMap(({ channel, input }) => {
      const { key, reason } = (input ?? {}) as { key?: string; reason?: string }
      if (channel === extensionHost.enter.channel) return [`enter ${key}`]
      if (channel === extensionHost.failed.channel) return [`${reason} ${key}`]
      return channel === extensionHost.alive.channel ? ['alive'] : []
    })
  return { seen, replies: () => said(extensionHost.reply.channel), core, done }
}

describe('Erweiterungs-Host nach dem Verbinden (erweiterungen/12)', () => {
  it('startet die Haupt-Teile der Reihe nach; vor ihrem Code sagt er, wem ein Absturz gälte', async () => {
    const order: string[] = []
    const { seen } = await hosted(
      {
        erste: { activate: () => void order.push('erste') },
        zweite: { activate: () => void order.push('zweite') }
      },
      ['erste', 'kaputt', 'zweite']
    )
    await vi.waitFor(() => expect(order).toEqual(['erste', 'zweite']))
    await vi.waitFor(() =>
      expect(seen()).toEqual(['enter erste', 'enter kaputt', 'load-failed kaputt', 'enter zweite'])
    )
  })

  it('lädt eine Voraussetzung nicht, startet nicht, wer sie braucht (Q22); die übrigen starten weiter', async () => {
    const started: string[] = []
    const { seen } = await hosted(
      {
        nutzer: { activate: () => void started.push('nutzer') },
        allein: { activate: () => void started.push('allein') }
      },
      ['basis', 'nutzer>basis', 'allein']
    )
    await vi.waitFor(() => expect(started).toEqual(['allein']))
    expect(seen()).toEqual(['enter basis', 'load-failed basis', 'enter allein'])
  })

  it(`hängt activate länger als ${HOST_ACTIVATE_MS} ms, ist sie load-failed, und die übrigen starten`, async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      const deactivate = vi.fn()
      const later = vi.fn()
      const { seen } = await hosted(
        { haengt: { activate: () => new Promise(() => {}), deactivate }, danach: { activate: later } },
        ['haengt', 'danach']
      )
      await vi.waitFor(() => expect(seen()).toEqual(['enter haengt']))
      await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
      await vi.waitFor(() => expect(later).toHaveBeenCalledOnce())
      expect(seen()).toEqual(['enter haengt', 'load-failed haengt', 'enter danach'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('ein Aufruf des eigenen Vertrags geht an den Handler, geprüft mit den Schemas der Erweiterung', async () => {
    const handlers = { zaehlen: vi.fn(({ von }: { von: number }) => von + 1) }
    const { replies, core, seen } = await hosted({ zaehler: { contract: [count], handlers } })
    await vi.waitFor(() => expect(seen()).toContain('enter zaehler'))

    core.send(extensionHost.called.channel, { call: 1, key: 'zaehler', name: 'zaehlen', input: { von: 2 } })
    core.send(extensionHost.called.channel, { call: 2, key: 'zaehler', name: 'zaehlen', input: { von: 'x' } })
    core.send(extensionHost.called.channel, { call: 3, key: 'fremd', name: 'zaehlen', input: {} })

    await vi.waitFor(() =>
      expect(replies()).toEqual(
        expect.arrayContaining([
          { call: 1, answer: { output: 3 } },
          { call: 2, answer: { reason: 'invalid-input' } },
          { call: 3, answer: { reason: 'not-running' } }
        ])
      )
    )
    expect(handlers.zaehlen).toHaveBeenCalledTimes(1)
  })

  it('vor einem Ereignis-Handler sagt er, wem ein Absturz gälte (enter)', async () => {
    const heard = vi.fn()
    const { core, seen } = await hosted({
      hoerer: {
        activate: ({ api }: { api: { events: { on(n: string, h: () => void): void } } }) =>
          api.events.on('environment.opened', heard)
      },
      andere: {}
    })
    await vi.waitFor(() => expect(seen()).toEqual(['enter hoerer', 'enter andere']))
    const event = { name: 'environment.opened', id: 'b:1', at: 1, payload: { environment: '/projekt' } }
    core.send('environment.opened', event)
    await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(seen()).toEqual(['enter hoerer', 'enter andere', 'enter hoerer']))
  })

  it('nach slow-consumer liest er ab dem Cursor des Kerns nach, ohne Doppel mit dem, was live kommt (ADR 0027)', async () => {
    const opened = (n: number) => ({ name: 'environment.opened', id: `b:${n}`, at: n, payload: { environment: '/p' } })
    const heard: string[] = []
    const since = vi.fn(() => ({ events: [opened(4), opened(5)] }))
    const { core } = await hosted(
      {
        hoerer: {
          activate: ({ api }: { api: { events: { on(n: string, h: (e: { id: string }) => void): void } } }) =>
            api.events.on('environment.opened', ({ id }) => void heard.push(id))
        }
      },
      ['hoerer'],
      { [extensionHost.cursor.channel]: () => ({ cursor: 'b:3' }), [events.since.channel]: since }
    )
    await vi.waitFor(() => expect(heard).toEqual(['b:4', 'b:5']))
    expect(since).toHaveBeenCalledWith({ cursor: 'b:3' })
    core.send('environment.opened', opened(5))
    core.send('environment.opened', opened(6))
    await vi.waitFor(() => expect(heard).toEqual(['b:4', 'b:5', 'b:6']))
  })

  it('auf ping antwortet er mit alive', async () => {
    const { core, seen } = await hosted({})
    core.send(extensionHost.ping.channel, null)
    await vi.waitFor(() => expect(seen()).toContain('alive'))
  })

  it('endet die Verbindung, gibt er jede Erweiterung frei und nennt den Grund', async () => {
    const deactivate = vi.fn()
    const { seen, core, done } = await hosted({ probe: { deactivate } })
    await vi.waitFor(() => expect(seen()).toContain('enter probe'))
    core.close()
    expect(await done).toBe('closed')
    expect(deactivate).toHaveBeenCalledTimes(1)
  })
})
