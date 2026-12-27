/** Der Abruf des Backlogs (azure-devops/03) mit Dateien im Speicher und einem Port, der ein Projekt nachstellt. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import {
  agile,
  complete,
  held,
  itemOf,
  nord,
  open,
  own,
  pathOf,
  range,
  root,
  setUp,
  type Setting
} from './backlog.testutil'

// 2.000 Dateien im Speicher brauchen unter Last mehr als die Vorgabe.
vi.setConfig({ testTimeout: 30_000 })

describe('Abrufen', () => {
  it('legt 450 offene Work Items aus zwei Prozessen als Dateien ab, in Paketen zu höchstens 200', async () => {
    const mixed = range(460).map((id) => {
      if (id > 450) return itemOf(id, id % 2 ? { state: 'Closed' } : { type: 'Fehler', state: 'Fertig' })
      if (id % 3 === 0) return itemOf(id, { type: 'Anforderung', state: 'Fertig' })
      return itemOf(id, { state: id % 3 === 1 ? 'New' : 'Resolved' })
    })
    const { azure, fetch, contents, text, backlog, announce } = await setUp(mixed, [...agile, ...own])
    expect(await fetch()).toEqual(complete)
    expect(contents().size).toBe(450)
    expect(azure.workItems.mock.calls.map(([, ids]) => ids.length)).toEqual([200, 200, 50])
    expect(text(3)).toContain('state: Fertig\ncategory: InProgress\n')
    expect(announce.mock.calls.map(([, state]) => state.running)).toEqual([
      { done: 0 },
      { done: 0, total: 450 },
      { done: 200, total: 450 },
      { done: 400, total: 450 },
      { done: 450, total: 450 },
      undefined
    ])
    expect(await backlog.state(root)).toEqual({ items: 450, edited: 0, fetched: { at: 1_000, incomplete: false } })
  })

  it('schreibt keine Datei für ein Work Item, das seit der Abfrage erledigt ist', async () => {
    const { azure, fetch, contents } = await setUp([itemOf(1), itemOf(2, { state: 'Closed' })])
    azure.openWorkItemIds.mockResolvedValueOnce({ value: [1, 2] })
    expect(await fetch()).toEqual(complete)
    expect([...contents().keys()]).toEqual([pathOf(1)])
  })

  it('schreibt bei 2.000 alles und darüber nichts', async () => {
    const { service, fetch, contents, azure } = await setUp(range(2001).map((id) => itemOf(id)))
    expect(await fetch()).toEqual({ reason: 'too-many' })
    expect(azure.workItems).not.toHaveBeenCalled()
    expect(contents().size).toBe(0)
    service.items = service.items.slice(0, 2000)
    expect(await fetch()).toEqual(complete)
    expect(contents().size).toBe(2000)
  })

  it('ohne Änderungen schreibt ein zweiter Abruf nichts, auch bei CRLF; nur die Zeit auf diesem Rechner ändert sich', async () => {
    const { files, put, text, fetch, contents, clock, backlog } = await setUp()
    await fetch()
    await put(2, text(2).replaceAll('\n', '\r\n'))
    const before = contents()
    const update = vi.spyOn(files, 'update')
    clock.now = 2_000
    expect(await fetch()).toEqual(complete)
    expect(update).not.toHaveBeenCalled()
    expect(contents()).toEqual(before)
    expect(await backlog.state(root)).toMatchObject({ fetched: { at: 2_000 }, edited: 0 })
  })

  it.each([
    ['mit Repro Steps', ['description', 'reproSteps'] as const, true],
    ['ohne Repro Steps', ['description', 'criteria'] as const, false],
    ['ohne eines der Felder', [] as const, false]
  ])('fragt nur nach Feldern, die der Prozess hat: %s', async (_, fields, repro) => {
    const { azure, service, fetch, text } = await setUp([itemOf(1, { type: 'Fehler' })])
    azure.workItemTextFields.mockResolvedValue({ value: [...fields] })
    azure.workItems.mockImplementation(async (_connection, _ids, texts) => ({
      value: service.items.map((item) => ({
        ...item,
        texts: Object.fromEntries(texts.map((name) => [name, { text: `Text ${name}` }]))
      }))
    }))
    expect(await fetch()).toEqual(complete)
    expect(azure.workItems.mock.calls[0]?.[2]).toEqual(fields)
    expect(text(1).includes('## Repro Steps\n\nText reproSteps\n')).toBe(repro)
  })

  it('übernimmt neue Stände', async () => {
    const { service, fetch, text } = await setUp()
    await fetch()
    service.items = [itemOf(1, { revision: 2, title: 'Neuer Titel' }), itemOf(2)]
    expect(await fetch()).toEqual(complete)
    expect(text(1)).toContain('# Neuer Titel')
  })
})

describe('Ein gescheitertes oder abgebrochenes Lesen ändert keine Datei', () => {
  const steps = ['workItemTypes', 'openWorkItemIds', 'workItemTextFields', 'workItems'] as const
  const reasons = ['signed-out', 'not-found-or-denied', 'timeout', 'unavailable'] as const

  it.each(steps.flatMap((step) => reasons.map((reason) => [step, reason] as const)))('%s: %s', async (step, reason) => {
    const { azure, service, fetch, contents, backlog, clock } = await setUp(range(250).map((id) => itemOf(id)))
    await fetch()
    const before = contents()
    service.items = service.items.map((item) => ({ ...item, title: 'Anders' }))
    if (step === 'workItems') azure.workItems.mockResolvedValueOnce({ value: service.items.slice(0, 200) })
    azure[step].mockResolvedValueOnce({ reason })
    clock.now = 2_000
    expect(await fetch()).toEqual({ reason })
    expect(contents()).toEqual(before)
    expect(await backlog.state(root)).toMatchObject({ fetched: { at: 1_000 } })
  })

  it('fehlt eines der Work Items in der Antwort, ist das kein Teilergebnis, sondern ein Fehler', async () => {
    const { azure, fetch, contents } = await setUp()
    azure.workItems.mockResolvedValueOnce({ value: [itemOf(1)] })
    expect(await fetch()).toEqual({ reason: 'unavailable' })
    expect(contents().size).toBe(0)
  })

  it('Abbrechen endet mit „cancelled“; danach lässt sich neu abrufen', async () => {
    const setting = await setUp()
    const reading = held(setting)
    const running = setting.fetch()
    await reading.reached()
    expect(await setting.backlog.state(root)).toEqual({ items: 0, edited: 0, running: { done: 0, total: 2 } })
    await setting.backlog.cancel(root)
    expect(await running).toEqual({ reason: 'cancelled' })
    expect(setting.contents().size).toBe(0)
    expect(await setting.backlog.state(root)).toEqual({ items: 0, edited: 0 })
    expect(setting.announce).toHaveBeenLastCalledWith(root, { items: 0, edited: 0 })
    expect(await setting.fetch()).toEqual(complete)
  })

  it('auch der Abbruch beim letzten Paket schreibt nichts mehr', async () => {
    const { azure, fetch, contents } = await setUp()
    const window = new AbortController()
    azure.workItems.mockImplementationOnce(async () => {
      window.abort()
      return { value: [itemOf(1), itemOf(2)] }
    })
    expect(await fetch(window.signal)).toEqual({ reason: 'cancelled' })
    expect(contents().size).toBe(0)
  })

  it('endet die Erweiterung, endet der Abruf', async () => {
    const setting = await setUp()
    const reading = held(setting)
    const running = setting.fetch()
    await reading.reached()
    setting.backlog.dispose()
    expect(await running).toEqual({ reason: 'cancelled' })
  })
})

describe('Nur ein Abruf je Ordner und nur mit der bestätigten Verbindung', () => {
  it('ein zweiter Abruf desselben Ordners beginnt nicht, ein anderer Ordner schon', async () => {
    const setting = await setUp()
    const other = absolutePath('/andere')
    await setting.connections.connect(other, nord, open())
    const reading = held(setting)
    const running = setting.fetch()
    await reading.reached()
    expect(await setting.fetch()).toEqual({ reason: 'fetching' })
    expect(await setting.backlog.fetch(other, { signal: open(), ask: setting.ask })).toHaveProperty('value')
    reading.go()
    expect(await running).toHaveProperty('value')
  })

  it('ohne bestätigte Verbindung geht nichts an den Dienst', async () => {
    const { connections, azure, fetch } = await setUp()
    await connections.disconnect(root, nord)
    expect(await fetch()).toEqual({ reason: 'changed' })
    expect(azure.workItemTypes).not.toHaveBeenCalled()
  })

  it.each([
    ['getrennt', ({ connections }: Setting) => connections.disconnect(root, nord)],
    [
      'geändert',
      ({ files }: Setting) =>
        files.update(root, entryPath('.minimap/azure-devops/connection.json'), (text) =>
          String(text).replace('nordlicht', 'suedwind')
        )
    ]
  ])('wird die Verbindung während des Lesens %s, schreibt der Abruf nichts', async (_, change) => {
    const setting = await setUp()
    const reading = held(setting)
    const running = setting.fetch()
    await reading.reached()
    await change(setting)
    reading.go()
    expect(await running).toEqual({ reason: 'changed' })
    expect(setting.contents().size).toBe(0)
  })

  it.each([
    ['getrennt', 'changed', ({ connections }: Setting): Promise<unknown> => connections.disconnect(root, nord)],
    ['abgebrochen', 'cancelled', ({ backlog }: Setting): void => void backlog.cancel(root)]
  ] as const)(
    'wird während des Schreibens %s, bleibt Geschriebenes ganz und es folgt nichts mehr',
    async (_, reason, stop) => {
      const setting = await setUp()
      const update = setting.files.update.bind(setting.files)
      vi.spyOn(setting.files, 'update').mockImplementationOnce(async (...args) => {
        const written = await update(...args)
        await stop(setting)
        return written
      })
      expect(await setting.fetch()).toEqual({ reason })
      expect([...setting.contents().keys()]).toEqual([pathOf(1)])
      expect(await setting.backlog.state(root)).not.toHaveProperty('fetched')
    }
  )

  it('getrennt zwischen zwei Paketen geht kein weiterer Aufruf an den Dienst', async () => {
    const setting = await setUp(range(250).map((id) => itemOf(id)))
    const reading = held(setting)
    const running = setting.fetch()
    await reading.reached()
    await setting.connections.disconnect(root, nord)
    reading.go()
    expect(await running).toEqual({ reason: 'changed' })
    expect(setting.azure.workItems).toHaveBeenCalledOnce()
  })
})

describe('Dateien, die der Abruf nicht anfasst', () => {
  it('von Hand geändert und behalten: bleibt stehen und ist genannt; der Abruf gilt als vollständig', async () => {
    const { service, fetch, put, text, backlog } = await setUp()
    await fetch()
    const edited = `${text(1)}\nNotiz\n`
    await put(1, edited)
    service.items = [itemOf(1, { title: 'Anders' }), itemOf(2, { title: 'Anders' })]
    expect(await fetch()).toEqual({ value: { incomplete: false, kept: [{ file: '1.md', why: 'edited' }] } })
    expect(text(1)).toBe(edited)
    expect(text(2)).toContain('# Anders')
    expect(await backlog.state(root)).toMatchObject({ items: 2, edited: 1 })
  })

  it.each([
    [
      'ein Merge-Konflikt',
      (text: string) => text.replace('revision: 1', '<<<<<<< HEAD\nrevision: 1\n=======\nrevision: 2\n>>>>>>> x')
    ],
    ['eine frühere Verbindung', (text: string) => text.replace('organization: nordlicht', 'organization: suedwind')],
    ['eine neuere Fassung', (text: string) => text.replace('schema_version: 1', 'schema_version: 2')],
    ['eine andere Nummer', (text: string) => text.replace('id: 1\n', 'id: 9\n')],
    ['eine fremde Datei', () => '# Notiz\n']
  ])('%s: bleibt stehen, ist genannt und macht den Abruf unvollständig', async (_, change) => {
    const { service, fetch, put, text, backlog } = await setUp()
    await fetch()
    const foreign = change(text(1))
    await put(1, foreign)
    service.items = [itemOf(1, { title: 'Anders' }), itemOf(2, { title: 'Anders' })]
    expect(await fetch()).toEqual({ value: { incomplete: true, kept: [{ file: '1.md', why: 'foreign' }] } })
    expect(text(1)).toBe(foreign)
    expect(text(2)).toContain('# Anders')
    expect(await backlog.state(root)).toMatchObject({ items: 1, fetched: { incomplete: true } })
  })

  it('zwischen Lesen und Schreiben geändert oder angelegt: nicht überschrieben und genannt', async () => {
    const { service, files, fetch, put, text } = await setUp([itemOf(1)])
    await fetch()
    service.items = [itemOf(1, { title: 'Anders' }), itemOf(2)]
    const makeFolder = files.makeFolder.bind(files)
    // Der Ordner wird erst angelegt, wenn alle Dateien gelesen sind.
    const spy = vi.spyOn(files, 'makeFolder').mockImplementationOnce(async (...args) => {
      spy.mockRestore()
      await put(1, 'dazwischen')
      await put(2, 'dazwischen')
      return makeFolder(...args)
    })
    expect(await fetch()).toEqual({
      value: {
        incomplete: true,
        kept: [
          { file: '1.md', why: 'changed' },
          { file: '2.md', why: 'changed' }
        ]
      }
    })
    expect([text(1), text(2)]).toEqual(['dazwischen', 'dazwischen'])
  })

  it('lässt sich eine Datei nicht schreiben, ist sie genannt und der Rest geschrieben', async () => {
    const { files, fetch, contents } = await setUp()
    vi.spyOn(files, 'update').mockResolvedValueOnce({ reason: 'failed' } as never)
    expect(await fetch()).toEqual({ value: { incomplete: true, kept: [{ file: '1.md', why: 'not-written' }] } })
    expect([...contents().keys()]).toEqual([pathOf(2)])
  })

  it('lässt sich der Ordner nicht anlegen, endet der Abruf mit dem Grund', async () => {
    const { files, fetch } = await setUp()
    vi.spyOn(files, 'makeFolder').mockResolvedValueOnce('failed' as never)
    expect(await fetch()).toEqual({ reason: 'not-written' })
  })
})

describe('Stand', () => {
  it('zählt Dateien aus dem Repository, auch wenn dieser Rechner nie abrief', async () => {
    const first = await setUp()
    await first.fetch()
    const second = await setUp()
    await second.put(1, first.text(1))
    await second.put(2, `${first.text(2)}Notiz`)
    expect(await second.backlog.state(root)).toEqual({ items: 2, edited: 1 })
  })

  it('der Zeitpunkt gilt nur für die Verbindung, mit der abgerufen wurde', async () => {
    const { connections, backlog, fetch } = await setUp()
    await fetch()
    await connections.disconnect(root, nord)
    await connections.connect(root, { ...nord, project: 'Anderes' }, open())
    expect(await backlog.state(root)).toEqual({ items: 0, edited: 0 })
  })

  it('Bestätigung und Zeitpunkt überschreiben einander nicht; unlesbare Daten bleiben stehen', async () => {
    const { data, fetch, connections } = await setUp()
    await fetch()
    expect(data.read()).toEqual({
      [root]: {
        folder: root,
        connection: { ...nord, name: nord.project },
        fetch: { connection: nord, at: 1_000, incomplete: false },
        teams: { connection: nord, teams: [] }
      }
    })
    const before = structuredClone(data.read())
    data.flags.unreadable = true
    expect(await connections.connect(root, nord, open())).toEqual({ reason: 'not-saved' })
    expect(data.read()).toEqual(before)
  })
})
