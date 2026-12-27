import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * Ereignisse der Kern-Erweiterungen im Kern (architecture/123, ADR 0033): Die Probe `probe` steht mit ihrem Ereignis
 * `probe.done` in der Liste der Kern-Erweiterungen. Gezeigt wird, wer es senden darf (nur ihr Haupt-Teil, nur ihre
 * eigenen, nur solange sie läuft), dass der Kern seine eigenen nicht über diesen Weg und fremde nicht über `publish`
 * nimmt, und wie Abo und Nachlesen eine abgeschaltete behandeln.
 */
import type * as v from 'valibot'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { kernelEvents, type CoreEvent, type KernelEventName } from '@src/shared/contract/events'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin, type PluginScope } from '@src/main/ipc/plugins/define'
import { pluginEventCatalog, publishPluginEvent } from '@src/main/ipc/plugins/plugin-events'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createEventSink } from '@src/main/page/event-sink'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { eventProbe } from '@tests/support/event-probe'
import { routeHarness } from '@tests/support/route-harness'

vi.mock('@src/shared/plugins', async () => (await import('@tests/support/event-probe')).withEventProbe())

const environment = '/repo' as never
const done = { environment, result: 'passed' as const }

/** Ein Sink mit Startkennung `b`, der festhält, was er weitergab, und was er ins Protokoll schrieb. */
function sink() {
  const delivered: CoreEvent[] = []
  const log = vi.fn()
  const events = createEventSink({
    boot: 'b',
    now: () => 7,
    outlets: [{ deliver: (event) => delivered.push(event) }],
    log
  })
  return { events, delivered, log }
}

describe('Senden: nur eigene Ereignisse aus dem Haupt-Teil (publishPluginEvent)', () => {
  it('ein erklärtes Ereignis der eigenen Erweiterung geht hinaus, mit id und at vom Sink', () => {
    const { events, delivered } = sink()
    expect(publishPluginEvent(events, 'probe', 'probe.done', done)).toEqual({ id: 'b:1' })
    expect(delivered).toEqual([{ name: 'probe.done', id: 'b:1', at: 7, payload: done }])
  })

  it('ein Ereignis einer anderen Erweiterung oder des Kerns: not-own, nichts geht hinaus', () => {
    const { events, delivered } = sink()
    expect(publishPluginEvent(events, 'inbox', 'probe.done', done)).toEqual({ reason: 'not-own' })
    expect(publishPluginEvent(events, 'probe', 'canvas.x', {})).toEqual({ reason: 'not-own' })
    expect(publishPluginEvent(events, 'probe', 'session.ended', { sessionId: 's' })).toEqual({ reason: 'not-own' })
    expect(publishPluginEvent(events, 'session', 'session.ended', { sessionId: 's' })).toEqual({ reason: 'not-own' })
    expect(delivered).toEqual([])
  })

  it('ein Name unter der eigenen id, den `events` nicht erklärt: unknown-event', () => {
    const { events, delivered } = sink()
    expect(publishPluginEvent(events, 'probe', 'probe.other', {})).toEqual({ reason: 'unknown-event' })
    expect(delivered).toEqual([])
  })

  it('nimmt der Sink die Nutzlast nicht: invalid-payload', () => {
    expect(publishPluginEvent({ publishPlugin: () => undefined }, 'probe', 'probe.done', done)).toEqual({
      reason: 'invalid-payload'
    })
  })
})

describe('Der Sink trennt Kern und Kern-Erweiterungen', () => {
  it('publish nimmt nur Ereignisse des Kerns; eines einer Kern-Erweiterung geht nicht hinaus und steht im Protokoll', () => {
    const { events, delivered, log } = sink()
    events.publish('probe.done' as never, done as never)
    expect(delivered).toEqual([])
    expect(log).toHaveBeenCalledWith('Ereignis melden', new Error('not-kernel:probe.done'))
    events.publish('session.ended', { sessionId: 's' as never, kind: 'cli' })
    expect(delivered.map(({ name }) => name)).toEqual(['session.ended'])
  })

  it('publishPlugin nimmt kein Ereignis des Kerns und keinen unbekannten Namen', () => {
    const { events, delivered } = sink()
    expect(events.publishPlugin('session.ended', { sessionId: 's' })).toBeUndefined()
    expect(events.publishPlugin('probe.other', {})).toBeUndefined()
    expect(delivered).toEqual([])
  })
})

