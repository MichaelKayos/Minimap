import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { windowConnectionId, type WindowConnection } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CanvasState } from '@src/shared/canvas/model'
import type { CanvasFilePreview } from '@src/shared/contract/canvas'
import type { FilePreview } from '@src/shared/explorer'
import { createImageResources } from '@src/main/page/image-resources'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import {
  canvasFilesOf,
  createCanvasWatch,
  watchCanvas,
  watchCanvasFiles,
  type CanvasFiles
} from '@src/main/ipc/plugins/canvas/watch'

/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }
const images = createImageResources({
  files: environmentFiles,
  scopeOf: scopes.scopeOf,
  rootsOf: () => [],
  registry: { environmentOf: () => ({ path: environment, name: 'Projekt' }) }
})
const pageForFiles = createFakeWebContents()
const canvasWatch = createCanvasWatch({
  images,
  files: environmentFiles,
  scopeOf: scopes.scopeOf,
  log
})
const { showCanvas, watchFilesOf } = canvasWatch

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
  scopes.endScopeOf(asContents(pageForFiles))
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
      images.forPage(asContents(pageForFiles)),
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
      images.forPage(asContents(pageForFiles)),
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
        images.forPage(asContents(pageForFiles)),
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

  it('sendet 50 Bilder als Adressen in je einem Ereignis', async () => {
    vi.useFakeTimers()
    try {
      const names = Array.from({ length: 50 }, (_, index) => `n${index}.png`)
      const inMemory: CanvasFiles = {
        vaultRoot: async () => entryPath(),
        state: async () => 'fest',
        preview: async () => ({ kind: 'image' })
      }
      const watcher = watchCanvasFiles(
        environment,
        entryPath('x.canvas'),
        (files) => batches.push(files),
        inMemory,
        images.forPage(asContents(pageForFiles)),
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
        expect(preview).toEqual({ kind: 'image', url: expect.stringMatching(/^minimap-image:/) })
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
      images.forPage(asContents(pageForFiles)),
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
  it('gibt eine Bildadresse nur für den beobachteten Knoten aus und widerruft sie beim Wechsel', async () => {
    const contents = createFakeWebContents()
    const canvas = entryPath('x.canvas')
    await writeFile(join(environment, canvas), '{}')
    await writeFile(join(environment, 'bild.svg'), '<svg/>')
    showCanvas(environment, 'p1', canvas, asContents(contents))
    closers.push(() => scopes.endScopeOf(asContents(contents)))
    watchFilesOf(environment, 'p1', canvas, ['bild.svg'], asContents(contents))
    const update = () =>
      contents.send.mock.calls.find(([channel]) => channel === 'canvas.files')?.[1] as
        | { files: Record<string, CanvasFilePreview> }
        | undefined
    await vi.waitFor(() => expect(update()).toBeDefined())
    const preview = update()?.files['bild.svg']?.preview
    expect(preview).toEqual({ kind: 'image', url: expect.stringMatching(/^minimap-image:/) })
    if (preview?.kind !== 'image') return
    expect((await images.respond(preview.url)).status).toBe(200)
    watchFilesOf(environment, 'p1', canvas, [], asContents(contents))
    expect(await images.respond(preview.url)).toEqual({ status: 404 })
  })

  let pages = 0
  function page(): { contents: WindowConnection; send: ReturnType<typeof vi.fn> } {
    const send = vi.fn()
    // Je Seite ihre Kennung: Zwei Seiten haben zwei Bereiche.
    const id = windowConnectionId(1000 + ++pages)
    return { contents: { id, kind: 'window', isClosed: () => false, send } as unknown as WindowConnection, send }
  }

  it('sieht nach dem Ende des Fenster-Bereichs nicht mehr nach', async () => {
    await writeFile(join(environment, 'a.canvas'), 'eins')
    const { contents, send } = page()
    showCanvas(environment, 'p1', entryPath('a.canvas'), contents)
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
    showCanvas(environment, 'p1', entryPath('a.canvas'), contents)
    watchFilesOf(environment, 'p1', entryPath('andere.canvas'), ['n.md'], contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    await new Promise((done) => setTimeout(done, 700))
    expect(send).toHaveBeenCalledTimes(1)

    watchFilesOf(environment, 'p1', entryPath('a.canvas'), ['n.md'], contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(send.mock.calls[1]?.[0]).toBe('canvas.files')

    showCanvas(environment, 'p1', undefined, contents)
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
    showCanvas(environment, 'p1', entryPath('a.canvas'), contents)
    showCanvas(environment, 'p7', entryPath('b.canvas'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(slotsOf('a.canvas')).toEqual(['p1'])
    expect(slotsOf('b.canvas')).toEqual(['p7'])

    // Das Feld p7 schließt: Die Oberfläche meldet es ohne Pfad.
    showCanvas(environment, 'p7', undefined, contents)
    await writeFile(join(environment, 'b.canvas'), 'B, länger')
    await writeFile(join(environment, 'a.canvas'), 'zwei, länger')
    await vi.waitFor(() => expect(slotsOf('a.canvas')).toEqual(['p1', 'p1']))
    await new Promise((done) => setTimeout(done, 700))
    expect(slotsOf('b.canvas')).toEqual(['p7'])
    scopes.endScopeOf(contents)
  })

  it('abgeschaltet sieht keine Canvas eines Fensters mehr nach, und neu entsteht keine (erweiterungen/07)', async () => {
    const notify = vi.fn()
    const dispose = vi.fn()
    const observeActivity = vi.fn(() => ({ notify, dispose }))
    const own = createCanvasWatch({ images, files: environmentFiles, scopeOf: scopes.scopeOf, log, observeActivity })
    await writeFile(join(environment, 'a.canvas'), 'eins')
    const [first, second] = [page(), page()]
    own.showCanvas(environment, 'p1', entryPath('a.canvas'), first.contents)
    own.showCanvas(environment, 'p1', entryPath('a.canvas'), second.contents)
    await vi.waitFor(() => expect(first.send.mock.calls.length + second.send.mock.calls.length).toBe(2))

    expect(observeActivity).toHaveBeenCalledWith(environment, { kind: 'polling', name: 'document', interval: 500 })
    expect(notify).toHaveBeenCalledTimes(2)
    own.dispose()
    expect(dispose).toHaveBeenCalledTimes(2)
    own.showCanvas(environment, 'p2', entryPath('a.canvas'), first.contents)
    await writeFile(join(environment, 'a.canvas'), 'zwei, länger')
    await new Promise((done) => setTimeout(done, 700))
    expect(first.send).toHaveBeenCalledTimes(1)
    expect(second.send).toHaveBeenCalledTimes(1)
    scopes.endScopeOf(first.contents)
    scopes.endScopeOf(second.contents)
  })
})
