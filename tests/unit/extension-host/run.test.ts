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
import type { ExtensionContext } from '@src/shared/extension-api/api'
import { runHost } from '@src/extension-host/run'
import { HOST_ACTIVATE_MS } from '@src/shared/extension-api/host-process'
import { fakeCore } from '@tests/connection-ipc/fake-core'
import { channelMain } from '@tests/connection-ipc/node-port'

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

const manifest = (id: string, uses: string[] = [], activation: string[] = []) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  uses,
  activation: { events: activation },
  diagnostics: ['refresh'],
  // Ein Statuswort für `api.status.set` (erweiterungen/28).
  contributes: { status: { words: ['counted'] } },
  messages: { en: { counted: 'counted' } }
})
const count = { name: 'zaehlen', input: v.object({ von: v.number() }), output: v.number() }

/**
 * Kern und Host über einen echten Port: `seen` hält, was der Host dem Kern sagt; `nutzer>basis` nutzt `basis`,
 * `hoerer@environment.opened` startet mit diesem Ereignis, `erste!` schickt der Kern mit `start` (erweiterungen/19).
 */
async function hosted(
  modules: Record<string, unknown>,
  parts = Object.keys(modules),
  answers: Readonly<Record<string, (input: unknown) => unknown>> = {}
) {
  // Bereitgelegt hat er alle, wenn er nach dem Cursor fragt (nach `parts`); erst dann hören die Auslöser.
  let prepared = false
  const cursor = answers[extensionHost.cursor.channel] ?? (() => ({}))
  const { port1, port2 } = channelMain()
  cleanups.push(() => (port1.close(), port2.close()))
  const core = fakeCore(portStream(port1), {
    [extensionHost.parts.channel]: () =>
      parts.map((given) => {
        const start = given.endsWith('!')
        const spec = start ? given.slice(0, -1) : given
        const [head = spec, on = ''] = spec.split('@')
        const [key = head, uses = ''] = head.split('>')
        const list = (text: string) => (text ? text.split(',') : [])
        return { key, manifest: manifest(key.split('.')[0] ?? key, list(uses), list(on)), code: key, start }
      }),
    // Der Kern abonniert jeden Namen (architecture/123: eine Anfrage mit `refused`).
    [events.subscribe.channel]: () => ({ refused: [] }),
    ...answers,
    [extensionHost.cursor.channel]: (input) => ((prepared = true), cursor(input))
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
  /** Ruft den eigenen Vertrag von `key`: Der erste Aufruf startet sie. */
  const call = (id: number, key: string) =>
    core.send(extensionHost.called.channel, { call: id, key, name: 'zaehlen', input: { von: 1 } })
  const ready = () => vi.waitFor(() => expect(prepared).toBe(true))
  return { seen, replies: () => said(extensionHost.reply.channel), core, done, call, ready }
}

describe('Erweiterungs-Host nach dem Verbinden (erweiterungen/12)', () => {
  it('ohne Auslöser startet keiner; der erste Aufruf startet ihn, vorher sagt er, wem ein Absturz gälte (erweiterungen/19)', async () => {
    const order: string[] = []
    const { seen, call, replies } = await hosted(
      {
        erste: { activate: () => void order.push('erste') },
        zweite: { activate: () => void order.push('zweite') }
      },
      ['erste', 'kaputt', 'zweite']
    )
    expect(order).toEqual([])
    expect(seen()).toEqual([])
    // Einer nach dem anderen: So ist die Folge dessen, was der Host sagt, fest.
    call(1, 'zweite')
    await vi.waitFor(() => expect(replies()).toHaveLength(1))
    call(2, 'kaputt')
    await vi.waitFor(() => expect(replies()).toHaveLength(2))
    call(3, 'zweite')
    await vi.waitFor(() => expect(replies()).toHaveLength(3))
    expect(order).toEqual(['zweite'])
    // Je Aufruf vor dem Handler ein `enter`; vor `activate` eines; `kaputt` lädt nicht und startet nur einmal.
    await vi.waitFor(() =>
      expect(seen()).toEqual(['enter zweite', 'enter zweite', 'enter kaputt', 'load-failed kaputt', 'enter zweite'])
    )
  })

  it('was der Kern mit start schickt, startet gleich, der Reihe nach; vor ihrem Code sagt er, wem ein Absturz gälte', async () => {
    const order: string[] = []
    const { seen, ready } = await hosted(
      {
        erste: { activate: () => void order.push('erste') },
        zweite: { activate: () => void order.push('zweite') },
        spaeter: { activate: () => void order.push('spaeter') }
      },
      ['erste!', 'kaputt!', 'zweite!', 'spaeter']
    )
    await vi.waitFor(() => expect(order).toEqual(['erste', 'zweite']))
    await vi.waitFor(() =>
      expect(seen()).toEqual(['enter erste', 'enter kaputt', 'load-failed kaputt', 'enter zweite'])
    )
    // Nach den gleich zu startenden fragt er nach dem Cursor; `spaeter` ohne `start` hat bis dahin nicht begonnen.
    await ready()
    await new Promise((done) => setTimeout(done, 50))
    expect(order).toEqual(['erste', 'zweite'])
    expect(seen()).not.toContain('enter spaeter')
  })

  it('lädt eine Voraussetzung nicht, startet nicht, wer sie braucht (Q22); die übrigen starten weiter', async () => {
    const started: string[] = []
    const { seen, call, replies } = await hosted(
      {
        nutzer: { activate: () => void started.push('nutzer') },
        allein: { activate: () => void started.push('allein') }
      },
      ['basis', 'nutzer>basis', 'allein']
    )
    call(1, 'nutzer')
    await vi.waitFor(() => expect(replies()).toEqual([{ call: 1, answer: { reason: 'not-running' } }]))
    call(2, 'allein')
    await vi.waitFor(() => expect(started).toEqual(['allein']))
    // Was der Host sagt, kommt über den Port: erst abwarten.
    await vi.waitFor(() => expect(seen()).toEqual(['enter basis', 'load-failed basis', 'enter allein', 'enter allein']))
  })

  it(`hängt activate länger als ${HOST_ACTIVATE_MS} ms, ist sie load-failed, und die übrigen starten`, async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    try {
      const deactivate = vi.fn()
      const later = vi.fn()
      let resume!: () => void
      const waiting = new Promise<void>((resolve) => (resume = resolve))
      const activate = async ({ api }: ExtensionContext) => {
        await waiting
        api.files.poll('', 'probe', vi.fn())
      }
      const { seen, call, core } = await hosted({ haengt: { activate, deactivate }, danach: { activate: later } }, [
        'haengt',
        'danach'
      ])
      call(1, 'haengt')
      await vi.waitFor(() => expect(seen()).toEqual(['enter haengt']))
      await vi.advanceTimersByTimeAsync(HOST_ACTIVATE_MS)
      await vi.waitFor(() => expect(seen()).toEqual(['enter haengt', 'load-failed haengt']))
      resume()
      await vi.waitFor(() => expect(deactivate).toHaveBeenCalledOnce())
      // Auch eine verspätete Anmeldung darf keinen Timer hinterlassen.
      expect(vi.getTimerCount()).toBe(0)
      call(2, 'danach')
      await vi.waitFor(() => expect(later).toHaveBeenCalledOnce())
      // `danach`: einmal vor `activate`, einmal vor dem Handler des Aufrufs.
      await vi.waitFor(() =>
        expect(seen()).toEqual(['enter haengt', 'load-failed haengt', 'enter danach', 'enter danach'])
      )
      expect(core.messages.filter((m) => m.channel === extensionHost.activated.channel).map((m) => m.input)).toEqual([
        { key: 'danach' }
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('ein Aufruf des eigenen Vertrags geht an den Handler, geprüft mit den Schemas der Erweiterung', async () => {
    const handlers = { zaehlen: vi.fn(({ von }: { von: number }) => von + 1) }
    const { replies, core, seen } = await hosted({ zaehler: { contract: [count], handlers } })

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
    // Einmal vor `activate`, je Aufruf an `zaehler` einmal vor dem Handler; `fremd` läuft nicht.
    await vi.waitFor(() => expect(seen()).toEqual(['enter zaehler', 'enter zaehler', 'enter zaehler']))
  })

  it('ein Ereignis aus activation.events startet sie, und ihr Handler bekommt genau dieses (erweiterungen/19)', async () => {
    const heard = vi.fn()
    const { core, seen, ready } = await hosted(
      {
        hoerer: {
          activate: ({ api }: { api: { events: { on(n: string, h: (e: unknown) => void): void } } }) =>
            api.events.on('environment.opened', heard)
        },
        andere: {}
      },
      ['hoerer@environment.opened', 'andere']
    )
    await ready()
    expect(seen()).toEqual([])
    const event = { name: 'environment.opened', id: 'b:1', at: 1, payload: { environment: '/projekt' } }
    core.send('environment.opened', event)
    await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce())
    expect(heard).toHaveBeenCalledWith(expect.objectContaining({ id: 'b:1' }))
    // Vor `activate` und vor dem Handler sagt er, wem ein Absturz gälte; `andere` startet nie.
    await vi.waitFor(() => expect(seen()).toEqual(['enter hoerer', 'enter hoerer']))
    core.send('environment.opened', { ...event, id: 'b:2' })
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2))
  })

  it('geht ein Ordner auf, während der Host die Teile holt, startet die Erweiterung trotzdem (erweiterungen/102)', async () => {
    const activate = vi.fn()
    let subscribed = ''
    const opened = { name: 'environment.opened', id: 'b:1', at: 1, payload: { environment: '/projekt' } }
    const { core, ready } = await hosted({ hoerer: { activate } }, [], {
      [events.subscribe.channel]: (input) => ((subscribed += JSON.stringify(input)), { refused: [] }),
      [extensionHost.parts.channel]: () => {
        // Noch ohne Ordner entschieden (`start: false`), gleich danach geht er auf. Der Kern schickt nur Abonniertes.
        if (subscribed.includes(opened.name)) queueMicrotask(() => core.send(opened.name, opened))
        const start = false
        return [{ key: 'hoerer', manifest: manifest('hoerer', [], [opened.name]), code: 'hoerer', start }]
      }
    })
    await ready()
    await vi.waitFor(() => expect(activate).toHaveBeenCalledOnce())
  })

  it.each(['b:1', null])(
    'puffert Live-Eingang bereits beim Aktivieren und leert ihn einmal, Cursor %s',
    async (cursor) => {
      const live = { name: 'environment.opened', id: 'b:2', at: 2, payload: { environment: '/p' } }
      const heard: string[] = []
      let resume!: () => void
      const waiting = new Promise<void>((resolve) => {
        resume = resolve
      })
      const { core, seen } = await hosted(
        {
          hoerer: {
            activate: ({ api }: { api: { events: { on(n: string, h: (e: { id: string }) => void): void } } }) =>
              api.events.on('environment.opened', ({ id }) => void heard.push(id))
          },
          zweite: { activate: () => waiting }
        },
        ['hoerer!', 'zweite!'],
        {
          [extensionHost.cursor.channel]: () => ({ cursor }),
          [events.since.channel]: () => ({ events: [live], more: false })
        }
      )
      await vi.waitFor(() => expect(seen()).toContain('enter zweite'))
      core.send(live.name, live)
      await vi.waitFor(() => expect(core.messages.some((m) => m.channel === events.ack.channel)).toBe(true))
      expect(heard).toEqual([])
      resume()
      await vi.waitFor(() => expect(heard).toEqual(['b:2']))
      core.send(live.name, { ...live, id: 'b:3' })
      await vi.waitFor(() => expect(heard).toEqual(['b:2', 'b:3']))
    }
  )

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
      ['hoerer@environment.opened'],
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

  it('nach slow-consumer: was gleich startet (start), bekommt die Lücke auch für Ereignisse ohne Auslöser (erweiterungen/19)', async () => {
    const changed = (n: number) => ({ name: 'files.changed', id: `b:${n}`, at: n, payload: { environment: '/p' } })
    const heard: string[] = []
    let registered = () => {}
    const listening = new Promise<void>((done) => (registered = done))
    const { core } = await hosted(
      {
        hoerer: {
          activate: async ({ api }: { api: { events: { on(n: string, h: (e: { id: string }) => void): void } } }) => {
            api.events.on('files.changed', ({ id }) => void heard.push(id))
            registered()
            // Ein `activate`, das dauert: Das Nachlesen wartet trotzdem auf sie.
            await new Promise((done) => setTimeout(done, 50))
          }
        }
      },
      ['hoerer!'],
      {
        [extensionHost.cursor.channel]: () => ({ cursor: 'b:3' }),
        [events.since.channel]: () => ({ events: [changed(4), changed(5)] })
      }
    )
    // Live während `activate`: Das Nachlesen bringt b:4 auch; der Handler bekommt es genau einmal.
    await listening
    core.send('files.changed', changed(4))
    await vi.waitFor(() => expect(heard).toEqual(['b:4', 'b:5']))
    await new Promise((done) => setTimeout(done, 100))
    expect(heard).toEqual(['b:4', 'b:5'])
    core.send('files.changed', changed(6))
    await vi.waitFor(() => expect(heard).toEqual(['b:4', 'b:5', 'b:6']))
  })

  it('räumt bei Startfehler und Trennung während des Starts Beiträge, Abos und Timer auf', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    try {
      const released = vi.fn()
      const heard = vi.fn()
      const later = vi.fn()
      function register({ api, own }: ExtensionContext) {
        own(released)
        api.events.on('environment.opened', heard)
        api.files.poll('', 'probe', vi.fn())
      }
      const { core, seen, done } = await hosted(
        {
          kaputt: {
            activate(context: ExtensionContext) {
              register(context)
              throw new Error('kaputt')
            }
          },
          wartet: {
            activate(context: ExtensionContext) {
              register(context)
              return new Promise(() => {})
            }
          },
          danach: { activate: later }
        },
        ['kaputt!', 'wartet!', 'danach!']
      )
      await vi.waitFor(() => expect(seen()).toContain('enter wartet'))
      expect(released).toHaveBeenCalledOnce()
      // Nur der zweite Teil hat noch einen Poll-Timer und seine Startfrist.
      expect(vi.getTimerCount()).toBe(2)
      core.send('environment.opened', { name: 'environment.opened', id: 'b:1', at: 1, payload: { environment: '/p' } })
      await vi.waitFor(() => expect(core.messages.some((m) => m.channel === events.ack.channel)).toBe(true))
      core.close()
      await vi.waitFor(() => expect(released).toHaveBeenCalledTimes(2))
      expect(await done).toBe('closed')
      expect(vi.getTimerCount()).toBe(0)
      expect(heard).not.toHaveBeenCalled()
      expect(later).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet die Verbindung, gibt er jede Erweiterung frei und nennt den Grund', async () => {
    const deactivate = vi.fn()
    const { seen, core, done, call } = await hosted({ probe: { deactivate } })
    call(1, 'probe')
    await vi.waitFor(() => expect(seen()).toContain('enter probe'))
    core.close()
    expect(await done).toBe('closed')
    expect(deactivate).toHaveBeenCalledTimes(1)
  })

  it('meldet nur deklarierte Messungen und schließt eine Spanne genau einmal', async () => {
    const activate = ({ api }: { api: import('@src/shared/extension-api/api').ExtensionApi }) => {
      api.diagnostics?.start('unbekannt')
      const end = api.diagnostics?.start('refresh')
      end?.('ok')
      end?.('failed')
    }
    const { core, call } = await hosted({ probe: { activate, contract: [count], handlers: { zaehlen: () => 1 } } })
    call(1, 'probe')
    await vi.waitFor(() =>
      expect(core.messages.filter((m) => m.channel === extensionHost.diagnostic.channel).map((m) => m.input)).toEqual([
        { key: 'probe', event: { phase: 'begin', span: 1, operation: 'refresh' } },
        { key: 'probe', event: { phase: 'end', span: 1, outcome: 'ok' } }
      ])
    )
  })

  it('api.status.set geht als extension-host.status mit der Instanz an den Kern (erweiterungen/28)', async () => {
    const results: unknown[] = []
    const activate = vi.fn(async ({ api }: { api: { status: { set(word?: string): Promise<unknown> } } }) => {
      results.push(await api.status.set('counted'), await api.status.set('fremd'), await api.status.set(undefined))
    })
    const { core, call } = await hosted({ zaehler: { activate, contract: [count], handlers: { zaehlen: () => 1 } } })
    call(1, 'zaehler')
    await vi.waitFor(() => expect(results).toHaveLength(3))
    expect(results).toEqual([{ set: true }, { reason: 'unknown-word' }, { set: true }])
    const said = core.messages
      .filter(({ channel }) => channel === extensionHost.status.channel)
      .map(({ input }) => input)
    expect(said).toEqual([
      { key: 'zaehler', word: 'counted' },
      { key: 'zaehler', word: null }
    ])
  })
})
