/** Eine Verknüpfung in Minimaps Datenordner darf keinem fremden Abonnenten einen Fund verraten (dateien/96). */
import { expect, it, vi } from 'vitest'
import { createFileSearches } from '@src/main/explorer/file-search'
import { createTextSearches } from '@src/main/explorer/text-search'
import { fakeTextSearch, lineMatch } from '@tests/fakes/text-search'
import { dataFolderWorld, SECRET_NAME, SECRET_TEXT } from '@tests/files/data-folder-world'

it('Dateiliste und Textsuche verbergen auch einen Verweis in den Datenordner', async () => {
  const hidden = `${SECRET_NAME}/datei.md`
  const world = await dataFolderWorld('link', { [hidden]: SECRET_TEXT }, { beside: { 'offen.md': 'offen' } })
  const textSearch = fakeTextSearch()
  const parts = { files: world.files, textSearch, log: { error: vi.fn() } }
  const list = createFileSearches(parts)(world.environment)
  const text = createTextSearches(parts)(world.environment)
  try {
    const viewer = world.caller('external')
    const names: string[] = []
    const hits: string[] = []
    let finished = 0
    list.for(viewer).start({}, 1, ({ files, done }) => {
      names.push(...files)
      if (done) finished++
    })
    text.for(viewer).start({}, { searchId: 2, query: 'e' }, ({ matches, done }) => {
      hits.push(...matches.map((match) => match.path))
      if (done) finished++
    })
    await vi.waitFor(() => expect(textSearch.runs).toHaveLength(1))
    textSearch.runs[0]!.emit(lineMatch(hidden, 1, SECRET_TEXT, 'e'), lineMatch('offen.md', 1, 'offen', 'e'))
    textSearch.runs[0]!.end()
    await vi.waitFor(() => expect(finished).toBe(2))
    expect(names).toEqual(['offen.md'])
    expect(hits).toEqual(['offen.md'])
  } finally {
    list.dispose?.()
    text.dispose?.()
    await world.dispose()
  }
})

it('beginnt nach dem Schließen keine weitere Gruppe von Dateiprüfungen', async () => {
  const world = await dataFolderWorld('above', {})
  const controller = new AbortController()
  const readBytes = vi.fn(async () => {
    controller.abort()
    return { reason: 'missing' as const }
  })
  try {
    const finds = Array.from({ length: 100 }, (_, i) => ({ path: i + '.md', text: 'offen' }))
    expect(
      await world.rule.confirmedFinds({ ...world.files, readBytes }, world.environment, finds, controller.signal)
    ).toEqual([])
    expect(readBytes).toHaveBeenCalled()
    expect(readBytes.mock.calls.length).toBeLessThan(finds.length)
  } finally {
    await world.dispose()
  }
})
