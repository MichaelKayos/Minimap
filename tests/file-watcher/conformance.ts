/**
 * Konformitätssuite für Adapter des Ports `FileWatcher`, gegen echte Ordner
 * (architecture/46, performance/01). Ein Adapter bringt nur eine Fabrik mit; ein anderer
 * (etwa `notify` in Rust) muss dieselben Fälle bestehen. Die Fabrik soll
 * kurze Abstände wählen, wo der Adapter nach einer fehlenden Wurzel sieht:
 * Die Fälle warten höchstens `WAIT`.
 */
import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileWatch, FileWatcher, WatchEvent, WatchRule } from '../../src/main/ports/file-watcher'

const WAIT = { timeout: 4_000 }

const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

export function fileWatcherConformance(name: string, create: () => FileWatcher): void {
  describe(`FileWatcher (${name})`, () => {
    let watcher: FileWatcher
    let base: string
    let watching: FileWatch | undefined
    let events: WatchEvent[]

    beforeEach(async () => {
      watcher = create()
      base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-file-watcher-')))
      events = []
    })

    afterEach(async () => {
      watching?.close()
      watching = undefined
      await rm(base, { recursive: true, force: true })
    })

    /** Beobachtet und wartet auf `ready`. */
    async function watch(root: string, rule: WatchRule = { depth: 0 }): Promise<void> {
      watching = watcher.watch(root, rule, (event) => events.push(event))
      await vi.waitFor(() => expect(events).toContainEqual({ kind: 'ready' }), WAIT)
      // Ein Rest des ersten Durchlaufs soll nicht als Änderung zählen.
      await pause(150)
      events = []
    }

    const touched = (): string[] => events.flatMap((event) => (event.kind === 'touched' ? [event.path] : []))
    const rescans = (): number => events.filter((event) => event.kind === 'rescan').length

    it('meldet einmal ready und dann Anlegen, Ändern und Löschen mit dem Pfad', async () => {
      const root = join(base, 'root')
      await mkdir(root)
      await watch(root)
      const file = join(root, 'a.txt')

      await writeFile(file, '1')
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
      events = []
      await writeFile(file, '22')
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
      events = []
      await rm(file)
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
      expect(events.some((event) => event.kind === 'ready')).toBe(false)
    })

    it('meldet beim Umbenennen beide Namen', async () => {
      const root = join(base, 'root')
      await mkdir(root)
      await writeFile(join(root, 'alt.txt'), '1')
      await watch(root)

      await rename(join(root, 'alt.txt'), join(root, 'neu.txt'))
      await vi.waitFor(
        () => expect(touched()).toEqual(expect.arrayContaining([join(root, 'alt.txt'), join(root, 'neu.txt')])),
        WAIT
      )
    })

    it('meldet eine atomar ersetzte Datei', async () => {
      const root = join(base, 'root')
      await mkdir(root)
      const file = join(root, 'a.json')
      await writeFile(file, '{}')
      await watch(root)

      await writeFile(`${file}.tmp`, '{"neu":1}')
      await rename(`${file}.tmp`, file)
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
    })

    it('meldet eine Datei, die rasch durch einen gleichnamigen Ordner ersetzt wird', async () => {
      const root = join(base, 'root')
      await mkdir(root)
      const entry = join(root, 'x')
      await writeFile(entry, '1')
      await watch(root)

      await rm(entry)
      await mkdir(entry)
      await vi.waitFor(() => expect(touched()).toContain(entry), WAIT)
    })

    it('beobachtet eine fehlende Wurzel: rescan, sobald sie erscheint, danach die Dateien darin', async () => {
      const root = join(base, 'noch', 'nicht')
      await watch(root)

      await mkdir(root, { recursive: true })
      await vi.waitFor(() => expect(rescans()).toBeGreaterThan(0), WAIT)
      events = []
      await writeFile(join(root, 'a.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'a.txt')), WAIT)
    })

    it('meldet rescan, wenn die Wurzel verschwindet und wenn sie ersetzt wird, und folgt der neuen', async () => {
      const root = join(base, 'root')
      await mkdir(root)
      await watch(root)

      await rm(root, { recursive: true })
      await vi.waitFor(() => expect(rescans()).toBeGreaterThan(0), WAIT)
      await mkdir(root)
      await pause(300)
      events = []

      // Ersetzen in einem Zug, wie git es tut.
      const next = join(base, 'neu')
      await mkdir(next)
      await rm(root, { recursive: true })
      await rename(next, root)
      await vi.waitFor(() => expect(rescans()).toBeGreaterThan(0), WAIT)
      await pause(300)
      events = []
      await writeFile(join(root, 'b.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'b.txt')), WAIT)
    })

    // Windows ersetzt mit `rename` keinen vorhandenen Ordner (EPERM); den Fall dort deckt „gelöscht und ersetzt“ oben ab.
    it('meldet rescan, wenn ein anderer Ordner an die Stelle der Wurzel umbenannt wird, und folgt ihm', async ({
      skip
    }) => {
      skip(process.platform === 'win32', 'nicht unter Windows: `rename` ersetzt dort keinen vorhandenen Ordner')
      const root = join(base, 'root')
      await mkdir(root)
      await watch(root)

      // Ein leerer Ordner lässt sich ohne Löschen ersetzen.
      const next = join(base, 'neu')
      await mkdir(next)
      await rename(next, root)
      await vi.waitFor(() => expect(rescans()).toBeGreaterThan(0), WAIT)
      await pause(150)
      events = []
      await writeFile(join(root, 'c.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'c.txt')), WAIT)
    })

    it('beobachtet eine Datei als Wurzel, auch bevor es sie gibt', async () => {
      await mkdir(join(base, '.minimap'))
      const file = join(base, '.minimap', 'workflow.json')
      await watch(file)

      await writeFile(file, '{}')
      await vi.waitFor(() => expect(rescans()).toBeGreaterThan(0), WAIT)
      await pause(150)
      events = []
      await writeFile(file, '{"a":1}')
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
    })

    it('meldet eine Datei als Wurzel auch nach atomarem Ersetzen weiter', async () => {
      await mkdir(join(base, '.minimap'))
      const file = join(base, '.minimap', 'workflow.json')
      await writeFile(file, '{}')
      await watch(file)

      await writeFile(`${file}.tmp`, '{"a":1}')
      await rename(`${file}.tmp`, file)
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
      await pause(300)
      events = []
      await writeFile(file, '{"a":2}')
      await vi.waitFor(() => expect(touched()).toContain(file), WAIT)
    })

    it('meldet nichts unterhalb der Tiefe', async () => {
      const root = join(base, 'root')
      await mkdir(join(root, 'a', 'b'), { recursive: true })
      await watch(root, { depth: 1 })

      await writeFile(join(root, 'a', 'b', 'tief.txt'), '1')
      await writeFile(join(root, 'a', 'flach.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'a', 'flach.txt')), WAIT)
      await pause(200)
      expect(touched()).not.toContain(join(root, 'a', 'b', 'tief.txt'))
    })

    it('meldet nach der keep-Regel nur, was sie behält', async () => {
      const root = join(base, 'root')
      await mkdir(join(root, 'p', 'behalten'), { recursive: true })
      await mkdir(join(root, 'p', 'anderes'), { recursive: true })
      await watch(root, {
        depth: 2,
        keep: [
          { depth: 1, name: 'behalten' },
          { depth: 2, suffix: '.json' }
        ]
      })

      await writeFile(join(root, 'p', 'anderes', 'a.json'), '1')
      await writeFile(join(root, 'p', 'behalten', 'a.txt'), '1')
      await writeFile(join(root, 'p', 'behalten', 'a.json'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'p', 'behalten', 'a.json')), WAIT)
      await pause(200)
      expect(touched()).not.toContain(join(root, 'p', 'anderes', 'a.json'))
      expect(touched()).not.toContain(join(root, 'p', 'behalten', 'a.txt'))
    })

    it('meldet nach der skip-Regel nichts unter den genannten Namen, in jeder Tiefe', async () => {
      const root = join(base, 'root')
      await mkdir(join(root, 'a', 'node_modules', 'p'), { recursive: true })
      await mkdir(join(root, '.git'), { recursive: true })
      await watch(root, { depth: 4, skip: ['node_modules', '.git'] })

      await writeFile(join(root, 'a', 'node_modules', 'p', 'x.js'), '1')
      await writeFile(join(root, '.git', 'index'), '1')
      await writeFile(join(root, 'a', 'b.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'a', 'b.txt')), WAIT)
      await pause(200)
      expect(touched().filter((path) => path.includes('node_modules') || path.includes('.git'))).toEqual([])
    })

    it('meldet Pfade unter der Wurzel, wie sie genannt wurde, auch durch einen Verweis', async () => {
      const real = join(base, 'echt')
      await mkdir(real)
      const root = join(base, 'verweis')
      await symlink(real, root, process.platform === 'win32' ? 'junction' : 'dir')
      await watch(root)

      await writeFile(join(real, 'a.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(join(root, 'a.txt')), WAIT)
    })

    it('folgt Verweisen unter der Wurzel nur mit followLinks', async () => {
      const real = join(base, 'echt')
      await mkdir(real)
      const root = join(base, 'root')
      await mkdir(root)
      await symlink(real, join(root, 'projekt'), process.platform === 'win32' ? 'junction' : 'dir')
      const inside = join(root, 'projekt', 'a.txt')

      await watch(root, { depth: 1, followLinks: true })
      await writeFile(join(real, 'a.txt'), '1')
      await vi.waitFor(() => expect(touched()).toContain(inside), WAIT)
      watching?.close()

      events = []
      await watch(root, { depth: 1 })
      await writeFile(join(real, 'b.txt'), '1')
      await pause(400)
      expect(touched()).not.toContain(join(root, 'projekt', 'b.txt'))
    })

    it('meldet nach close nichts mehr', async () => {
      const root = join(base, 'root')
      await mkdir(root)
      await watch(root)
      watching?.close()

      await writeFile(join(root, 'a.txt'), '1')
      await rm(root, { recursive: true })
      await pause(400)
      expect(events).toEqual([])
    })
  })
}
