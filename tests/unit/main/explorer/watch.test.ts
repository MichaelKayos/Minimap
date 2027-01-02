import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WindowConnection } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExplorerListing } from '@src/shared/explorer'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { fakeFileWatcher, type FakeFileWatcher, type FakeWatch } from '../../../fakes/file-watcher'

/** Der Wächter, von Hand bedient; je Test neu. */
let fake: FakeFileWatcher

import { fileWatchingServices } from '@tests/fakes/file-watching-services'
import { fileWindow } from '@tests/fakes/file-window-gate'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { ExplorerWatch } from '@src/main/explorer/watch'

/** Unter Last (Windows-Runner der CI, Unit-Tests über elf Minuten) reichte die Vorgabe von 1 s nicht. */
const settle = { timeout: 5_000 }

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }

/** Der Explorer eines Falls; das Dateisystem und der Wächter sind beim Bau fest. */
const explorerOf = (files: EnvironmentFiles): ExplorerWatch['showExplorerFolders'] => {
  const registry = { environmentOf: () => ({ path: environment, name: 'Test' }), environmentPages: () => [] }
  const services = fileWatchingServices({ files, watcher: fake, log })
  return fileWindow({
    files,
    watcher: fake,
    log,
    services,
    registry,
    scopeOf: scopes.scopeOf
  }).explorers.showExplorerFolders
}

let show: ExplorerWatch['showExplorerFolders']

const showExplorerFolders = (
  environmentPath: AbsolutePath,
  folders: readonly string[],
  target: WindowConnection
): void =>
  show(
    environmentPath,
    folders.map((folder) => entryPath(folder)),
    target
  )

let environment: AbsolutePath
let listings: ExplorerListing[]
let contents: WindowConnection

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-explorer-watch-'))))
  fake = fakeFileWatcher()
  show = explorerOf(environmentFiles)
  listings = []
  contents = {
    isClosed: () => false,
    send: (_channel: string, listing: ExplorerListing) => listings.push(listing)
  } as unknown as WindowConnection
})

afterEach(async () => {
  scopes.endScopeOf(contents)
  await rm(environment, { recursive: true, force: true })
})

const names = (listing: ExplorerListing | undefined): string[] | undefined =>
  listing?.entries?.map((entry) => entry.name)
const lastNames = (folder: string): string[] | undefined =>
  names(listings.findLast((listing) => listing.folder === folder))
/** Der Wächter hat etwas bemerkt. */
const touched = (watcher: FakeWatch | undefined, name: string): void => watcher?.touch(name)

