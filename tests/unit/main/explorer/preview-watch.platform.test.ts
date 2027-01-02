import { absolutePath, type AbsolutePath, entryPath, type EntryPath } from '@src/shared/brands'
import { link, mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import type { FilePreview } from '@src/shared/explorer'
import type { WindowConnection } from '@src/main/ports/connection'
import type { PreviewRead } from '@src/main/explorer/preview'
import { createImageResources } from '@src/main/page/image-resources'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createPreviewWatch, framedUpdates, watchPreview } from '@src/main/explorer/preview-watch'
import { createPreviewTickets } from '@src/main/explorer/preview-tickets'
import { frameAddressOf, frameUrl } from '@src/shared/preview-frame'
import { watchingOf } from '@tests/fakes/file-watching-services'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

let environment: AbsolutePath
let seen: PreviewRead[]
let close: (() => void) | undefined

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-watch-'))))
  seen = []
  close = undefined
})

afterEach(async () => {
  close?.()
  await rm(environment, { recursive: true, force: true })
})

/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }
const tickets = createPreviewTickets()
const { targetOf } = tickets
const images = createImageResources({
  files: environmentFiles,
  scopeOf: scopes.scopeOf,
  rootsOf: () => [],
  registry: { environmentOf: () => ({ path: environment, name: 'Projekt' }) }
})
const { showPreview, begin } = createPreviewWatch({
  images,
  watchingOf: watchingOf({ files: environmentFiles, log }),
  scopeOf: scopes.scopeOf,
  tickets
})

function watch(path: EntryPath): void {
  close = watchPreview(environmentFiles, environment, path, (preview) => seen.push(preview), log, 20)
}

/** Wartet, bis als Letztes dieser Text oder Grund kam. */
async function shows(expected: string): Promise<void> {
  await vi.waitFor(() => {
    const last = seen.at(-1)
    expect(last?.kind === 'text' ? last.text : last?.kind === 'unavailable' ? last.reason : last?.kind).toBe(expected)
  })
}

const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 100))

/**
 * Ersetzt eine Datei wie ein Editor. Unter Windows scheitert das mit EPERM, solange die Vorschau
 * das Ziel gerade liest; Editoren versuchen es dann kurz danach wieder.
 */
async function replace(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EPERM' || attempt === 10) throw error
      await new Promise((done) => setTimeout(done, 20))
    }
  }
}

