import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileSearchChunk } from '@src/shared/explorer'
import { createFileSearches } from '@src/main/explorer/file-search'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

const subscriber = {}
const emit = (chunk: FileSearchChunk) => chunks.push(chunk)
let service: ReturnType<ReturnType<typeof createFileSearches>>
const start = (id: number, who = subscriber) => service.for({ kind: 'owner' }).start(who, id, emit)
const log = { error: vi.fn(), info: vi.fn() }

let environment: AbsolutePath
let chunks: FileSearchChunk[]

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-file-search-'))))
  chunks = []
  service = createFileSearches({ files: environmentFiles, log })(environment)
})

afterEach(async () => {
  service.dispose?.()
  await rm(environment, { recursive: true, force: true })
})

async function file(path: string, text = ''): Promise<void> {
  await mkdir(join(environment, path, '..'), { recursive: true })
  await writeFile(join(environment, path), text)
}

const done = (searchId: number) =>
  vi.waitFor(() => expect(chunks.some((c) => c.searchId === searchId && c.done)).toBe(true))
const filesOf = (searchId: number): string[] =>
  chunks.filter((chunk) => chunk.searchId === searchId).flatMap((chunk) => chunk.files)

describe('Dateiliste der Suche (dateien/23)', () => {
  it('nennt auch Dateien in .git und node_modules, aber nur Namen, nie Inhalte', async () => {
    await file('README.md', 'Beispielprojekt')
    await file('viele/unter/README.md', '# Unten')
    await file('node_modules/paket/tief-im-paket.js')
    await file('.git/HEAD', 'ref')
    start(7)
    await done(7)
    expect(filesOf(7).toSorted()).toEqual([
      '.git/HEAD',
      'README.md',
      'node_modules/paket/tief-im-paket.js',
      'viele/unter/README.md'
    ])
    // Der Inhalt kommt nirgends vor: Die Suche filtert nur Namen.
    expect(JSON.stringify(chunks)).not.toContain('Beispielprojekt')
    expect(chunks.at(-1)).toMatchObject({ searchId: 7, done: true, truncated: false })
  })

  it('eine neue Liste beendet die frühere, deren Stücke tragen die alte Nummer nicht mehr', async () => {
    await file('a.txt')
    const old = start(1)
    start(4, {})
    start(2)
    old.dispose()
    await done(4)
    expect(filesOf(4)).toEqual(['a.txt'])
    await done(2)
    expect(filesOf(2)).toEqual(['a.txt'])
    expect(chunks.filter((chunk) => chunk.searchId === 1 && chunk.done)).toEqual([])
  })

  it('ein Fehler beendet die Liste mit einem unlesbaren Ordner', async () => {
    const files = {
      ...environmentFiles,
      list: async () => {
        throw new Error('Fehler')
      }
    }
    service = createFileSearches({ files, log })(environment)
    start(6)
    await done(6)
    expect(chunks).toEqual([{ searchId: 6, files: [], done: true, truncated: true, unreadable: 1 }])
  })

  it('nach dem Beenden kommt nichts mehr', async () => {
    await file('a.txt')
    start(3).dispose()
    start(4)
    service.dispose?.()
    start(5)
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(chunks).toEqual([])
  })
})
