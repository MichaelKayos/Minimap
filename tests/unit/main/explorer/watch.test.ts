import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WebContents } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExplorerListing } from '../../../../src/shared/explorer'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import type { EnvironmentFiles } from '../../../../src/main/ports/environment-files'
import type { FileWatcher, WatchEvent } from '../../../../src/main/ports/file-watcher'

/**
 * Der Wächter (Port `FileWatcher`), von Hand bedient: Der Test löst das
 * Ereignis aus, das das Dateisystem sonst nach unbestimmter Zeit melden würde.
 */
interface FakeWatch {
  path: string
  closed: boolean
  on: (event: WatchEvent) => void
}
const fake = { watchers: [] as FakeWatch[] }
const files: FileWatcher = {
  watch(path, _rule, on) {
    const watch: FakeWatch = { path, closed: false, on }
    fake.watchers.push(watch)
    return {
      close: () => {
        watch.closed = true
      }
    }
  }
}

import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'
import { showExplorerFolders as show } from '../../../../src/main/explorer/watch'

/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }
/** Ordnerverweise: unter Windows als Junction, die keine zusätzlichen Rechte braucht. */
const folderLink = process.platform === 'win32' ? 'junction' : 'dir'

const showExplorerFolders = (environmentPath: string, folders: readonly string[], target: WebContents): void =>
  show(environmentFiles, environmentPath, folders, target, scopes.scopeOf, log, files)

let environment: string
let listings: ExplorerListing[]
let contents: WebContents