describe('watchPreview', () => {
  it('behält das Umbenennungsziel, wenn die Datei zwischen stat und Lesen verschwindet', async () => {
    const source = entryPath('alt.md')
    await writeFile(join(environment, source), 'Inhalt')
    let renamed = false
    let missingChecks = 0
    const files = {
      ...environmentFiles,
      async stat(...args: Parameters<typeof environmentFiles.stat>) {
        const found = await environmentFiles.stat(...args)
        if (args[1] !== source) return found
        if ('reason' in found) missingChecks++
        else if (seen.length && !renamed) {
          await replace(join(environment, source), join(environment, 'neu.md'))
          renamed = true
          // stat sah noch die Datei, die anschließende Rechteprüfung bereits den fehlenden Pfad.
          return { ...found, writable: false }
        }
        return found
      }
    }
    close = watchPreview(files, environment, source, (preview) => seen.push(preview), log, 20)
    await vi.waitFor(() => expect(missingChecks).toBeGreaterThan(1))
    expect(seen.slice(1)).toEqual([{ kind: 'unavailable', reason: 'missing', movedTo: 'neu.md' }])
  })

  it('erkennt genau einen umbenannten Markdown-Nachbarn anhand der Dateikennung', async () => {
    await writeFile(join(environment, 'alt.md'), 'Inhalt')
    await writeFile(join(environment, 'gleich.md'), 'Inhalt')
    watch(entryPath('alt.md'))
    await shows('Inhalt')
    await replace(join(environment, 'alt.md'), join(environment, 'neu.md'))
    await shows('missing')
    expect(seen.at(-1)).toMatchObject({ movedTo: 'neu.md' })
  })

  it('bietet bei mehreren harten Verweisen kein geratenes Ziel an', async () => {
    const old = join(environment, 'alt.md')
    await writeFile(old, 'Original')
    await link(old, join(environment, 'zweite.md'))
    watch(entryPath('alt.md'))
    await shows('Original')
    await replace(old, join(environment, 'neue.md'))
    await shows('missing')
    expect(seen.at(-1)).not.toHaveProperty('movedTo')
  })

  it('meldet den Inhalt und jede Änderung, sonst nichts', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    watch(entryPath('a.txt'))
    await shows('eins')
    await pause()
    expect(seen).toHaveLength(1)

    // Gleiche Größe.
    await writeFile(join(environment, 'a.txt'), 'zwei')
    await shows('zwei')
  })

  it('folgt der Datei über Ersetzen, Löschen und Neuanlegen', async () => {
    const folder = join(environment, 'docs')
    await mkdir(folder)
    await writeFile(join(folder, 'a.txt'), 'alt')
    watch(entryPath('docs/a.txt'))
    await shows('alt')

    // So speichern viele Editoren.
    await writeFile(join(folder, 'entwurf'), 'neu')
    await replace(join(folder, 'entwurf'), join(folder, 'a.txt'))
    await shows('neu')

    await rm(folder, { recursive: true })
    await shows('missing')
    await mkdir(folder)
    await writeFile(join(folder, 'a.txt'), 'wieder da')
    await shows('wieder da')
  })

  it('merkt, wenn ein Verweis woanders hinzeigt', async ({ skip }) => {
    await writeFile(join(environment, 'eins.txt'), 'eins')
    await writeFile(join(environment, 'zwei.txt'), 'zwei')
    if (!(await tryFileSymlink(join(environment, 'eins.txt'), join(environment, 'verweis')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    watch(entryPath('verweis'))
    await shows('eins')
    await rm(join(environment, 'verweis'))
    await symlink(join(environment, 'zwei.txt'), join(environment, 'verweis'))
    await shows('zwei')
    await rm(join(environment, 'verweis'))
    await symlink(tmpdir(), join(environment, 'verweis'))
    await shows('outside')
  })

  it('merkt, wenn das Ziel eines Verweises nach außen verschwindet', async ({ skip }) => {
    const away = await realpath(await mkdtemp(join(tmpdir(), 'minimap-away-')))
    try {
      await writeFile(join(away, 'ziel'), 'draußen')
      if (!(await tryFileSymlink(join(away, 'ziel'), join(environment, 'verweis')))) {
        skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
      }
      watch(entryPath('verweis'))
      await shows('outside')
      await rm(join(away, 'ziel'))
      await shows('missing')
      await writeFile(join(away, 'ziel'), 'wieder')
      await shows('outside')
    } finally {
      await rm(away, { recursive: true, force: true })
    }
  })

  it('meldet nach dem Schließen nichts mehr', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    watch(entryPath('a.txt'))
    await shows('eins')
    close?.()
    await writeFile(join(environment, 'a.txt'), 'zwei')
    await pause()
    expect(seen).toHaveLength(1)
  })
})

describe('showPreview', () => {
  it('meldet das Bild nur als Adresse und beendet sie mit dem Feld', async () => {
    const page = createFakeWebContents()
    const name = entryPath('bild.svg')
    await writeFile(join(environment, name), '<svg/>')
    showPreview(environment, 'p1', name, asContents(page))
    close = () => scopes.endScopeOf(asContents(page))
    await vi.waitFor(() => expect(page.send).toHaveBeenCalledOnce())
    const { preview } = page.send.mock.calls[0]![1] as { preview: FilePreview }
    expect(preview).toEqual({ kind: 'image', url: expect.stringMatching(/^minimap-image:/) })
    if (preview.kind !== 'image') return
    expect((await images.respond(preview.url)).status).toBe(200)
    showPreview(environment, 'p1', undefined, asContents(page))
    expect(await images.respond(preview.url)).toEqual({ status: 404 })
  })

  it('sieht nach dem Ende des Fenster-Bereichs nicht mehr nach', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    const send = vi.fn()
    const contents = { isClosed: () => false, send } as unknown as WindowConnection
    showPreview(environment, 'p1', entryPath('a.txt'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))

    scopes.endScopeOf(contents)
    await writeFile(join(environment, 'a.txt'), 'zwei, länger')
    // Länger als ein Prüfabstand.
    await new Promise((done) => setTimeout(done, 700))

    expect(send).toHaveBeenCalledTimes(1)
  })

  it('hält je Feld einen Wächter und räumt ihn ab, wenn das Feld schließt (app-rahmen/46)', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    await writeFile(join(environment, 'b.txt'), 'B')
    const send = vi.fn()
    const contents = { isClosed: () => false, send } as unknown as WindowConnection
    const slotsOf = (path: string): unknown[] =>
      send.mock.calls
        .filter(([, update]) => (update as { path: string }).path === path)
        .map(([, update]) => (update as { slot: string }).slot)
    showPreview(environment, 'p1', entryPath('a.txt'), contents)
    showPreview(environment, 'p7', entryPath('b.txt'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(slotsOf('a.txt')).toEqual(['p1'])
    expect(slotsOf('b.txt')).toEqual(['p7'])

    // Das Feld p7 schließt: Die Oberfläche meldet es ohne Pfad.
    showPreview(environment, 'p7', undefined, contents)
    await writeFile(join(environment, 'b.txt'), 'B, länger')
    await writeFile(join(environment, 'a.txt'), 'zwei, länger')
    await vi.waitFor(() => expect(slotsOf('a.txt')).toEqual(['p1', 'p1']))
    await new Promise((done) => setTimeout(done, 700))
    expect(slotsOf('b.txt')).toEqual(['p7'])
    scopes.endScopeOf(contents)
  })

  it('liest mit einem Worktree als Wurzel die Datei dort, nicht die der Umgebung (worktree-management/23)', async () => {
    const worktree = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-'))))
    try {
      await writeFile(join(environment, 'a.md'), 'Hauptordner')
      await writeFile(join(worktree, 'a.md'), 'Worktree')
      const send = vi.fn()
      const contents = { isClosed: () => false, send } as unknown as WindowConnection
      showPreview(worktree, 'p2', entryPath('a.md'), contents)
      await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
      expect(send.mock.calls[0]![1]).toMatchObject({ slot: 'p2', path: 'a.md', preview: { text: 'Worktree' } })
      showPreview(worktree, 'p2', undefined, contents)
      scopes.endScopeOf(contents)
    } finally {
      await rm(worktree, { recursive: true, force: true })
    }
  })

  it('`begin`: Eine spätere Meldung desselben Feldes macht eine noch wartende Anfrage ungültig', () => {
    const contents = { isClosed: () => false, send: vi.fn() } as unknown as WindowConnection
    const first = begin(contents, 'p3')
    expect(first()).toBe(true)
    // Das Feld schließt, während der Hauptprozess noch die Kopie sucht.
    showPreview(environment, 'p3', undefined, contents)
    expect(first()).toBe(false)
    const second = begin(contents, 'p3')
    const third = begin(contents, 'p3')
    expect(second()).toBe(false)
    expect(third()).toBe(true)
    // Ein anderes Feld zählt nicht.
    begin(contents, 'p4')
    expect(third()).toBe(true)
    scopes.endScopeOf(contents, 'reload')
    expect(third()).toBe(false)
  })

  /** Die Adresse des Rahmens im letzten Update an die Seite. */
  function lastFrameUrl(send: ReturnType<typeof vi.fn>): string | undefined {
    const update = send.mock.calls.at(-1)?.[1] as { preview: FilePreview } | undefined
    return update?.preview.kind === 'text' ? update.preview.frameUrl : undefined
  }

  it('beendet das Ticket einer HTML-Datei mit dem Wechsel der Datei, dem Feld und dem Fenster-Bereich', async () => {
    await writeFile(join(environment, 'a.html'), '<p>a</p>')
    await writeFile(join(environment, 'b.html'), '<p>b</p>')
    const send = vi.fn()
    const contents = { isClosed: () => false, send } as unknown as WindowConnection
    const show = (name?: string): void =>
      showPreview(environment, 'p1', name === undefined ? undefined : entryPath(name), contents)

    show('a.html')
    await vi.waitFor(() => expect(lastFrameUrl(send)).toBeDefined())
    const first = lastFrameUrl(send)!
    expect(targetOf(first)).toEqual({ environmentPath: environment, slot: 'p1', entry: 'a.html' })

    show('b.html')
    expect(targetOf(first)).toBeUndefined()
    await vi.waitFor(() => expect(lastFrameUrl(send)).not.toContain(frameAddressOf(first)!.ticket))
    const second = lastFrameUrl(send)!
    expect(targetOf(second)?.entry).toBe('b.html')

    // Das Feld schließt: Die Oberfläche meldet es ohne Pfad.
    show()
    expect(targetOf(second)).toBeUndefined()

    show('a.html')
    await vi.waitFor(() => expect(lastFrameUrl(send)).not.toContain(frameAddressOf(second)!.ticket))
    const third = lastFrameUrl(send)!
    expect(targetOf(third)?.entry).toBe('a.html')
    scopes.endScopeOf(contents)
    expect(targetOf(third)).toBeUndefined()
  })
})

describe('framedUpdates', () => {
  const text = (body: string): FilePreview => ({ kind: 'text', text: body, truncated: false, hash: body })
  const target = (name: string) => ({ environmentPath: environment, slot: 'p1', entry: entryPath(name) })

  it('gibt Updates einer HTML-Datei mit derselben Adresse und steigender Version weiter', () => {
    const shown: FilePreview[] = []
    const updates = framedUpdates(tickets, target('seite.html'), (preview) => shown.push(preview))
    updates.show(text('eins'))
    updates.show({ kind: 'unavailable', reason: 'missing' })
    updates.show(text('zwei'))

    const [first, gone, again] = shown
    const urlOf = (preview: FilePreview | undefined): string | undefined =>
      preview?.kind === 'text' ? preview.frameUrl : undefined
    const ticket = frameAddressOf(urlOf(first)!)!.ticket
    expect(urlOf(first)).toBe(frameUrl(ticket, 1))
    expect(gone).toEqual({ kind: 'unavailable', reason: 'missing' })
    expect(urlOf(again)).toBe(frameUrl(ticket, 3))
    expect(targetOf(urlOf(again)!)?.entry).toBe('seite.html')

    updates.dispose()
    expect(targetOf(urlOf(again)!)).toBeUndefined()
  })

  it('gibt Updates anderer Dateien unverändert weiter', () => {
    const shown: FilePreview[] = []
    const updates = framedUpdates(tickets, target('notiz.md'), (preview) => shown.push(preview))
    updates.show(text('# Notiz'))
    expect(shown).toEqual([text('# Notiz')])
    updates.dispose()
  })
})
