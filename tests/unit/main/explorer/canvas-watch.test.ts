import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WebContents } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CanvasState } from '@src/shared/canvas/model'
import type { CanvasFilePreview } from '@src/shared/contract/canvas'
import { PREVIEW_IMAGE_BYTES, type FilePreview } from '@src/shared/explorer'
import { createWindowScopes } from '@src/main/page/window-scope'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import {
  canvasFilesOf,
  createCanvasWatch,
  watchCanvas,
  watchCanvasFiles,
  type CanvasFiles
} from '@src/main/explorer/canvas-watch'

/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())
const { showCanvas, watchFilesOf } = createCanvasWatch()
const log = { error: vi.fn(), info: vi.fn() }

let environment: AbsolutePath
let states: CanvasState[]
let batches: Record<string, CanvasFilePreview>[]
let closers: (() => void)[]

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-canvas-watch-'))))
  states = []
  batches = []
  closers = []
})

afterEach(async () => {
  for (const close of closers) close()
  await rm(environment, { recursive: true, force: true })
})

const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 100))

function textOf(file: CanvasFilePreview | undefined): string | undefined {
  const preview: FilePreview | undefined = file?.preview
  return preview?.kind === 'text' ? preview.text : undefined
}

describe('watchCanvas', () => {
  it('meldet den Inhalt und jede Änderung, sonst nichts', async () => {
    await writeFile(join(environment, 'a.canvas'), 'eins')
    closers.push(
      watchCanvas(environmentFiles, environment, entryPath('a.canvas'), (state) => states.push(state), log, 20)
    )
    await vi.waitFor(() => expect(states.at(-1)).toMatchObject({ kind: 'text', text: 'eins' }))
    await pause()
    expect(states).toHaveLength(1)

    await writeFile(join(environment, 'a.canvas'), 'zwei')
    await vi.waitFor(() => expect(states.at(-1)).toMatchObject({ text: 'zwei' }))
  })

  it('meldet, wenn die Datei fehlt', async () => {
    closers.push(
      watchCanvas(environmentFiles, environment, entryPath('weg.canvas'), (state) => states.push(state), log, 20)
    )
    await vi.waitFor(() => expect(states.at(-1)).toEqual({ kind: 'unavailable', reason: 'missing' }))
  })
})

