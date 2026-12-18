import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WindowConnection } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileSearchChunk } from '@src/shared/explorer'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createFileSearch } from '@src/main/explorer/file-search'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())
const { startFileSearch, stopFileSearch } = createFileSearch()
const log = { error: vi.fn(), info: vi.fn() }

let environment: AbsolutePath
let chunks: FileSearchChunk[]
let contents: WindowConnection

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-file-search-'))))
  chunks = []
  contents = {
    isClosed: () => false,
    send: (_channel: string, chunk: FileSearchChunk) => chunks.push(chunk)
  } as unknown as WindowConnection
})

afterEach(async () => {
  scopes.endScopeOf(contents)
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
    startFileSearch(environmentFiles, environment, 7, contents, scopes.scopeOf, log)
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
    startFileSearch(environmentFiles, environment, 1, contents, scopes.scopeOf, log)
    startFileSearch(environmentFiles, environment, 2, contents, scopes.scopeOf, log)
    await done(2)
    expect(filesOf(2)).toEqual(['a.txt'])
    expect(chunks.filter((chunk) => chunk.searchId === 1 && chunk.done)).toEqual([])
  })

  it('nach dem Beenden kommt nichts mehr', async () => {
    await file('a.txt')
    startFileSearch(environmentFiles, environment, 3, contents, scopes.scopeOf, log)
    stopFileSearch(contents, scopes.scopeOf)
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(chunks).toEqual([])
  })
})
