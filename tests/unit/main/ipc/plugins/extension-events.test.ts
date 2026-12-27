/**
 * Eigene Ereignisse der Erweiterungen im Kern (erweiterungen/16, Q32, ADR 0027): Der Kern nimmt ein Ereignis
 * `ext.<id>.*` nur von der Erweiterung `<id>`, nur wenn sie für den Absender läuft, nur wenn ihr Manifest es erklärt
 * und die Nutzlast zum Schema passt. Dann vergibt der Sink `id` und `at` und schreibt ins Journal. Was eine
 * Erweiterung nicht mehr erklärt (abgeschaltet, entfernt, anderes Schema), gehört nicht mehr zum Katalog: `accepts`
 * lässt es beim Nachlesen aus.
 */
import { describe, expect, it, vi } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import { createExtensionEvents } from '@src/main/ipc/plugins/extension-events'
import type { Connection } from '@src/main/ports/connection'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'

function manifest(id: string, events: Record<string, unknown> = {}): ExtensionManifest {
  const read = readManifest({
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    events,
    messages: { en: { counted: 'Counted' } }
  })
  if ('reason' in read) throw new Error(read.issues.join(', '))
  return read.manifest
}

const zaehler = manifest('zaehler', {
  gezaehlt: {
    title: 'counted',
    payload: { ticket: { type: 'id' }, art: { type: 'choice', options: ['offen', 'alle'] } }
  }
})

/** Der Kern mit einem Sink, der aufzeichnet; `running` sind die laufenden Erweiterungen je Absender. */
function setup(running: (sender: Connection, id: string) => ExtensionManifest | undefined = () => zaehler) {
  const sink = recordingEvents('b')
  const catalog = createExtensionEvents({
    running: (id) => (id === zaehler.id ? zaehler : undefined),
    runningFor: async (sender, id) => {
      const manifest = running(sender, id)
      return manifest && { manifest, origin: { version: 1, environment: null } }
    },
    sink
  })
  return { catalog, sink }
}

const host = fakeConnection('extension-host-1', 'extension-host')
const payload = { ticket: '.scratch/a/issues/01.md', art: 'offen' }

describe('Senden eigener Ereignisse (erweiterungen/16, Q32)', () => {
  it('nimmt ein erklärtes Ereignis mit passender Nutzlast: Der Sink vergibt die id', async () => {
    const { catalog, sink } = setup()

    expect(await catalog.publish(host, { extension: 'zaehler', name: 'ext.zaehler.gezaehlt', payload })).toEqual({
      id: 'b:1'
    })
    expect(sink.names()).toEqual(['ext.zaehler.gezaehlt'])
    expectEvent(sink, 'ext.zaehler.gezaehlt', payload)
  })

  it.each([
    ['ein Ereignis des Kerns', 'ticket.moved'],
    ['ein Ereignis einer fremden Kennung', 'ext.andere.gezaehlt'],
    ['ein Name ohne Ereignis', 'ext.zaehler']
  ])('verweigert %s mit not-own', async (_case, name) => {
    const { catalog, sink } = setup()

    expect(await catalog.publish(host, { extension: 'zaehler', name, payload })).toEqual({ reason: 'not-own' })
    expect(sink.events).toEqual([])
  })

  it('verweigert ein Ereignis, das das Manifest nicht erklärt, und eine Nutzlast, die nicht passt', async () => {
    const { catalog, sink } = setup()

    expect(await catalog.publish(host, { extension: 'zaehler', name: 'ext.zaehler.geleert', payload: {} })).toEqual({
      reason: 'unknown-event'
    })
    for (const wrong of [{ ...payload, art: 'manche' }, { ticket: 'x' }, { ...payload, text: 'Inhalt' }, 'x'])
      expect(
        await catalog.publish(host, { extension: 'zaehler', name: 'ext.zaehler.gezaehlt', payload: wrong })
      ).toEqual({ reason: 'invalid-payload' })
    expect(sink.events).toEqual([])
  })

  it('verweigert, wenn die Erweiterung für den Absender nicht läuft (aus, fehlgeschlagen, anderer Ordner)', async () => {
    const running = vi.fn((sender: Connection) => (sender.kind === 'window' ? undefined : zaehler))
    const { catalog, sink } = setup(running)
    const window = fakePage(1)

    expect(await catalog.publish(window, { extension: 'zaehler', name: 'ext.zaehler.gezaehlt', payload })).toEqual({
      reason: 'not-running'
    })
    expect(running).toHaveBeenCalledWith(window, 'zaehler')
    expect(sink.events).toEqual([])
  })
})

describe('Katalog beim Nachlesen: accepts', () => {
  const event = (name: string, body: unknown): CoreEvent => ({
    name,
    id: eventIdOf('b', 1),
    at: 1,
    origin: { version: 1, environment: null },
    payload: body
  })

  it('Ereignisse des Kerns gehören immer dazu', () => {
    expect(setup().catalog.accepts(event('session.ended', { sessionId: 's', kind: 'cli' }))).toBe(true)
  })

  it('ein eigenes Ereignis nur, solange eine laufende Erweiterung es mit diesem Schema erklärt', () => {
    const { catalog } = setup()

    expect(catalog.accepts(event('ext.zaehler.gezaehlt', payload))).toBe(true)
    expect(catalog.accepts(event('ext.zaehler.gezaehlt', { ticket: 'x', art: 'anders' }))).toBe(false)
    expect(catalog.accepts(event('ext.zaehler.geleert', {}))).toBe(false)
    expect(catalog.accepts(event('ext.entfernt.gezaehlt', payload))).toBe(false)
  })
})
