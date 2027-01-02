/** Der Eventkatalog (agenten-zugriff/79): vollständig, geordnet, eingrenzbar, und jeder Eintrag ganz aus seiner Definition. */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { areaOf, describeEvent, listEvents, type EventSources } from '@src/shared/contract/events/catalog'
import { EVENT_USES, eventsDescribe, eventsList } from '@src/shared/agent-api/operations/look-up-events'
import { coreEvents, eventOwner } from '@src/shared/contract/events'
import { EVENT_GROUPS } from '@src/shared/agent-api/event-groups'
import { toJson } from '@src/shared/contract/manifest'
import { ownEventPayloadOf } from '@src/shared/extension-api/manifest'
import { coreEventCatalog, ownEventCatalog } from '@src/shared/extension-tools/catalog'
import { eventList } from '@src/shared/workflows/event-list'
import { filterFields } from '@src/shared/workflows/trigger-events'
import { ownEventsManifest } from '@tests/support/own-events-manifest'

const counter = ownEventsManifest('zaehler')
const all: EventSources = { accepts: () => true, manifests: [counter], uses: EVENT_USES }
const flat = (sources: EventSources = all, filter: Parameters<typeof listEvents>[1] = {}) =>
  listEvents(sources, filter).groups.flatMap(({ group, areas }) =>
    areas.flatMap(({ area, events }) => events.map((event) => ({ group, area, ...event })))
  )
const names = (...given: Parameters<typeof flat>) => flat(...given).map(({ name }) => name)

describe('events.list', () => {
  it('nennt jedes Ereignis der Definitionen genau einmal, mit Gruppe, Bereich und Satz', () => {
    const own = ownEventCatalog([counter]).map(({ name }) => name)
    expect(own).toEqual(['ext.zaehler.gezaehlt', 'ext.zaehler.fertig'])
    expect(names().toSorted()).toEqual([...coreEvents.map(({ name }) => name), ...own].toSorted())
    for (const { name, group, summary } of coreEvents)
      expect(flat().find((one) => one.name === name)).toMatchObject({ group, area: name.split('.')[0], summary })
    expect(v.is(eventsList.output, listEvents(all))).toBe(true)
  })

  it('Nutzer-Erweiterungen stehen in `extensions`, sonst nichts', () => {
    expect(flat(all, { group: 'extensions' })).toEqual([
      { group: 'extensions', area: 'ext.zaehler', name: 'ext.zaehler.fertig', summary: 'Done', use: [] },
      { group: 'extensions', area: 'ext.zaehler', name: 'ext.zaehler.gezaehlt', summary: 'Counted', use: [] }
    ])
    expect(coreEvents.filter(({ group }) => (group as string) === 'extensions')).toEqual([])
  })

  it('ein Ereignis einer Erweiterung, die nicht läuft, fehlt', () => {
    const off: EventSources = { accepts: ({ name }) => eventOwner(name) !== 'canvas', manifests: [], uses: EVENT_USES }
    expect(names(off)).not.toContain('canvas.saved')
    expect(names(off)).toHaveLength(coreEvents.length - 1)
    expect(describeEvent(off, 'canvas.saved')).toBeUndefined()
    expect(describeEvent(off, 'ext.zaehler.gezaehlt')).toBeUndefined()
  })

  it('steht fest in der Folge Gruppe, Bereich, Name, gleich in welcher Folge die Quellen kommen', () => {
    const listed = flat()
    const key = ({ group, area, name }: (typeof listed)[number]) => [EVENT_GROUPS.indexOf(group), area, name].join(' ')
    expect(listed.map(key)).toEqual(listed.map(key).toSorted())
    expect(listEvents(all).groups.map(({ group }) => group)).toEqual(EVENT_GROUPS)
    const other = ownEventsManifest('andere')
    expect(names({ ...all, manifests: [counter, other] })).toEqual(names({ ...all, manifests: [other, counter] }))
  })

  it('Gruppe, Bereich, Verwendung und Suchwort grenzen ein, auch zusammen', () => {
    expect(new Set(flat(all, { group: 'work' }).map(({ area }) => area))).toEqual(
      new Set(['canvas', 'epic', 'feature', 'inbox', 'ticket'])
    )
    expect(names(all, { area: 'routine' })).toEqual(['routine.completed'])
    expect(names(all, { area: 'ext.zaehler' })).toHaveLength(2)
    expect(flat(all, { use: 'subscribe' }).every(({ use }) => use.includes('subscribe'))).toBe(true)
    expect(names(all, { use: 'subscribe' })).not.toContain('access.granted')
    expect(names(all, { query: 'BOARD column' })).toEqual(['ticket.moved'])
    expect(names(all, { query: 'board', group: 'code' })).toEqual([])
    expect(listEvents(all, { area: 'gibt-es-nicht' })).toEqual({ groups: [] })
  })

  it('ist ohne Filter kürzer als die Antwort von autopilots.events', () => {
    const sources: EventSources = { accepts: () => true, manifests: [], uses: EVENT_USES }
    const [now, before] = [listEvents(sources), eventList(() => true)].map((value) => JSON.stringify(value).length)
    expect(now).toBeLessThan(before!)
  })
})

describe('events.describe', () => {
  /** Das Schema, mit dem der Kern dieses Ereignis prüft. */
  const schemaOf = (name: string): v.GenericSchema => {
    const entry = coreEvents.find((one) => one.name === name)
    return entry?.payload ?? ownEventPayloadOf(counter.events[name.split('.')[2]!]!)
  }

  it.each(names())('%s: Schema, passendes Beispiel, Besitzer und Filterfelder', (name) => {
    const found = describeEvent(all, name)!
    expect(v.safeParse(eventsDescribe.output, found).issues).toBeUndefined()
    const listed = [...coreEventCatalog(), ...ownEventCatalog([counter])].find((one) => one.name === name)!
    // Dasselbe, was `list_events` nennt: Es gibt eine Quelle.
    expect(found).toMatchObject({ owner: listed.extension, summary: listed.description, example: listed.example })
    const bare = ({ $schema: _, ...rest }: ReturnType<typeof toJson>) => rest
    expect(found.payload).toEqual(bare(listed.payload))
    expect(found.payload).toEqual(bare(toJson(schemaOf(name))))
    expect(v.safeParse(schemaOf(name), found.example).issues).toBeUndefined()
    expect(found.area).toBe(areaOf(name))
    const fields = found.fields.map((field) => field.name)
    if (!name.startsWith('ext.')) expect(fields).toEqual(filterFields(name).map((field) => field.name))
    expect(Object.keys(found.payload['properties'] as object)).toEqual(expect.arrayContaining(fields))
  })

  it('nennt zu einem Filterfeld die möglichen Werte oder woher das Projekt sie kennt', () => {
    expect(describeEvent(all, 'ticket.moved')?.fields).toContainEqual({ name: 'to', valuesFrom: 'columns' })
    expect(describeEvent(all, 'workflow.activation-changed')?.fields).toContainEqual({
      name: 'state',
      values: ['active', 'paused', 'off']
    })
    expect(describeEvent(all, 'ext.zaehler.gezaehlt')).toMatchObject({
      owner: 'zaehler',
      fields: [{ name: 'art', values: ['ticket', 'datei'] }, { name: 'ziel' }]
    })
  })

  it('ein unbekannter Name ergibt nichts', () => {
    for (const name of ['ticket', 'ticket.', 'gibt.es-nicht', 'ext.zaehler.fehlt', '__proto__'])
      expect(describeEvent(all, name)).toBeUndefined()
  })
})
