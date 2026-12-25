/**
 * Nach „Behalten“ (azure-devops/04, Entscheidung 23): Ein Abruf fragt zu derselben von Hand geänderten Datei erst wieder,
 * wenn sich das Work Item in Azure DevOps geändert hat oder dort erledigt wurde. Im Zweifel fragt er; ohne Antwort
 * überschreibt er nie.
 */
import { describe, expect, it, vi } from 'vitest'
import type { WorkItem } from '@src/main/ports/azure-devops'
import { entryPath } from '@src/shared/brands'
import { complete, itemOf, nord, root, setUp } from './backlog.testutil'

vi.setConfig({ testTimeout: 30_000 })

const newer = (revision: number, more: Partial<WorkItem> = {}) =>
  itemOf(1, { revision, title: `Neu ${revision}`, ...more })
const pathOfConnection = entryPath('.minimap/azure-devops/connection.json')
const closed = (revision: number) => newer(revision, { state: 'Closed' })
const untouched = { value: { incomplete: false, kept: [{ file: '1.md', why: 'edited' }] } }

/** 1 ist von Hand geändert, in Azure DevOps steht sie als `item`. 2 bleibt, wie sie ist. */
async function edited(item = newer(2)) {
  const setting = await setUp()
  await setting.fetch()
  const edit = async (note: string) => {
    const text = `${setting.text(1)}\n${note}\n`
    await setting.put(1, text)
    return text
  }
  const mine = await edit('Notiz')
  const serve = (next: WorkItem) => (setting.service.items = [next, itemOf(2)])
  serve(item)
  /** Ein Abruf und welche Dateien er dabei nannte. */
  const asked = async () => {
    setting.ask.mockClear()
    const outcome = await setting.fetch()
    return {
      outcome,
      files: setting.ask.mock.calls.flatMap(([files]) => files.map(({ file, change }) => [file, change]))
    }
  }
  return { ...setting, edit, mine, serve, asked }
}
const update = [['1.md', 'update']]
const remove = [['1.md', 'remove']]

describe('Nach „Behalten“', () => {
  it('fragt ein Abruf nicht noch einmal zum selben Stand; die Datei bleibt und zählt weiter als geändert', async () => {
    const { asked, text, mine, backlog } = await edited()
    expect(await asked()).toEqual({ outcome: untouched, files: update })
    expect(await asked()).toEqual({ outcome: untouched, files: [] })
    expect(text(1)).toBe(mine)
    expect(await backlog.state(root)).toMatchObject({ items: 2, edited: 1 })
  })

  it('fragt eine neuere Revision wieder', async () => {
    const { asked, serve, text, mine } = await edited()
    await asked()
    serve(newer(3))
    expect((await asked()).files).toEqual(update)
    expect((await asked()).files).toEqual([])
    expect(text(1)).toBe(mine)
  })

  it('fragt wieder, wenn das Work Item inzwischen erledigt ist, auch bei gleicher Revision; danach nicht mehr', async () => {
    const { asked, serve, text, mine } = await edited()
    await asked()
    serve(closed(2))
    expect((await asked()).files).toEqual(remove)
    expect(await asked()).toEqual({ outcome: untouched, files: [] })
    serve(closed(3))
    expect((await asked()).files).toEqual(remove)
    serve(newer(4))
    expect((await asked()).files).toEqual(update)
    expect(text(1)).toBe(mine)
  })

  it('nennt der Dienst zu einem erledigten Work Item keine Revision, fragt er jedes Mal', async () => {
    const { asked, azure } = await edited(closed(2))
    azure.workItemStandings.mockResolvedValue({
      value: [{ id: 1, type: 'User Story', state: 'Closed', project: nord.project }]
    })
    expect((await asked()).files).toEqual(remove)
    expect((await asked()).files).toEqual(remove)
  })

  it('weitere eigene Änderungen fragen nicht und gehen nie verloren', async () => {
    const { asked, edit, text } = await edited()
    await asked()
    const later = await edit('Noch eine')
    expect(await asked()).toEqual({ outcome: untouched, files: [] })
    expect(text(1)).toBe(later)
  })

  it('nennt die Frage nur Dateien ohne passende Antwort, und „Überschreiben“ gilt nur für sie', async () => {
    const setting = await edited()
    await setting.asked()
    await setting.put(2, `${setting.text(2)}\nNotiz\n`)
    setting.service.items = [newer(2), itemOf(2, { revision: 2, title: 'Neu' })]
    setting.ask.mockResolvedValueOnce('overwrite')
    setting.ask.mockClear()
    expect(await setting.fetch()).toEqual(untouched)
    expect(setting.ask.mock.calls.map(([files]) => files.map(({ file }) => file))).toEqual([['2.md']])
    expect(setting.text(1)).toBe(setting.mine)
    expect(setting.text(2)).toContain('# Neu')
  })
})

