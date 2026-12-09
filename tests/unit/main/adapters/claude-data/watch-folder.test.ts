import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileWatch, FileWatcher, WatchEvent, WatchRule } from '../../../../../src/main/ports/file-watcher'
import { watchFolder } from '../../../../../src/main/adapters/claude-data/watch-folder'

let root: string
let on: (event: WatchEvent) => void
let watchedRule: WatchRule | undefined
/** Ob der Griff des Wächters geschlossen wurde. */
let portClosed = false
let updates: { parts: string[]; removed: boolean; size?: number | bigint }[]
const changed = vi.fn()
const logger = { error: vi.fn(), info: vi.fn() }

/** Der Wächter, von Hand bedient. */
const files: FileWatcher = {
  watch(_root, given, listener) {
    watchedRule = given
    on = listener
    portClosed = false
    return {
      close: () => {
        portClosed = true
      }
    }
  }
}

/** Tiefe 0 die Projekte, darin nur `.jsonl` und der Ordner `keep`. */
const rule: WatchRule = {
  depth: 1,
  keep: [
    { depth: 1, suffix: '.jsonl' },
    { depth: 1, name: 'keep' }
  ]
}

const start = (): Promise<FileWatch> =>
  watchFolder(
    root,
    {
      rule,
      update(parts, _file, removed, stats) {
        updates.push({ parts, removed, ...(stats ? { size: stats.size } : {}) })
        return 'geändert'
      }
    },
    changed,
    logger,
    files
  )

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-watch-folder-')))
  updates = []
  changed.mockReset()
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('watchFolder', () => {
  it('geht nach ready selbst durch den Ordner, nach der Regel, ohne Meldung', async () => {
    await mkdir(join(root, 'p', 'tief'), { recursive: true })
    await writeFile(join(root, 'p', 'a.jsonl'), '12')
    await writeFile(join(root, 'p', 'notiz.txt'), '1')
    await writeFile(join(root, 'p', 'tief', 'b.jsonl'), '1')

    const started = start()
    on({ kind: 'ready' })
    await started

    expect(updates).toEqual([{ parts: ['p', 'a.jsonl'], removed: false, size: 2 }])
    expect(changed).not.toHaveBeenCalled()
  })

  it('folgt Verweisen unter dem Ordner, beim Beobachten und beim Durchgehen', async () => {
    const elsewhere = join(root, '..', `${root.split(/[\\/]/).pop()}-ziel`)
    await mkdir(elsewhere)
    try {
      await writeFile(join(elsewhere, 'a.jsonl'), '1')
      await symlink(elsewhere, join(root, 'p'), process.platform === 'win32' ? 'junction' : 'dir')

      const started = start()
      on({ kind: 'ready' })
      await started

      expect(watchedRule?.followLinks).toBe(true)
      expect(updates).toEqual([{ parts: ['p', 'a.jsonl'], removed: false, size: 1 }])
    } finally {
      await rm(elsewhere, { recursive: true, force: true })
    }
  })

  it('nimmt eine gemeldete Datei auf, nur wenn sie sich geändert hat', async () => {
    await mkdir(join(root, 'p'))
    const started = start()
    on({ kind: 'ready' })
    await started
    const file = join(root, 'p', 'a.jsonl')

    await writeFile(file, '1')
    on({ kind: 'touched', path: file })
    await vi.waitFor(() => expect(changed).toHaveBeenCalledWith('geändert'))
    // Erst fertig schreiben, dann melden: Sonst sieht ein Blick während des Schreibens eine leere Datei.
    await writeFile(file, '123')
    on({ kind: 'touched', path: file })
    on({ kind: 'touched', path: file })
    await vi.waitFor(() => expect(updates).toHaveLength(2))

    await rm(file)
    on({ kind: 'touched', path: file })
    await vi.waitFor(() => expect(updates.at(-1)).toEqual({ parts: ['p', 'a.jsonl'], removed: true }))
    // Die Meldungen gehen der Reihe nach: Die zweite ohne Änderung brachte nichts.
    expect(updates).toEqual([
      { parts: ['p', 'a.jsonl'], removed: false, size: 1 },
      { parts: ['p', 'a.jsonl'], removed: false, size: 3 },
      { parts: ['p', 'a.jsonl'], removed: true }
    ])
  })

  it('nimmt mit einem entfernten Ordner dessen Dateien heraus und liest einen neuen ganz', async () => {
    await mkdir(join(root, 'p'))
    await writeFile(join(root, 'p', 'a.jsonl'), '1')
    const started = start()
    on({ kind: 'ready' })
    await started
    updates = []

    await rm(join(root, 'p'), { recursive: true })
    on({ kind: 'touched', path: join(root, 'p') })
    await vi.waitFor(() => expect(updates).toEqual([{ parts: ['p', 'a.jsonl'], removed: true }]))

    await mkdir(join(root, 'q'))
    await writeFile(join(root, 'q', 'b.jsonl'), '1')
    on({ kind: 'touched', path: join(root, 'q') })
    await vi.waitFor(() => expect(updates.at(-1)).toEqual({ parts: ['q', 'b.jsonl'], removed: false, size: 1 }))
  })

  it('liest bei rescan alles neu und meldet einmal ohne Einzelheit', async () => {
    const started = start()
    on({ kind: 'ready' })
    await started

    await mkdir(join(root, 'p'))
    await writeFile(join(root, 'p', 'a.jsonl'), '1')
    on({ kind: 'rescan' })
    await vi.waitFor(() => expect(changed).toHaveBeenCalledWith())
    expect(changed).toHaveBeenCalledTimes(1)
    expect(updates).toEqual([{ parts: ['p', 'a.jsonl'], removed: false, size: 1 }])
  })

  it('schreibt Fehler des Wächters ins Protokoll', async () => {
    const started = start()
    on({ kind: 'ready' })
    await started
    on({ kind: 'error', message: 'kaputt' })

    expect(logger.error).toHaveBeenCalledWith(`Beobachten von ${root}`, 'kaputt')
  })

  it('gibt den Griff des Wächters zurück; nach close liest und meldet nichts mehr (technik/121)', async () => {
    const started = start()
    on({ kind: 'ready' })
    const watch = await started
    watch.close()
    expect(portClosed).toBe(true)

    await mkdir(join(root, 'p'))
    await writeFile(join(root, 'p', 'a.jsonl'), '1')
    on({ kind: 'touched', path: join(root, 'p', 'a.jsonl') })
    on({ kind: 'rescan' })
    await new Promise((resolve) => setImmediate(resolve))
    expect(updates).toEqual([])
    expect(changed).not.toHaveBeenCalled()
  })
})
