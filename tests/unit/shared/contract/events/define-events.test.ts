/**
 * `defineEvents` (architecture/124): Ereignisse aus kurzen Namen mit der Kennung der Erweiterung als Bereich, in
 * derselben Form für eine Kern-Erweiterung (`definePlugin`) und für das Manifest einer Nutzer-Erweiterung.
 */
import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { coreEvent, inGroup } from '@src/shared/contract/events/define'
import { defineEvents } from '@src/shared/contract/events/define-events'
import { manifestEvents } from '@src/shared/extension-api/manifest-events'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import { definePlugin, type EventsOf } from '@src/shared/plugins/define'

const specs = {
  'message-received': {
    summary: 'A message arrived in the inbox.',
    payload: { environment: { type: 'id' }, kind: { type: 'choice', options: ['question', 'note'] } }
  },
  cleared: { summary: 'The inbox is empty.' }
} as const

const plugin = definePlugin({
  id: 'inbox-probe',
  contract: {},
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {},
  events: inGroup('work', defineEvents('inbox-probe', specs))
})

function manifest(): ExtensionManifest {
  const read = readManifest({
    id: 'inbox-probe',
    name: 'Probe',
    version: '0.1.0',
    minAppVersion: '0.1.0',
    events: {
      'message-received': {
        title: 'received',
        payload: { environment: { type: 'id' }, kind: { type: 'choice', options: ['question', 'note'] } }
      },
      cleared: { title: 'cleared' }
    },
    messages: { en: { received: 'A message arrived in the inbox.', cleared: 'The inbox is empty.' } }
  })
  if ('reason' in read) throw new Error(read.issues.join(', '))
  return read.manifest
}

/** Was an einem Eintrag zählt: Name, Satz, Kanal, Arten von Verbindungen und was die Nutzlast annimmt. */
function shape(entry: { name: string; summary: string; channel: string; clients: unknown; payload: v.GenericSchema }) {
  const samples = [
    { environment: '/repo', kind: 'note' },
    { environment: '/repo', kind: 'other' },
    { environment: '', kind: 'note' },
    { environment: 'a\nb', kind: 'note' },
    {},
    { kind: 'note' }
  ]
  return {
    name: entry.name,
    summary: entry.summary,
    channel: entry.channel,
    clients: entry.clients,
    accepts: samples.map((sample) => v.is(entry.payload, sample))
  }
}

describe('defineEvents', () => {
  it('setzt den Namen aus der Kennung und dem kurzen Namen zusammen, in der Folge der Erklärung', () => {
    expect(defineEvents('inbox-probe', specs).map(({ name }) => name)).toEqual([
      'inbox-probe.message-received',
      'inbox-probe.cleared'
    ])
  })

  it('baut Einträge wie coreEvent: eine Kennung ist eine Zeile ohne Steuerzeichen, eine Auswahl nur ihre Wörter', () => {
    const [received] = defineEvents('inbox-probe', specs)
    expect(received?.summary).toBe('A message arrived in the inbox.')
    expect(received?.kind).toBe('event')
    expect(received?.channel).toBe('inbox-probe.message-received')
    expect(shape(received!).accepts).toEqual([true, false, false, false, false, false])
    const plain = coreEvent('inbox-probe.cleared', 'The inbox is empty.', {}, {})
    expect(shape(defineEvents('inbox-probe', specs)[1]!)).toEqual(shape(plain))
  })

  it('eine Kern-Erweiterung und ein Manifest ergeben dieselben Einträge; das Manifest mit ext. vor dem Namen', () => {
    const fromPlugin = (plugin.events ?? []).map(shape)
    const fromManifest = manifestEvents(manifest()).map(shape)
    expect(fromManifest).toEqual(
      fromPlugin.map((entry) => ({
        ...entry,
        name: `ext.${entry.name}`,
        channel: `ext.${entry.channel}`
      }))
    )
  })

  it('Typen: Namen bleiben Literale, die Nutzlast folgt den Feldern', () => {
    expectTypeOf<EventsOf<typeof plugin>['name']>().toEqualTypeOf<
      'inbox-probe.message-received' | 'inbox-probe.cleared'
    >()
    type Received = v.InferOutput<Extract<EventsOf<typeof plugin>, { name: 'inbox-probe.message-received' }>['payload']>
    expectTypeOf<Received>().toEqualTypeOf<{ environment: string; kind: 'question' | 'note' }>()
  })
})