// Echte Ordner und Verweise: Ein Fall wartet bis zu viermal `settle`, die Vorgabe von 5 s je Test ließ diesen Raum
// unter Last nie zu (Windows-Runner: Zeitüberschreitung vor dem zweiten Warten). Frist wie die IO-Suites.
describe('Der Baum folgt dem Dateisystem (testarchitektur/58)', { timeout: 15_000 }, () => {
  it('meldet den Inhalt beim Zeigen, dann jede Änderung, sonst nichts', async () => {
    await mkdir(join(environment, 'docs'))
    await writeFile(join(environment, 'docs', 'Konzept.md'), '#')
    showExplorerFolders(environment, ['docs'], contents)
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['Konzept.md']), settle)
    await vi.waitFor(() => expect(fake.watches).toHaveLength(1), settle)
    expect(fake.watches[0]!.root).toBe(join(environment, 'docs'))

    await writeFile(join(environment, 'docs', 'neu.md'), '# Eine neue Datei')
    touched(fake.watches[0], 'neu.md')
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['Konzept.md', 'neu.md']), settle)

    await rm(join(environment, 'docs', 'neu.md'))
    touched(fake.watches[0], 'neu.md')
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['Konzept.md']), settle)
    const count = listings.length

    // Dasselbe Ereignis ohne Änderung meldet nichts Neues.
    touched(fake.watches[0], 'Konzept.md')
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(listings).toHaveLength(count)
  })

  it('gibt aufeinanderfolgenden Ständen steigende revision, auch einem wieder aufgeklappten Ordner (architecture/82)', async () => {
    await mkdir(join(environment, 'docs'))
    showExplorerFolders(environment, ['', 'docs'], contents)
    await vi.waitFor(() => expect(listings).toHaveLength(2), settle)
    await writeFile(join(environment, 'docs', 'neu.md'), '')
    touched(
      fake.watches.find((watcher) => watcher.root === join(environment, 'docs')),
      'neu.md'
    )
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['neu.md']), settle)
    // Zugeklappt und wieder aufgeklappt: Der Ordner beginnt neu, der Zähler nicht.
    showExplorerFolders(environment, [''], contents)
    showExplorerFolders(environment, ['', 'docs'], contents)
    await vi.waitFor(() => expect(listings).toHaveLength(4), settle)

    expect(listings.map(({ revision }) => revision)).toEqual([1, 2, 3, 4])
    expect(listings.map(({ folder }) => folder).slice(2)).toEqual(['docs', 'docs'])
  })

  it('schickt dasselbe Listing in anderer Lesereihenfolge nicht noch einmal, ein geändertes schon (testing/26)', async () => {
    await writeFile(join(environment, 'a.md'), '')
    await writeFile(join(environment, 'b.md'), '')
    // Das Dateisystem liefert den Ordner beim zweiten Lesen umgekehrt.
    let reads = 0
    const reversing: EnvironmentFiles = {
      ...environmentFiles,
      list: async (...args) => {
        const found = await environmentFiles.list(...args)
        return Array.isArray(found) && ++reads % 2 === 0 ? found.toReversed() : found
      }
    }
    explorerOf(reversing)(environment, [entryPath('')], contents)
    await vi.waitFor(() => expect(listings).toHaveLength(1), settle)
    const watcher = fake.watches[0]
    touched(watcher, 'a.md')
    await vi.waitFor(() => expect(reads).toBe(2), settle)
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(listings).toHaveLength(1)

    await writeFile(join(environment, 'c.md'), '')
    touched(watcher, 'c.md')
    await vi.waitFor(() => expect(listings).toHaveLength(2), settle)
    expect(listings.map(({ revision }) => revision)).toEqual([1, 2])
  })

  it('beobachtet nur die gezeigten Ordner und beendet den Wächter eines zugeklappten', async () => {
    await mkdir(join(environment, 'docs'))
    await mkdir(join(environment, 'src'))
    showExplorerFolders(environment, ['docs', 'src'], contents)
    await vi.waitFor(() => expect(fake.watches).toHaveLength(2), settle)
    showExplorerFolders(environment, ['src'], contents)
    expect(fake.watches.map(({ root, closed }) => [root, closed]).toSorted()).toEqual([
      [join(environment, 'docs'), true],
      [join(environment, 'src'), false]
    ])
    // Ein bleibender Ordner bekommt keinen zweiten Wächter.
    showExplorerFolders(environment, ['src'], contents)
    expect(fake.watches).toHaveLength(2)
  })

  it('ein Ereignis für einen Ordner lässt auch die gezeigten Ordner darunter neu lesen', async () => {
    await mkdir(join(environment, 'a', 'b'), { recursive: true })
    await writeFile(join(environment, 'a', 'b', 'x.txt'), '')
    showExplorerFolders(environment, ['', 'a/b'], contents)
    await vi.waitFor(() => expect(lastNames('a/b')).toEqual(['x.txt']), settle)
    await vi.waitFor(() => expect(fake.watches).toHaveLength(2), settle)
    await writeFile(join(environment, 'a', 'b', 'y.txt'), '')
    // Das Ereignis kam in der Umgebung für den Eintrag `a`: Auch `a/b` darunter ist davon betroffen.
    touched(
      fake.watches.find((watcher) => watcher.root === environment),
      'a'
    )
    await vi.waitFor(() => expect(lastNames('a/b')).toEqual(['x.txt', 'y.txt']), settle)
    // Derselbe Ordner: kein neuer Wächter.
    expect(fake.watches.map(({ root, closed }) => [root, closed])).toEqual([
      [environment, false],
      [join(environment, 'a', 'b'), false]
    ])
  })

  it('zeigt einen Ordner an, der einen Verweis nach außen ersetzt', async () => {
    const link = join(environment, 'link')
    await symlink(tmpdir(), link, 'junction')
    showExplorerFolders(environment, ['', 'link'], contents)
    await vi.waitFor(() => expect(listings.find((row) => row.folder === 'link')).toBeDefined(), settle)
    expect(lastNames('link')).toBeUndefined()
    await rm(link)
    await mkdir(link)
    await writeFile(join(link, 'neu.md'), 'Neu')
    touched(fake.at(environment), 'link')
    await vi.waitFor(() => expect(lastNames('link')).toEqual(['neu.md']), settle)
  })

  // Unter Windows als Junction: Ordner-Verweise brauchen so keine zusätzlichen Rechte, anderswo zählt der Typ nicht.
  it('hängt den Wächter neu an, wenn ein Verweis auf dem Weg woanders hinzeigt (dateien/30)', async () => {
    await mkdir(join(environment, 'one'))
    await mkdir(join(environment, 'two'))
    await symlink(join(environment, 'one'), join(environment, 'link'), 'junction')
    showExplorerFolders(environment, ['', 'link'], contents)
    await vi.waitFor(() => expect(fake.watches).toHaveLength(2), settle)
    await rm(join(environment, 'link'))
    await symlink(join(environment, 'two'), join(environment, 'link'), 'junction')
    touched(
      fake.watches.find((watcher) => watcher.root === environment),
      'link'
    )
    await vi.waitFor(() => expect(fake.watches).toHaveLength(3), settle)
    expect(fake.watches.map(({ closed }) => closed)).toEqual([false, true, false])
  })

  it('100 Meldungen für einen aufgeklappten Ordner hängen den Wächter höchstens einmal neu an (dateien/30)', async () => {
    await mkdir(join(environment, 'a', 'b'), { recursive: true })
    showExplorerFolders(environment, ['', 'a/b'], contents)
    await vi.waitFor(() => expect(fake.watches).toHaveLength(2), settle)
    const parent = fake.watches.find((watcher) => watcher.root === environment)
    // Ein Agent schreibt unter `a`: Die Umgebung meldet den Eintrag `a` immer wieder.
    for (let i = 0; i < 100; i++) touched(parent, 'a')
    await new Promise((resolve) => setTimeout(resolve, 300))
    const attachments = fake.watches.filter((watcher) => watcher.root === join(environment, 'a', 'b'))
    expect(attachments.length - 1).toBeLessThanOrEqual(1)
  })

  it('meldet einen Ordner, der sich nicht lesen lässt, ohne Einträge', async () => {
    showExplorerFolders(environment, ['fehlt'], contents)
    await vi.waitFor(() => expect(listings).toEqual([{ folder: 'fehlt', revision: 1 }]), settle)
  })

  it('beobachtet einen fehlenden Ordner an seiner Stelle und liest ihn, sobald der Wächter ihn meldet', async () => {
    showExplorerFolders(environment, ['später'], contents)
    await vi.waitFor(() => expect(listings).toEqual([{ folder: 'später', revision: 1 }]), settle)
    const waiting = fake.watches.find((watcher) => watcher.root === join(environment, 'später'))
    expect(waiting?.closed).toBe(false)

    await mkdir(join(environment, 'später'))
    await writeFile(join(environment, 'später', 'a.md'), '')
    waiting?.rescan()
    await vi.waitFor(() => expect(lastNames('später')).toEqual(['a.md']), settle)
  })

  it('endet mit dem Fenster', async () => {
    await mkdir(join(environment, 'docs'))
    showExplorerFolders(environment, ['docs'], contents)
    await vi.waitFor(() => expect(fake.watches).toHaveLength(1), settle)
    scopes.endScopeOf(contents)
    expect(fake.watches[0]!.closed).toBe(true)
  })
})
