/**
 * Ein erneuter Abruf (azure-devops/04): Erledigtes entfernen, vor von Hand geänderten Dateien fragen und nie etwas
 * verlieren. Jeder Fall vergleicht die Dateien selbst, nicht nur das Ergebnis.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AzureReason } from '@src/shared/azure-devops/reasons'
import { entryPath } from '@src/shared/brands'
import { agile, complete, FOLDER, itemOf, nord, pathOf, range, root, setUp, type Setting } from './backlog.testutil'

vi.setConfig({ testTimeout: 30_000 })

const closed = { state: 'Closed' }
const names = ({ contents }: Setting) => [...contents().keys()].map((path) => path.slice(FOLDER.length))

/** Abgerufen sind die ersten `count`; danach ändert sich nichts, bis der Test es ändert. */
async function fetched(count = 3, types = agile) {
  const setting = await setUp(
    range(count).map((id) => itemOf(id)),
    types
  )
  await setting.fetch()
  setting.azure.workItemStandings.mockClear()
  const edit = async (id: number) => {
    const text = `${setting.text(id)}\nNotiz\n`
    await setting.put(id, text)
    return text
  }
  /** Zählt ab jetzt jedes Schreiben und Entfernen in seiner Reihenfolge. */
  const changes: string[] = []
  const { files } = setting
  const [update, remove] = [files.update.bind(files), files.remove.bind(files)]
  const nameIn = (path: string) => path.slice(FOLDER.length)
  vi.spyOn(files, 'update').mockImplementation((...args) => {
    changes.push(`schreiben ${nameIn(args[1])}`)
    return update(...args)
  })
  const removing = vi.spyOn(files, 'remove').mockImplementation((...args) => {
    changes.push(`entfernen ${nameIn(args[1])}`)
    return remove(...args)
  })
  return { ...setting, edit, changes, remove, removing }
}

describe('Erledigte Work Items', () => {
  it('entfernt, was Azure DevOps einzeln als „Completed“ oder „Removed“ meldet, und erst nach dem Schreiben', async () => {
    const types = agile.map((type) => ({ ...type, states: [...type.states, { name: 'Weg', category: 'Removed' }] }))
    const setting = await fetched(4, types)
    setting.service.items = [itemOf(1, closed), itemOf(2, { state: 'Weg' }), itemOf(3), itemOf(4, { title: 'Neu' })]
    expect(await setting.fetch()).toEqual(complete)
    expect(names(setting)).toEqual(['3.md', '4.md'])
    expect(setting.changes).toEqual(['schreiben 4.md', 'entfernen 1.md', 'entfernen 2.md'])
    expect(setting.azure.workItemStandings.mock.calls.map(([, ids]) => ids)).toEqual([[1, 2]])
  })

  it('liest höchstens 200 auf einmal nach', async () => {
    const setting = await fetched(450)
    setting.service.items = setting.service.items.map((item) => ({ ...item, ...closed }))
    expect(await setting.fetch()).toEqual(complete)
    expect(setting.azure.workItemStandings.mock.calls.map(([, ids]) => ids.length)).toEqual([200, 200, 50])
    expect(names(setting)).toEqual([])
  })

  it.each([
    ['nennt der Dienst es nicht', []],
    ['ist der Zustand unbekannt', [{ id: 2, project: nord.project, type: 'User Story', state: 'Seltsam' }]],
    ['ist die Art unbekannt', [{ id: 2, project: nord.project, type: 'Anderes', state: 'Closed' }]],
    ['ist die Kategorie unbekannt', [{ id: 2, project: nord.project, type: 'User Story', state: 'Ohne' }]],
    ['fehlen die Angaben', [{ id: 2, project: nord.project }]],
    ['liegt es in einem anderen Projekt', [{ id: 2, project: 'Südwind', type: 'User Story', state: 'Closed' }]],
    ['nennt er nur ein anderes', [{ id: 9, project: nord.project, type: 'User Story', state: 'Closed' }]]
  ])('%s, bleibt die Datei und gilt als nicht mehr sichtbar', async (_, standings) => {
    const types = agile.map((type) => ({ ...type, states: [...type.states, { name: 'Ohne', category: '' }] }))
    const setting = await fetched(3, types)
    const before = setting.contents()
    setting.azure.workItemStandings.mockResolvedValueOnce({ value: standings })
    setting.azure.openWorkItemIds.mockResolvedValueOnce({ value: [1, 3] })
    expect(await setting.fetch()).toEqual({ value: { incomplete: false, kept: [{ file: '2.md', why: 'unseen' }] } })
    expect(setting.contents()).toEqual(before)
    expect(setting.changes).toEqual([])
  })

  it('ist es beim Nachlesen wieder offen, bleibt die Datei, und der Abruf gilt als unvollständig', async () => {
    const setting = await fetched()
    setting.azure.openWorkItemIds.mockResolvedValueOnce({ value: [1, 3] })
    expect(await setting.fetch()).toEqual({ value: { incomplete: true, kept: [{ file: '2.md', why: 'changed' }] } })
    expect(names(setting)).toEqual(['1.md', '2.md', '3.md'])
  })

  it('bei 0 Treffern verschwindet nur, was einzeln als erledigt gemeldet ist', async () => {
    const setting = await fetched()
    setting.service.items = [itemOf(2, closed)]
    expect(await setting.fetch()).toEqual({
      value: {
        incomplete: false,
        kept: [
          { file: '1.md', why: 'unseen' },
          { file: '3.md', why: 'unseen' }
        ]
      }
    })
    expect(names(setting)).toEqual(['1.md', '3.md'])
  })

  it('wird es erst während des Lesens erledigt, bleibt die Datei bis zum nächsten Abruf', async () => {
    const setting = await fetched()
    setting.service.items = [itemOf(1), itemOf(2, closed), itemOf(3)]
    setting.azure.openWorkItemIds.mockResolvedValueOnce({ value: [1, 2, 3] })
    expect(await setting.fetch()).toEqual(complete)
    expect(names(setting)).toEqual(['1.md', '2.md', '3.md'])
    await setting.fetch()
    expect(names(setting)).toEqual(['1.md', '3.md'])
  })

  it('lässt sich eine Datei nicht entfernen, ist sie genannt; eine schon gelöschte zählt nicht', async () => {
    const setting = await fetched()
    setting.service.items = range(3).map((id) => itemOf(id, closed))
    setting.removing.mockResolvedValueOnce({ reason: 'locked' }).mockResolvedValueOnce({ reason: 'missing' })
    expect(await setting.fetch()).toEqual({ value: { incomplete: true, kept: [{ file: '1.md', why: 'not-removed' }] } })
    expect(names(setting)).toEqual(['1.md', '2.md'])
  })
})