describe('watchCanvasFiles', () => {
  it('meldet Dateiknoten und ihre Änderungen', async () => {
    await mkdir(join(environment, 'vault', '.obsidian'), { recursive: true })
    await writeFile(join(environment, 'vault', 'a.md'), 'A')
    await writeFile(join(environment, 'vault', 'b.md'), 'B')
    const watcher = watchCanvasFiles(
      environment,
      entryPath('vault/x.canvas'),
      (files) => batches.push(files),
      canvasFilesOf(environmentFiles),
      log,
      20
    )
    closers.push(watcher.close)
    watcher.set(['a.md', 'b.md'])
    await vi.waitFor(() => expect(batches).toHaveLength(2))
    // Ein Ereignis je Datei.
    const first = Object.assign({}, ...batches) as Record<string, CanvasFilePreview>
    expect(Object.keys(first).sort()).toEqual(['a.md', 'b.md'])
    expect(textOf(first['a.md'])).toBe('A')
    // Der aufgelöste Pfad: Vault-Wurzel plus Pfad im Knoten.
    expect(first['a.md']?.path).toBe('vault/a.md')

    await pause()
    expect(batches).toHaveLength(2)

    await writeFile(join(environment, 'vault', 'b.md'), 'B neu')
    // Ein halb geschriebener Zwischenstand kann davor kommen.
    await vi.waitFor(() => expect(textOf(batches.at(-1)?.['b.md'])).toBe('B neu'))
    // Nur der neue Stand.
    for (const batch of batches.slice(2)) expect(Object.keys(batch)).toEqual(['b.md'])
  })

  it('ersetzt die Menge und meldet nur Neues', async () => {
    await writeFile(join(environment, 'a.md'), 'A')
    await writeFile(join(environment, 'b.md'), 'B')
    const watcher = watchCanvasFiles(
      environment,
      entryPath('x.canvas'),
      (files) => batches.push(files),
      canvasFilesOf(environmentFiles),
      log,
      20
    )
    closers.push(watcher.close)
    watcher.set(['a.md'])
    await vi.waitFor(() => expect(batches).toHaveLength(1))
    watcher.set(['a.md', 'b.md'])
    await vi.waitFor(() => expect(batches).toHaveLength(2))
    expect(Object.keys(batches[1] ?? {})).toEqual(['b.md'])
  })

  it('meldet höchstens 50 Dateien', async () => {
    // Mit echten Dateien braucht der erste Durchgang unter Last über eine
    // Sekunde. Hier geht es nur um die Grenze: Dateien im Speicher, Zeit von Hand.
    vi.useFakeTimers()
    try {
      const names = Array.from({ length: 60 }, (_, index) => `n${index}.md`)
      const asked = new Set<string>()
      const inMemory: CanvasFiles = {
        vaultRoot: async () => entryPath(),
        state: async (_, entry) => {
          asked.add(entry)
          return 'fest'
        },
        preview: async (_, entry) => ({ kind: 'text', text: entry, truncated: false, hash: entry })
      }
      const watcher = watchCanvasFiles(
        environment,
        entryPath('x.canvas'),
        (files) => batches.push(files),
        inMemory,
        log,
        20
      )
      closers.push(watcher.close)
      watcher.set(names)
      // Mehrere Prüfabstände: Auch später kommt nichts mehr dazu.
      await vi.advanceTimersByTimeAsync(100)
      expect(batches).toHaveLength(50)
      expect(batches.flatMap((batch) => Object.keys(batch))).toEqual(names.slice(0, 50))
      expect([...asked].sort()).toEqual(names.slice(0, 50).sort())
    } finally {
      vi.useRealTimers()
    }
  })

  it('sendet 50 Bilder an der Größengrenze in je einem Ereignis, nie über einer Vorschau', async () => {
    vi.useFakeTimers()
    try {
      const names = Array.from({ length: 50 }, (_, index) => `n${index}.png`)
      const data = new Uint8Array(PREVIEW_IMAGE_BYTES)
      const inMemory: CanvasFiles = {
        vaultRoot: async () => entryPath(),
        state: async () => 'fest',
        preview: async () => ({ kind: 'image', mimeType: 'image/png', data })
      }
      const watcher = watchCanvasFiles(
        environment,
        entryPath('x.canvas'),
        (files) => batches.push(files),
        inMemory,
        log,
        20
      )
      closers.push(watcher.close)
      watcher.set(names)
      await vi.advanceTimersByTimeAsync(100)
      expect(batches).toHaveLength(50)
      for (const batch of batches) {
        const previews = Object.values(batch)
        expect(previews).toHaveLength(1)
        const preview = previews[0]?.preview
        expect(preview?.kind === 'image' ? preview.data.byteLength : 0).toBeLessThanOrEqual(PREVIEW_IMAGE_BYTES)
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('findet Dateien nicht außerhalb des Ordners', async () => {
    const watcher = watchCanvasFiles(
      environment,
      entryPath('x.canvas'),
      (files) => batches.push(files),
      canvasFilesOf(environmentFiles),
      log,
      20
    )
    closers.push(watcher.close)
    watcher.set(['../geheim.md'])
    await vi.waitFor(() => expect(batches).toHaveLength(1))
    expect(batches[0]?.['../geheim.md']?.preview).toEqual({ kind: 'unavailable', reason: 'missing' })
  })
})

describe('showCanvas', () => {
  function page(): { contents: WebContents; send: ReturnType<typeof vi.fn> } {
    const send = vi.fn()
    return { contents: { isDestroyed: () => false, send } as unknown as WebContents, send }
  }

  it('sieht nach dem Ende des Fenster-Bereichs nicht mehr nach', async () => {
    await writeFile(join(environment, 'a.canvas'), 'eins')
    const { contents, send } = page()
    showCanvas(environmentFiles, environment, 'p1', entryPath('a.canvas'), contents, scopes.scopeOf, log)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))

    scopes.endScopeOf(contents)
    await writeFile(join(environment, 'a.canvas'), 'zwei, länger')
    await new Promise((done) => setTimeout(done, 700))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('beendet beide Wächter ohne Pfad und ignoriert Dateien einer anderen Canvas', async () => {
    await writeFile(join(environment, 'a.canvas'), 'eins')
    await writeFile(join(environment, 'n.md'), 'N')
    const { contents, send } = page()
    showCanvas(environmentFiles, environment, 'p1', entryPath('a.canvas'), contents, scopes.scopeOf, log)
    watchFilesOf(
      environmentFiles,
      environment,
      'p1',
      entryPath('andere.canvas'),
      ['n.md'],
      contents,
      scopes.scopeOf,
      log
    )
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    await new Promise((done) => setTimeout(done, 700))
    expect(send).toHaveBeenCalledTimes(1)

    watchFilesOf(environmentFiles, environment, 'p1', entryPath('a.canvas'), ['n.md'], contents, scopes.scopeOf, log)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(send.mock.calls[1]?.[0]).toBe('canvas.files')

    showCanvas(environmentFiles, environment, 'p1', undefined, contents, scopes.scopeOf, log)
    await writeFile(join(environment, 'n.md'), 'N, länger')
    await writeFile(join(environment, 'a.canvas'), 'drei, länger')
    await new Promise((done) => setTimeout(done, 700))
    expect(send).toHaveBeenCalledTimes(2)
    scopes.endScopeOf(contents)
  })

  it('hält je Feld einen Wächter und räumt ihn ab, wenn das Feld schließt (app-rahmen/46)', async () => {
    await writeFile(join(environment, 'a.canvas'), 'eins')
    await writeFile(join(environment, 'b.canvas'), 'B')
    const { contents, send } = page()
    const slotsOf = (path: string): unknown[] =>
      send.mock.calls
        .filter(([, update]) => (update as { path: string }).path === path)
        .map(([, update]) => (update as { slot: string }).slot)
    showCanvas(environmentFiles, environment, 'p1', entryPath('a.canvas'), contents, scopes.scopeOf, log)
    showCanvas(environmentFiles, environment, 'p7', entryPath('b.canvas'), contents, scopes.scopeOf, log)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(slotsOf('a.canvas')).toEqual(['p1'])
    expect(slotsOf('b.canvas')).toEqual(['p7'])

    // Das Feld p7 schließt: Die Oberfläche meldet es ohne Pfad.
    showCanvas(environmentFiles, environment, 'p7', undefined, contents, scopes.scopeOf, log)
    await writeFile(join(environment, 'b.canvas'), 'B, länger')
    await writeFile(join(environment, 'a.canvas'), 'zwei, länger')
    await vi.waitFor(() => expect(slotsOf('a.canvas')).toEqual(['p1', 'p1']))
    await new Promise((done) => setTimeout(done, 700))
    expect(slotsOf('b.canvas')).toEqual(['p7'])
    scopes.endScopeOf(contents)
  })
})
