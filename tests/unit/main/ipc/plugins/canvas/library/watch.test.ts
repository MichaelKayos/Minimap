import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createImageResources } from '@src/main/page/image-resources'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createWhiteboardWatch } from '@src/main/ipc/plugins/canvas/library/watch'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { fakePage, type FakePage } from '@tests/fakes/connection'

const scopes = createConnectionScopes(vi.fn())
const images = createImageResources({
  files: environmentFiles,
  scopeOf: scopes.scopeOf,
  rootsOf: () => [],
  registry: { environmentOf: () => ({ path: root, name: 'Projekt' }) }
})
const { show, watchFiles } = createWhiteboardWatch({
  files: environmentFiles,
  images,
  scopeOf: scopes.scopeOf,
  log: { error: vi.fn() }
})

let root: AbsolutePath
let pages: FakePage[]
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-whiteboard-watch-'))))
  pages = []
})
afterEach(async () => {
  for (const contents of pages) scopes.endScopeOf(contents)
  await rm(root, { recursive: true, force: true })
})

function page(): { contents: FakePage; send: FakePage['send'] } {
  const contents = fakePage(pages.length + 1)
  pages.push(contents)
  return { contents, send: contents.send }
}

describe('createWhiteboardWatch: das offene Board eines Fensters (whiteboard-canvas/01)', () => {
  it('meldet Stand und Änderungen mit Bereich und Pfad', async () => {
    await writeFile(join(root, 'a.canvas'), 'eins')
    const { contents, send } = page()
    show(root, 'personal', entryPath('a.canvas'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    expect(send).toHaveBeenCalledWith('whiteboard-library.update', {
      scope: 'personal',
      path: 'a.canvas',
      state: { kind: 'text', text: 'eins', hash: expect.any(String) }
    })
    await writeFile(join(root, 'a.canvas'), 'zwei, länger')
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(send.mock.calls[1]?.[1]).toMatchObject({ state: { kind: 'text', text: 'zwei, länger' } })
  })

  it('beendet den Wächter ohne Pfad und folgt nie einer Datei ohne .canvas', async () => {
    await writeFile(join(root, 'a.canvas'), 'eins')
    await writeFile(join(root, 'a.md'), 'eins')
    const { contents, send } = page()
    show(root, 'project', entryPath('a.canvas'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    show(root, 'project', undefined, contents)
    show(root, 'project', entryPath('a.md'), contents)
    await writeFile(join(root, 'a.canvas'), 'zwei, länger')
    await new Promise((done) => setTimeout(done, 700))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('abgeschaltet sieht kein Board mehr nach, und neu entsteht keines (erweiterungen/07)', async () => {
    await writeFile(join(root, 'a.canvas'), 'eins')
    const own = createWhiteboardWatch({
      files: environmentFiles,
      images,
      scopeOf: scopes.scopeOf,
      log: { error: vi.fn() }
    })
    const { contents, send } = page()
    own.show(root, 'project', entryPath('a.canvas'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    own.dispose()
    own.show(root, 'project', entryPath('a.canvas'), contents)
    await writeFile(join(root, 'a.canvas'), 'zwei, länger')
    await new Promise((done) => setTimeout(done, 700))
    expect(send).toHaveBeenCalledTimes(1)
  })
})

describe('createWhiteboardWatch: Aktivität der Erweiterung (docs/howto/plugin-aktivitaet.md)', () => {
  it('meldet jeden Stand eines Projektboards und endet mit ihm; ein persönliches Board meldet nichts', async () => {
    const activity = { notify: vi.fn(), dispose: vi.fn() }
    const observeActivity = vi.fn(() => activity)
    const own = createWhiteboardWatch({
      files: environmentFiles,
      images,
      scopeOf: scopes.scopeOf,
      log: { error: vi.fn() },
      observeActivity
    })
    await writeFile(join(root, 'a.canvas'), 'eins')
    const { contents, send } = page()
    own.show(root, 'personal', entryPath('a.canvas'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    expect(observeActivity).not.toHaveBeenCalled()
    own.show(root, 'project', entryPath('a.canvas'), contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(observeActivity.mock.calls).toEqual([[root, { kind: 'polling', name: 'whiteboard', interval: 500 }]])
    expect(activity.notify).toHaveBeenCalledTimes(1)
    own.show(root, 'project', undefined, contents)
    expect(activity.dispose).toHaveBeenCalledTimes(1)
  })
})

describe('createWhiteboardWatch: Dateiknoten des offenen Boards (whiteboard-canvas/04)', () => {
  /** Die gemeldeten Dateiknoten: je Pfad im Knoten das Ziel in der Umgebung und die Art der Vorschau. */
  function filesOf(send: FakePage['send']): Record<string, [string, string]> {
    const found: Record<string, [string, string]> = {}
    for (const [channel, value] of send.mock.calls) {
      if (channel !== 'whiteboard-library.files') continue
      for (const [file, { path, preview }] of Object.entries(
        (value as { files: Record<string, { path: string; preview: { kind: string } }> }).files
      ))
        found[file] = [path, preview.kind]
    }
    return found
  }

  it('liest Dateien eines Projektboards ab seinem Vault und meldet fehlende als solche', async () => {
    await mkdir(join(root, 'vault', '.obsidian'), { recursive: true })
    await writeFile(join(root, 'vault', 'b.canvas'), '{}')
    await writeFile(join(root, 'vault', 'notiz.md'), '# Notiz')
    const { contents, send } = page()
    show(root, 'project', entryPath('vault/b.canvas'), contents)
    watchFiles(root, 'project', entryPath('vault/b.canvas'), ['notiz.md', 'fehlt.md'], contents)
    await vi.waitFor(() =>
      expect(filesOf(send)).toEqual({
        'notiz.md': ['vault/notiz.md', 'text'],
        'fehlt.md': ['vault/fehlt.md', 'unavailable']
      })
    )
    expect(send).toHaveBeenCalledWith(
      'whiteboard-library.files',
      expect.objectContaining({ scope: 'project', path: 'vault/b.canvas' })
    )
  })

  it('liest Dateien eines persönlichen Boards ab der Umgebung, nie aus dem Profil', async () => {
    const profile = join(root, 'profil')
    await mkdir(profile)
    await writeFile(join(profile, 'p.canvas'), '{}')
    await writeFile(join(profile, 'notiz.md'), 'aus dem Profil')
    await writeFile(join(root, 'notiz.md'), 'aus dem Projekt')
    const { contents, send } = page()
    show(absolutePath(profile), 'personal', entryPath('p.canvas'), contents)
    watchFiles(root, 'personal', entryPath('p.canvas'), ['notiz.md', '../profil/p.canvas'], contents)
    await vi.waitFor(() => expect(Object.keys(filesOf(send))).toHaveLength(2))
    expect(filesOf(send)).toEqual({
      'notiz.md': ['notiz.md', 'text'],
      '../profil/p.canvas': ['../profil/p.canvas', 'unavailable']
    })
    const texts = send.mock.calls.flatMap(([, value]) => Object.values((value as { files?: object }).files ?? {}))
    expect(JSON.stringify(texts)).toContain('aus dem Projekt')
    expect(JSON.stringify(texts)).not.toContain('aus dem Profil')
  })

  it('beobachtet nur die Dateien des gezeigten Boards und endet mit ihm', async () => {
    await writeFile(join(root, 'a.canvas'), '{}')
    await writeFile(join(root, 'a.md'), 'A')
    const { contents, send } = page()
    watchFiles(root, 'project', entryPath('a.canvas'), ['a.md'], contents)
    show(root, 'project', entryPath('a.canvas'), contents)
    watchFiles(root, 'personal', entryPath('a.canvas'), ['a.md'], contents)
    await new Promise((done) => setTimeout(done, 100))
    expect(filesOf(send)).toEqual({})
    watchFiles(root, 'project', entryPath('a.canvas'), ['a.md'], contents)
    await vi.waitFor(() => expect(filesOf(send)).toEqual({ 'a.md': ['a.md', 'text'] }))
    show(root, 'project', undefined, contents)
    send.mockClear()
    await writeFile(join(root, 'a.md'), 'A neu, länger')
    await new Promise((done) => setTimeout(done, 700))
    expect(filesOf(send)).toEqual({})
  })
})
