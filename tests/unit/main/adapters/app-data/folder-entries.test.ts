import { describe, expect, it, vi } from 'vitest'
import { folderEntries } from '@src/main/adapters/app-data/folder-entries'
import { failingAppData, memoryAppData } from '@tests/fakes/app-data'

describe('Ein Eintrag je Ordner in den App-Daten', () => {
  it('liest und ändert nur den Eintrag des Ordners, unter Windows ohne Groß und klein', () => {
    const { appData, files } = memoryAppData({ 'autopilot.json': { 'c:/anderer': 1, 'c:/repo': { a: 1 } } })
    const entries = folderEntries(appData, 'autopilot.json', { platform: 'win32', log: { error: vi.fn() }, name: 'x' })

    expect(entries.read('C:\\Repo')).toEqual({ a: 1 })
    entries.update('C:\\Repo', (entry) => ({ ...(entry as object), b: 2 }))
    expect(files.get('autopilot.json')).toEqual({ 'c:/anderer': 1, 'c:/repo': { a: 1, b: 2 } })
  })

  it('wirft nie: Lesen ergibt nichts, Schreiben bleibt aus, beides steht im Protokoll', () => {
    const error = vi.fn()
    const broken = failingAppData({ read: new Error('kaputt'), write: new Error('voll') })
    const entries = folderEntries(broken, 'autopilot.json', { platform: 'posix', log: { error }, name: 'x' })

    expect(entries.read('/repo')).toBeUndefined()
    entries.update('/repo', () => 1)
    expect(error.mock.calls.map(([name]) => name)).toEqual(['x.read', 'x.write'])
  })
})