describe('Haupt-Teil: PluginScope.publish mit dem Schalter der Liste', () => {
  const log = { error: vi.fn(), info: vi.fn() }

  function started(withSink = true) {
    const { events, delivered } = sink()
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    let scope: PluginScope<typeof eventProbe> | undefined
    const probeMain = defineMainPlugin(eventProbe, {
      provides: (own) => {
        scope = own
      },
      routes: () => ({}),
      contributes: { environmentOpened: () => ({ dispose: () => undefined }) }
    })
    const contributions = createPluginContributions(log)
    let switched = { running: (_id: string) => false, dispose: () => {} }
    routeHarness<Page>((router) => {
      switched = switchMainPlugins([probeMain], router, {}, log, {
        settings,
        contributions,
        events: withSink ? events : undefined
      })
    })
    // Ein Kern-Teil startet beim ersten Gebrauch (erweiterungen/19): hier mit einem offenen Ordner (`environmentOpened`).
    contributions.environmentOpened(environment)
    return { publish: () => scope!.publish('probe.done', done), delivered, settings, switched }
  }

  it('meldet, solange sie läuft; abgeschaltet nichts mehr (not-running), eingeschaltet wieder', () => {
    const { publish, delivered, settings, switched } = started()
    expect(switched.running('probe')).toBe(true)
    expect(publish()).toEqual({ id: 'b:1' })

    const before = publish
    settings.set('pluginSwitches', { probe: 'off' })
    expect(switched.running('probe')).toBe(false)
    expect(before()).toEqual({ reason: 'not-running' })
    expect(delivered.map(({ id }) => id)).toEqual(['b:1'])

    settings.set('pluginSwitches', {})
    expect(switched.running('probe')).toBe(true)
    expect(publish()).toEqual({ id: 'b:2' })
  })

  it('ohne Sink im Zusammenbau meldet sie nichts', () => {
    const { publish, delivered } = started(false)
    expect(publish()).toEqual({ reason: 'not-running' })
    expect(delivered).toEqual([])
  })

  it('der Typ kennt nur die eigenen Ereignisse und ihre Nutzlast', () => {
    const typed = (scope: PluginScope<typeof eventProbe>) => {
      // @ts-expect-error: kein Ereignis der Probe
      scope.publish('canvas.x', {})
      // @ts-expect-error: ein Ereignis des Kerns
      scope.publish('session.ended', { sessionId: 's' })
      // @ts-expect-error: Wort außerhalb der Auswahl
      scope.publish('probe.done', { environment, result: 'maybe' })
      return scope.publish('probe.done', done)
    }
    expect(typed).toBeTypeOf('function')
  })
})

describe('Statische Typen des Katalogs mit einer Kern-Erweiterung, die meldet', () => {
  it('dieselbe Vereinigung wie `coreEvents` kennt Namen und Nutzlast der Probe', () => {
    // Wie `coreEvents` in `src/shared/contract/events/index.ts`, mit der Probe statt `corePlugins`.
    const catalog = [...kernelEvents, ...[eventProbe].flatMap((plugin) => plugin.events ?? [])]
    type Entry = (typeof catalog)[number]
    expectTypeOf<Entry['name']>().toEqualTypeOf<KernelEventName | 'probe.done'>()
    expectTypeOf<v.InferOutput<Extract<Entry, { name: 'probe.done' }>['payload']>['result']>().toEqualTypeOf<
      'passed' | 'failed'
    >()
    expect(catalog.map(({ name }) => name)).toContain('probe.done')
  })
})

describe('Katalog zur Laufzeit: Abo und Nachlesen (pluginEventCatalog)', () => {
  const off = pluginEventCatalog(() => false)
  const on = pluginEventCatalog((id) => id === 'probe')

  it('ein Ereignis einer Kern-Erweiterung, die nicht läuft: Abo mit Grund, im Journal übersprungen', () => {
    expect(off.refusal('probe.done')).toBe('not-running')
    expect(off.accepts({ name: 'probe.done' })).toBe(false)
  })

  it('läuft sie, gehört es dazu', () => {
    expect(on.refusal('probe.done')).toBeUndefined()
    expect(on.accepts({ name: 'probe.done' })).toBe(true)
  })

  it('die Ereignisse des Kerns und eigene der Nutzer-Erweiterungen berührt er nicht', () => {
    for (const name of ['session.ended', 'extension.disabled', 'ext.zaehler.gezaehlt']) {
      expect(off.refusal(name)).toBeUndefined()
      expect(off.accepts({ name })).toBe(true)
    }
  })
})
