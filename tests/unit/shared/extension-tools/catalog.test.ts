import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { coreEventNames, coreEvents } from '@src/shared/contract/events'
import { contractManifest } from '@src/shared/contract/manifest'
import { createExtensionApi, type ExtensionApiClient } from '@src/shared/extension-api/client'
import type { ExtensionManifest } from '@src/shared/extension-api/manifest'
import { coreEventCatalog, describeApi, eventDescriptions, ownEventCatalog } from '@src/shared/extension-tools/catalog'
import { JOURNAL_PAGE } from '@src/shared/contract/events/since'
import { eventsSinceInput, SINCE_LIMIT } from '@src/shared/extension-tools/events-since'
import { sinceFits } from '@src/shared/extension-tools/events-since-page'
import { isExtEventName } from '@src/shared/contract/events/extension'
import { corePlugins } from '@src/shared/plugins'

/** Eine API ohne Verbindung: Nur ihre Bereiche und Methoden zählen hier. */
const surface = createExtensionApi(
  {} as ExtensionApiClient,
  { id: 'probe', diagnosticNames: ['refresh'], diagnostic: () => {} },
  () => () => {}
).api

describe('describe_api beschreibt die Fläche für Autoren (erweiterungen/17)', () => {
  const { areas } = describeApi()

  it('nennt jeden Bereich von ExtensionApi mit genau seinen Methoden', () => {
    const expected = Object.entries(surface)
      .filter(([area]) => area !== 'id')
      .map(([area, methods]) => [area, Object.keys(methods as object).toSorted()])
    const described = areas.map(({ area, methods }) => [area, methods.map(({ name }) => name).toSorted()])
    expect(described.toSorted()).toEqual(expected.toSorted())
  })

  it('jede Methode hat Signatur und Gründe, ohne Kanäle des Hosts', () => {
    for (const { methods } of areas)
      for (const { name, signature, reasons } of methods) {
        expect(signature, name).toMatch(new RegExp(`^${name}\\(`))
        expect(new Set(reasons).size, name).toBe(reasons.length)
      }
    const text = JSON.stringify(areas)
    expect(text).not.toMatch(/extension-host\.|extension-api\.|user-extensions\./)
    expect(areas.find(({ area }) => area === 'commands')?.methods[0]?.reasons).toContain('not-allowed')
  })
})

describe('list_events beschreibt jedes Ereignis mit Erweiterung, Schema und Beispiel (architecture/126)', () => {
  const listed = coreEventCatalog()
  const manifest = contractManifest()

  it('je Ereignis des Katalogs: Erweiterung, Name, Satz und Schema der Nutzlast wie im Manifest, dazu das Beispiel', () => {
    expect(listed.map(({ name }) => name)).toEqual(coreEvents.map(({ name }) => name))
    for (const entry of coreEvents) {
      const described = listed.find(({ name }) => name === entry.name)!
      const output = manifest[entry.name]?.output
      expect(described.description, entry.name).toBe(output?.description)
      expect(described.description, entry.name).toBe(entry.summary)
      expect(described.payload, entry.name).toEqual(output?.properties?.['payload'])
      expect(described.payload, entry.name).toMatchObject({ type: 'object' })
      expect(described.example, entry.name).toEqual(entry.example)
      expect(v.is(entry.payload, described.example), entry.name).toBe(true)
    }
  })

  it('der Kern heißt core, jede Kern-Erweiterung nach ihrer id', () => {
    const owners = new Map(listed.map(({ name, extension }) => [name, extension]))
    expect(owners.get('session.ended')).toBe('core')
    expect(owners.get('workflow.task-started')).toBe('core')
    for (const plugin of corePlugins)
      for (const { name } of plugin.events ?? []) expect(owners.get(name), name).toBe(plugin.id)
  })

  it('ein eigenes Ereignis aus einem Manifest nennt seine Erweiterung und hat ein Beispiel aus seinen Feldern', () => {
    const own = ownEventCatalog([
      {
        id: 'zaehler',
        events: {
          gezaehlt: {
            title: 'counted',
            payload: { art: { type: 'choice', options: ['ticket'] }, ziel: { type: 'id' } }
          }
        },
        messages: { en: { counted: 'Counted' } }
      } as unknown as ExtensionManifest
    ])
    expect(own).toEqual([
      expect.objectContaining({
        extension: 'zaehler',
        name: 'ext.zaehler.gezaehlt',
        description: 'Counted',
        example: { art: 'ticket', ziel: 'example-ziel' }
      })
    ])
  })

  it('was das Gateway über die Pipe schickt, behält Erweiterung und Beispiel', () => {
    const read = v.parse(eventDescriptions, listed.slice(0, 2))
    expect(read).toEqual(listed.slice(0, 2))
  })
})

it('events_since nimmt höchstens eine Seite des Journals (architecture/126)', () => {
  expect(SINCE_LIMIT).toBe(JOURNAL_PAGE)
})

it('events_since nimmt jeden Namen des Katalogs und jeden eigenen, den isExtEventName nimmt (architecture/126)', () => {
  expect(v.is(eventsSinceInput, { names: coreEventNames })).toBe(true)
  const own = ['ext.a.b', `ext.${'z'.repeat(64)}.${'x-1'.repeat(21)}`, 'ext.my-ext2.count-9']
  for (const name of own) {
    expect(isExtEventName(name), name).toBe(true)
    expect(v.is(eventsSinceInput, { names: [name] }), name).toBe(true)
  }
  for (const name of ['ext.1a.b', 'Ticket.created', 'ticket', '../x']) {
    expect(v.is(eventsSinceInput, { names: [name] }), name).toBe(false)
  }
  // Der Form nach ein Name des Katalogs, aber keiner: Der Werkzeugsatz weist ihn ab.
  expect(sinceFits({ names: ['ext.a'] })).toBe(false)
  expect(sinceFits({ names: ['ticket.created', 'ext.zaehler.gezaehlt'] })).toBe(true)
})