describe('Nichts verschwindet und nichts ändert sich', () => {
  const steps = ['workItemTypes', 'openWorkItemIds', 'workItems', 'workItemStandings'] as const
  const reasons: AzureReason[] = ['signed-out', 'not-found-or-denied', 'timeout', 'unavailable']

  /** 1 ist geändert, der Rest erledigt. */
  async function due(count = 3) {
    const setting = await fetched(count)
    setting.service.items = setting.service.items.map((item) =>
      itemOf(item.id, item.id === 1 ? { title: 'Neu' } : closed)
    )
    return { ...setting, before: setting.contents() }
  }

  it.each(steps.flatMap((step) => reasons.map((reason) => [step, reason] as const)))(
    'nach einem Fehler beim Lesen: %s, %s',
    async (step, reason) => {
      const setting = await due()
      setting.azure[step].mockResolvedValueOnce({ reason })
      expect(await setting.fetch()).toEqual({ reason })
      expect(setting.contents()).toEqual(setting.before)
      expect(setting.changes).toEqual([])
    }
  )

  it('scheitert erst das zweite Paket beim Nachlesen, auch dann nicht', async () => {
    const setting = await due(250)
    const answer = setting.azure.workItemStandings.getMockImplementation()
    if (!answer) throw new Error('Der Port antwortet nicht.')
    setting.azure.workItemStandings.mockImplementationOnce(answer).mockResolvedValueOnce({ reason: 'timeout' })
    expect(await setting.fetch()).toEqual({ reason: 'timeout' })
    expect(setting.contents()).toEqual(setting.before)
  })

  it('nach einem Abbruch beim Nachlesen', async () => {
    const setting = await due()
    const window = new AbortController()
    setting.azure.workItemStandings.mockImplementationOnce(async () => {
      window.abort()
      return { value: [{ id: 2, project: nord.project, type: 'User Story', state: 'Closed' }] }
    })
    expect(await setting.fetch(window.signal)).toEqual({ reason: 'cancelled' })
    expect(setting.contents()).toEqual(setting.before)
  })

  it('wenn die Verbindung beim Nachlesen getrennt wird; es geht auch kein weiterer Aufruf an den Dienst', async () => {
    const setting = await due(250)
    const answer = setting.azure.workItemStandings.getMockImplementation()
    setting.azure.workItemStandings.mockImplementationOnce(async (...args) => {
      setting.removing.mockImplementationOnce(setting.remove)
      await setting.connections.disconnect(root, nord)
      return answer?.(...args) ?? { reason: 'unavailable' }
    })
    expect(await setting.fetch()).toEqual({ reason: 'changed' })
    expect(setting.contents()).toEqual(setting.before)
    expect(setting.azure.workItemStandings).toHaveBeenCalledOnce()
  })

  it.each([
    ['getrennt', 'changed', ({ connections }: Setting): Promise<unknown> => connections.disconnect(root, nord)],
    ['abgebrochen', 'cancelled', ({ backlog }: Setting): void => void backlog.cancel(root)]
  ] as const)('mehr, sobald zwischen zwei Dateien %s wird', async (_, reason, stop) => {
    const setting = await due()
    setting.removing.mockImplementationOnce(async (...args) => {
      const removed = await setting.remove(...args)
      await stop(setting)
      return removed
    })
    expect(await setting.fetch()).toEqual({ reason })
    expect(names(setting)).toEqual(['1.md', '3.md'])
  })

  it('an einer Datei, die sich nach dem Lesen ändert: Sie bleibt und ist genannt', async () => {
    const setting = await due()
    const update = setting.files.update
    vi.spyOn(setting.files, 'update').mockImplementationOnce(async (...args) => {
      await setting.put(2, 'dazwischen')
      return update(...args)
    })
    expect(await setting.fetch()).toEqual({ value: { incomplete: true, kept: [{ file: '2.md', why: 'changed' }] } })
    expect(setting.text(2)).toBe('dazwischen')
    expect(names(setting)).toEqual(['1.md', '2.md'])
  })

  it('ohne Änderungen in Azure DevOps', async () => {
    const setting = await fetched()
    const before = setting.contents()
    expect(await setting.fetch()).toEqual(complete)
    expect(setting.changes).toEqual([])
    expect(setting.contents()).toEqual(before)
    expect(setting.azure.workItemStandings).not.toHaveBeenCalled()
  })

  it('an Dateien ohne passende Herkunft; nach ihnen fragt der Abruf auch nicht', async () => {
    const setting = await fetched(1)
    const own = setting.text(1)
    const foreign = {
      2: '# Notiz\n',
      3: own.replace('id: 1\n', 'id: 3\n').replace('organization: nordlicht', 'organization: suedwind'),
      4: own.replace('id: 1\n', 'id: 4\n').replace('schema_version: 1', 'schema_version: 2'),
      5: own,
      9_999_999_999: own.replace('id: 1\n', 'id: 9999999999\n')
    }
    for (const [id, text] of Object.entries(foreign)) await setting.put(Number(id), text)
    await setting.files.writeText(root, entryPath(`${FOLDER}notiz.md`), own, 'any')
    const before = setting.contents()
    setting.service.items = range(5).map((id) => itemOf(id, closed))
    expect(await setting.fetch()).toEqual(complete)
    expect(setting.azure.workItemStandings.mock.calls.map(([, ids]) => ids)).toEqual([[1]])
    before.delete(pathOf(1))
    expect(setting.contents()).toEqual(before)
    expect(setting.ask).not.toHaveBeenCalled()
  })
})

