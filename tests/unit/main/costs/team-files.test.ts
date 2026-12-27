/**
 * Die Dateien der Momentaufnahmen (kosten/09): Fehlt `.minimap/usage/`, legt das Speichern den Ordner an; ein
 * Grund des Ports kommt als geschlossene Menge zurück. Die eigene Datei erkennt die Kennung des Rechners, nicht der
 * Name: Zwei Rechner mit gleicher Bezeichnung verdecken einander nicht, eine neue Bezeichnung ersetzt die alte Datei.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { createTeamFiles, type TeamFileParts } from '@src/main/costs/team-files'
import type { UpdateChange } from '@src/main/ports/environment-files'
import type { MachineLabel } from '@src/shared/costs/team-snapshot'
import { emptyCostData } from '@tests/fakes/cost-data'

const ROOT = '/repo' as AbsolutePath
const FOLDER = '.minimap/usage/'

/** Der Ordner `.minimap/usage/` im Speicher, nach Dateiname. */
function folderFiles(initial: Record<string, unknown> = {}) {
  const stored = new Map(Object.entries(initial).map(([name, value]) => [name, JSON.stringify(value)]))
  const files: TeamFileParts['files'] = {
    list: vi.fn(async () => [...stored.keys()].map((name) => ({ name, kind: 'file' as const }))),
    readText: vi.fn(async (_root, entry: string) => {
      const text = stored.get(entry.slice(FOLDER.length))
      return text === undefined ? { reason: 'missing' as const } : { text, version: 'v' }
    }),
    update: vi.fn(async (_root: AbsolutePath, entry: string, change: UpdateChange<string>) => {
      stored.set(entry.slice(FOLDER.length), (await change('', '')) ?? '')
      return { text: '', version: 'v', written: true }
    }) as TeamFileParts['files']['update'],
    makeFolder: vi.fn(async () => 'created' as const),
    remove: vi.fn(async (_root, entry: string) => {
      stored.delete(entry.slice(FOLDER.length))
      return 'removed' as const
    })
  }
  return { stored, files }
}

function parts(
  files: TeamFileParts['files'],
  me: MachineLabel = { label: 'Rechner', machineId: 'aaaa1111-2222' },
  hostname = () => 'Rechner.local'
) {
  const log = { error: vi.fn() }
  return { log, team: createTeamFiles({ files, machine: () => me, hostname, log, now: () => new Date(0) }) }
}

const snapshotOf = (machine: string, machineId?: string) => ({
  version: 1,
  machine,
  ...(machineId === undefined ? {} : { machineId }),
  writtenAt: '2026-12-18T00:00:00Z',
  sessions: []
})

describe('Momentaufnahme speichern (kosten/09)', () => {
  it('legt den fehlenden Ordner an und schreibt dann, mit Bezeichnung und Kennung', async () => {
    const { files, stored } = folderFiles()
    let calls = 0
    const update = files.update
    files.update = vi.fn(async (...args: Parameters<typeof update>) =>
      ++calls === 1 ? { reason: 'missing' as const } : update(...args)
    ) as typeof update
    const { team } = parts(files)
    expect(await team.save(ROOT, emptyCostData())).toEqual({ kind: 'saved', file: '.minimap/usage/rechner.json' })
    expect(files.makeFolder).toHaveBeenCalledWith(ROOT, '.minimap/usage', { parents: true })
    expect(JSON.parse(stored.get('rechner.json')!)).toMatchObject({ machine: 'Rechner', machineId: 'aaaa1111-2222' })
  })

  it('gibt Gründe des Ports weiter, die die Oberfläche nennt, sonst `io`', async () => {
    const denied = folderFiles().files
    denied.update = vi.fn(async () => ({ reason: 'denied' as const }))
    expect(await parts(denied).team.save(ROOT, emptyCostData())).toEqual({ kind: 'failed', reason: 'denied' })
    const changed = folderFiles().files
    changed.update = vi.fn(async () => ({ reason: 'changed' as const }))
    expect(await parts(changed).team.save(ROOT, emptyCostData())).toEqual({ kind: 'failed', reason: 'io' })
    const noFolder = folderFiles().files
    noFolder.update = vi.fn(async () => ({ reason: 'missing' as const }))
    noFolder.makeFolder = vi.fn(async () => ({ reason: 'no-space' as const }))
    expect(await parts(noFolder).team.save(ROOT, emptyCostData())).toEqual({ kind: 'failed', reason: 'no-space' })
  })

  it('hängt die Kennung an, wenn ein anderer Rechner schon so heißt; beide sehen einander', async () => {
    const { files, stored } = folderFiles({ 'rechner.json': snapshotOf('Rechner', 'bbbb-anderer') })
    const { team } = parts(files)
    expect(await team.save(ROOT, emptyCostData())).toEqual({
      kind: 'saved',
      file: '.minimap/usage/rechner-aaaa1111.json'
    })
    expect([...stored.keys()].sort()).toEqual(['rechner-aaaa1111.json', 'rechner.json'])
    expect((await team.others(ROOT)).map((one) => one.machineId)).toEqual(['bbbb-anderer'])
    const other = parts(files, { label: 'Rechner', machineId: 'bbbb-anderer' }).team
    expect((await other.others(ROOT)).map((one) => one.machineId)).toEqual(['aaaa1111-2222'])
  })

  it('ersetzt nach einer neuen Bezeichnung die alte eigene Datei, auch eine von vor der Bezeichnung', async () => {
    const { files, stored } = folderFiles({
      'rechner.json': snapshotOf('rechner'),
      'alt.json': snapshotOf('Alt', 'aaaa1111-2222'),
      'fremd.json': snapshotOf('Fremd', 'cccc')
    })
    const { team } = parts(files, { label: 'Büro', machineId: 'aaaa1111-2222' })
    // Vor dem Speichern gelten beide alten eigenen Dateien nicht als fremde Rechner.
    expect((await team.others(ROOT)).map((one) => one.machine)).toEqual(['Fremd'])
    expect(await team.save(ROOT, emptyCostData())).toEqual({ kind: 'saved', file: '.minimap/usage/buro.json' })
    expect([...stored.keys()].sort()).toEqual(['buro.json', 'fremd.json'])
  })

  it('liest ohne Ordner keine Momentaufnahmen', async () => {
    const files = folderFiles().files
    files.list = vi.fn(async () => ({ reason: 'missing' as const }))
    expect(await parts(files).team.others(ROOT)).toEqual([])
  })
})