describe('Die Antwort ist vergessen', () => {
  it('nach „Überschreiben“: Eine spätere eigene Änderung fragt wieder', async () => {
    const { asked, ask, fetch, serve, put, text } = await edited()
    await asked()
    serve(newer(3))
    ask.mockResolvedValueOnce('overwrite')
    expect(await fetch()).toEqual(complete)
    // Auch die Antwort zur Revision davor gilt nicht mehr, etwa nach einem Wechsel auf einen älteren Branch.
    await put(1, `${text(1).replace('revision: 3\n', 'revision: 2\n')}\nWieder\n`)
    serve(newer(2))
    expect((await asked()).files).toEqual(update)
  })

  it('nach dem Trennen', async () => {
    const { asked, connections } = await edited()
    await asked()
    expect(await connections.disconnect(root, nord)).toHaveProperty('value')
    await connections.connect(root, nord, new AbortController().signal)
    expect((await asked()).files).toEqual(update)
  })

  it('nach einer anderen Verbindung, auch wenn danach wieder die alte gilt', async () => {
    const { asked, connections, files } = await edited()
    await asked()
    const other = { ...nord, project: 'Anderes' }
    for (const connection of [other, nord]) {
      await files.update(root, pathOfConnection, (text) =>
        text?.replace(/"project": ".*"/, `"project": "${connection.project}"`)
      )
      expect(await connections.connect(root, connection, new AbortController().signal)).toMatchObject({
        value: { kind: 'connected', connection }
      })
    }
    expect((await asked()).files).toEqual(update)
  })

  it('wenn die Datei beim Abruf nicht mehr von Hand geändert war', async () => {
    const { asked, put, text, mine, serve } = await edited()
    await asked()
    await put(1, mine.replace('\nNotiz\n', ''))
    serve(itemOf(1))
    expect((await asked()).files).toEqual([])
    await put(1, `${text(1)}\nNotiz\n`)
    serve(newer(2))
    expect((await asked()).files).toEqual(update)
  })

  it('nicht, solange das Work Item nur vorübergehend nicht zu sehen ist', async () => {
    const { asked, service, serve } = await edited()
    await asked()
    service.items = [itemOf(2)]
    expect((await asked()).files).toEqual([])
    serve(newer(2))
    expect((await asked()).files).toEqual([])
  })
})

describe('Im Zweifel fragt er', () => {
  it('eine abgebrochene Frage merkt sich nichts', async () => {
    const { asked, ask, fetch } = await edited()
    ask.mockResolvedValueOnce(undefined)
    expect(await fetch()).toEqual({ reason: 'cancelled' })
    expect((await asked()).files).toEqual(update)
  })

  it.each(['fails', 'unreadable'] as const)('App-Daten: %s', async (flag) => {
    const { asked, data, text, mine } = await edited()
    if (flag === 'unreadable') await asked()
    // Die Bestätigung liegt in denselben Daten: Ohne sie ginge gar kein Abruf.
    if (flag === 'fails') {
      data.flags.fails = true
      expect((await asked()).files).toEqual(update)
      data.flags.fails = false
    } else data.spoil((entry) => ({ ...entry, kept: { connection: nord, items: 'kaputt' } }))
    expect((await asked()).files).toEqual(update)
    expect(text(1)).toBe(mine)
  })

  it('die Antwort steht nur in den App-Daten, nie im Repository', async () => {
    const { asked, files, data } = await edited()
    const before = [...files.contents().keys()]
    await asked()
    expect([...files.contents().keys()]).toEqual(before)
    expect(data.read()).toMatchObject({
      [root]: { kept: { connection: nord, items: [{ id: 1, revision: 2, change: 'update' }] } }
    })
  })
})