describe('Von Hand geänderte Dateien', () => {
  /** 1 und 2 von Hand geändert; in Azure DevOps ist 1 neu, 2 erledigt, 3 neu und 4 erledigt. */
  async function edited() {
    const setting = await fetched(4)
    const texts = [await setting.edit(1), await setting.edit(2)]
    setting.service.items = [
      itemOf(1, { title: 'Neu' }),
      itemOf(2, closed),
      itemOf(3, { title: 'Neu' }),
      itemOf(4, closed)
    ]
    return { ...setting, texts, before: setting.contents() }
  }

  it('fragt einmal nach allen, bevor es irgendeine Datei anfasst', async () => {
    const setting = await edited()
    setting.ask.mockImplementationOnce(async () => {
      expect(setting.changes).toEqual([])
      expect(setting.azure.workItemStandings).toHaveBeenCalledOnce()
      return 'keep'
    })
    await setting.fetch()
    expect(setting.ask.mock.calls.map(([files]) => files)).toEqual([
      [
        { file: '1.md', title: 'Eintrag 1', change: 'update' },
        { file: '2.md', title: 'Eintrag 2', change: 'remove' }
      ]
    ])
  })

  it('nennt den Titel in der Frage ohne die Maske aus der Datei', async () => {
    const title = 'Export [CSV] <b> &lt;'
    const setting = await setUp([itemOf(1, { title })])
    await setting.fetch()
    await setting.put(1, `${setting.text(1)}\nNotiz\n`)
    setting.service.items = [itemOf(1, { title: 'Neu' })]
    await setting.fetch()
    expect(setting.ask.mock.calls[0]?.[0]).toEqual([{ file: '1.md', title, change: 'update' }])
  })

  it('„Behalten“ lässt alle genannten Zeichen für Zeichen stehen und übernimmt den Rest', async () => {
    const setting = await edited()
    expect(await setting.fetch()).toEqual({
      value: {
        incomplete: false,
        kept: [
          { file: '1.md', why: 'edited' },
          { file: '2.md', why: 'edited' }
        ]
      }
    })
    expect([setting.text(1), setting.text(2)]).toEqual(setting.texts)
    expect(setting.text(3)).toContain('# Neu')
    expect(names(setting)).toEqual(['1.md', '2.md', '3.md'])
    expect(setting.changes).toEqual(['schreiben 3.md', 'entfernen 4.md'])
  })

  it('„Überschreiben“ gilt für alle genannten', async () => {
    const setting = await edited()
    setting.ask.mockResolvedValueOnce('overwrite')
    expect(await setting.fetch()).toEqual(complete)
    expect(setting.text(1)).toContain('# Neu')
    expect(setting.text(1)).not.toContain('Notiz')
    expect(names(setting)).toEqual(['1.md', '3.md'])
    expect(await setting.backlog.state(root)).toMatchObject({ items: 2, edited: 0 })
  })

  it('ohne Antwort ändert sich gar nichts, auch nicht an den übrigen Dateien', async () => {
    const setting = await edited()
    setting.ask.mockResolvedValueOnce(undefined)
    expect(await setting.fetch()).toEqual({ reason: 'cancelled' })
    expect(setting.contents()).toEqual(setting.before)
  })

  it('ein Abbruch gilt vor einer Antwort, die noch kommt', async () => {
    const setting = await edited()
    const window = new AbortController()
    setting.ask.mockImplementationOnce(async () => {
      window.abort()
      return 'overwrite'
    })
    expect(await setting.fetch(window.signal)).toEqual({ reason: 'cancelled' })
    expect(setting.contents()).toEqual(setting.before)
  })

  it('die Antwort gilt nur für die gezeigten Stände: Danach Geändertes bleibt und ist genannt', async () => {
    const setting = await edited()
    setting.ask.mockImplementationOnce(async () => {
      for (const id of [1, 2, 3, 4]) await setting.put(id, `später ${id}`)
      return 'overwrite'
    })
    const changed = [1, 2, 3, 4].map((id) => ({ file: `${id}.md`, why: 'changed' }))
    expect(await setting.fetch()).toEqual({ value: { incomplete: true, kept: changed } })
    expect([1, 2, 3, 4].map(setting.text)).toEqual(['später 1', 'später 2', 'später 3', 'später 4'])
  })

  it('wird die Verbindung während der Frage getrennt, ändert sich nichts', async () => {
    const setting = await edited()
    setting.ask.mockImplementationOnce(async () => {
      setting.removing.mockImplementationOnce(setting.remove)
      await setting.connections.disconnect(root, nord)
      return 'overwrite'
    })
    expect(await setting.fetch()).toEqual({ reason: 'changed' })
    expect(setting.contents()).toEqual(setting.before)
  })

  it('andere Zeilenenden allein sind keine Änderung: keine Frage, neuer Stand und Entfernen gehen durch', async () => {
    const setting = await fetched(2)
    for (const id of [1, 2]) await setting.put(id, setting.text(id).replaceAll('\n', '\r\n'))
    setting.service.items = [itemOf(1, { title: 'Neu' }), itemOf(2, closed)]
    expect(await setting.fetch()).toEqual(complete)
    expect(setting.ask).not.toHaveBeenCalled()
    expect(setting.text(1)).toContain('# Neu')
    expect(names(setting)).toEqual(['1.md'])
  })
})

it('nach einem Abbruch mitten im Schreiben stellt der nächste Abruf den vollständigen Stand her, ohne zu fragen', async () => {
  const setting = await fetched(3)
  setting.service.items = [itemOf(1, { title: 'Neu' }), itemOf(2, { title: 'Neu' }), itemOf(3, closed), itemOf(4)]
  const { update } = setting.files
  vi.spyOn(setting.files, 'update').mockImplementationOnce(async (...args) => {
    const written = await update(...args)
    void setting.backlog.cancel(root)
    return written
  })
  expect(await setting.fetch()).toEqual({ reason: 'cancelled' })
  expect(names(setting)).toEqual(['1.md', '2.md', '3.md'])
  expect([setting.text(1).includes('# Neu'), setting.text(2).includes('# Neu')]).toEqual([true, false])
  expect(await setting.fetch()).toEqual(complete)
  expect(names(setting)).toEqual(['1.md', '2.md', '4.md'])
  expect(setting.text(2)).toContain('# Neu')
  expect(setting.ask).not.toHaveBeenCalled()
})