beforeEach(async () => {
  environment = await realpath(await mkdtemp(join(tmpdir(), 'minimap-explorer-watch-')))
  fake.watchers.length = 0
  listings = []
  contents = {
    isDestroyed: () => false,
    send: (_channel: string, listing: ExplorerListing) => listings.push(listing)
  } as unknown as WebContents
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
const touched = (watcher: FakeWatch | undefined, name: string): void =>
  watcher?.on({ kind: 'touched', path: join(watcher.path, name) })

describe('Der Baum folgt dem Dateisystem (dateien/22)', () => {
  it('meldet den Inhalt beim Zeigen, dann jede Änderung, sonst nichts', async () => {
    await mkdir(join(environment, 'docs'))
    await writeFile(join(environment, 'docs', 'Konzept.md'), '#')
    showExplorerFolders(environment, ['docs'], contents)
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['Konzept.md']))
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(1))
    expect(fake.watchers[0]!.path).toBe(join(environment, 'docs'))

    await writeFile(join(environment, 'docs', 'neu.md'), '# Eine neue Datei')
    touched(fake.watchers[0], 'neu.md')
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['Konzept.md', 'neu.md']))

    await rm(join(environment, 'docs', 'neu.md'))
    touched(fake.watchers[0], 'neu.md')
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['Konzept.md']))
    const count = listings.length

    // Dasselbe Ereignis ohne Änderung meldet nichts Neues.
    touched(fake.watchers[0], 'Konzept.md')
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(listings).toHaveLength(count)
  })

  it('gibt aufeinanderfolgenden Ständen steigende revision, auch einem wieder aufgeklappten Ordner (technik/149)', async () => {
    await mkdir(join(environment, 'docs'))
    showExplorerFolders(environment, ['', 'docs'], contents)
    await vi.waitFor(() => expect(listings).toHaveLength(2))
    await writeFile(join(environment, 'docs', 'neu.md'), '')
    touched(
      fake.watchers.find((watcher) => watcher.path === join(environment, 'docs')),
      'neu.md'
    )
    await vi.waitFor(() => expect(lastNames('docs')).toEqual(['neu.md']))
    // Zugeklappt und wieder aufgeklappt: Der Ordner beginnt neu, der Zähler nicht.
    showExplorerFolders(environment, [''], contents)
    showExplorerFolders(environment, ['', 'docs'], contents)
    await vi.waitFor(() => expect(listings).toHaveLength(4))

    expect(listings.map(({ revision }) => revision)).toEqual([1, 2, 3, 4])
    expect(listings.map(({ folder }) => folder).slice(2)).toEqual(['docs', 'docs'])
  })

  it('schickt dasselbe Listing in anderer Lesereihenfolge nicht noch einmal, ein geändertes schon (technik/155)', async () => {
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
    show(reversing, environment, [''], contents, scopes.scopeOf, log, files)
    await vi.waitFor(() => expect(listings).toHaveLength(1))
    const watcher = fake.watchers[0]
    touched(watcher, 'a.md')
    await vi.waitFor(() => expect(reads).toBe(2))
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(listings).toHaveLength(1)

    await writeFile(join(environment, 'c.md'), '')
    touched(watcher, 'c.md')
    await vi.waitFor(() => expect(listings).toHaveLength(2))
    expect(listings.map(({ revision }) => revision)).toEqual([1, 2])
  })

  it('beobachtet nur die gezeigten Ordner und beendet den Wächter eines zugeklappten', async () => {
    await mkdir(join(environment, 'docs'))
    await mkdir(join(environment, 'src'))
    showExplorerFolders(environment, ['docs', 'src'], contents)
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(2))
    showExplorerFolders(environment, ['src'], contents)
    expect(fake.watchers.map(({ path, closed }) => [path, closed]).toSorted()).toEqual([
      [join(environment, 'docs'), true],
      [join(environment, 'src'), false]
    ])
    // Ein bleibender Ordner bekommt keinen zweiten Wächter.
    showExplorerFolders(environment, ['src'], contents)
    expect(fake.watchers).toHaveLength(2)
  })

  it('ein Ereignis für einen Ordner lässt auch die gezeigten Ordner darunter neu lesen', async () => {
    await mkdir(join(environment, 'a', 'b'), { recursive: true })
    await writeFile(join(environment, 'a', 'b', 'x.txt'), '')
    showExplorerFolders(environment, ['', 'a/b'], contents)
    await vi.waitFor(() => expect(lastNames('a/b')).toEqual(['x.txt']))
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(2))
    await writeFile(join(environment, 'a', 'b', 'y.txt'), '')
    // Das Ereignis kam in der Umgebung für den Eintrag `a`: Auch `a/b` darunter ist davon betroffen.
    touched(
      fake.watchers.find((watcher) => watcher.path === environment),
      'a'
    )
    await vi.waitFor(() => expect(lastNames('a/b')).toEqual(['x.txt', 'y.txt']))
    // Derselbe Ordner: kein neuer Wächter.
    expect(fake.watchers.map(({ path, closed }) => [path, closed])).toEqual([
      [environment, false],
      [join(environment, 'a', 'b'), false]
    ])
  })

  it('hängt den Wächter neu an, wenn ein Verweis auf dem Weg woanders hinzeigt (dateien/30)', async () => {
    await mkdir(join(environment, 'one'))
    await mkdir(join(environment, 'two'))
    await symlink(join(environment, 'one'), join(environment, 'link'), folderLink)
    showExplorerFolders(environment, ['', 'link'], contents)
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(2))
    await rm(join(environment, 'link'))
    await symlink(join(environment, 'two'), join(environment, 'link'), folderLink)
    touched(
      fake.watchers.find((watcher) => watcher.path === environment),
      'link'
    )
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(3))
    expect(fake.watchers.map(({ closed }) => closed)).toEqual([false, true, false])
  })

  it('100 Meldungen für einen aufgeklappten Ordner hängen den Wächter höchstens einmal neu an (dateien/30)', async () => {
    await mkdir(join(environment, 'a', 'b'), { recursive: true })
    showExplorerFolders(environment, ['', 'a/b'], contents)
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(2))
    const parent = fake.watchers.find((watcher) => watcher.path === environment)
    // Ein Agent schreibt unter `a`: Die Umgebung meldet den Eintrag `a` immer wieder.
    for (let i = 0; i < 100; i++) touched(parent, 'a')
    await new Promise((resolve) => setTimeout(resolve, 300))
    const attachments = fake.watchers.filter((watcher) => watcher.path === join(environment, 'a', 'b'))
    expect(attachments.length - 1).toBeLessThanOrEqual(1)
  })

  it('meldet einen Ordner, der sich nicht lesen lässt, ohne Einträge', async () => {
    showExplorerFolders(environment, ['fehlt'], contents)
    await vi.waitFor(() => expect(listings).toEqual([{ folder: 'fehlt', revision: 1 }]))
  })

  it('beobachtet einen fehlenden Ordner an seiner Stelle und liest ihn, sobald der Wächter ihn meldet', async () => {
    showExplorerFolders(environment, ['später'], contents)
    await vi.waitFor(() => expect(listings).toEqual([{ folder: 'später', revision: 1 }]))
    const waiting = fake.watchers.find((watcher) => watcher.path === join(environment, 'später'))
    expect(waiting?.closed).toBe(false)

    await mkdir(join(environment, 'später'))
    await writeFile(join(environment, 'später', 'a.md'), '')
    waiting?.on({ kind: 'rescan' })
    await vi.waitFor(() => expect(lastNames('später')).toEqual(['a.md']))
  })

  it('endet mit dem Fenster', async () => {
    await mkdir(join(environment, 'docs'))
    showExplorerFolders(environment, ['docs'], contents)
    await vi.waitFor(() => expect(fake.watchers).toHaveLength(1))
    scopes.endScopeOf(contents)
    expect(fake.watchers[0]!.closed).toBe(true)
  })
})
