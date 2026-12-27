import { mkdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library/routes'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { Connection } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { whiteboardLibrary } from '@src/shared/contract/whiteboard-library'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

// Zwei Profile (Nutzerdatenordner) und zwei Projekte in einem temporären Ordner, mit echten Dateizugriffen.
let directory: string
let projectA: AbsolutePath
let projectB: AbsolutePath
let environment: AbsolutePath | undefined
const page = fakePage(1)
const watch = { show: vi.fn(), watchFiles: vi.fn(), dispose: vi.fn() }

function profile(name: string, files: EnvironmentFiles = environmentFiles) {
  const folder = join(directory, name)
  // Den Nutzerdatenordner legt Electron an; die App nur `whiteboards/` darin.
  mkdirSync(folder, { recursive: true })
  const appData = createAppData((file) => join(folder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  const route = routeHarness<Connection>((router) =>
    routeWhiteboardLibrary(router, {
      files,
      stored: jsonWhiteboards(appData),
      appFiles: { file: (...parts) => absolutePath(join(folder, ...parts)) },
      registry: { environmentOf: () => (environment ? ({ path: environment } as never) : null) },
      watch,
      saved: vi.fn()
    })
  )
  return { folder, appData, route }
}

const emptyBoard = `${JSON.stringify({ nodes: [], edges: [] }, null, 2)}\n`
const board = (text: string) => JSON.stringify({ nodes: [{ id: 'n', type: 'text', text, x: 0, y: 0 }], edges: [] })

/** Alle Dateien unter einem Ordner, relativ und mit `/`. */
async function filesUnder(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(folder.length + 1)
        .replaceAll('\\', '/')
    )
    .sort()
}

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-whiteboards-')))
  projectA = absolutePath(join(directory, 'projekt-a'))
  projectB = absolutePath(join(directory, 'projekt-b'))
  await mkdir(join(projectA, 'docs'), { recursive: true })
  await mkdir(projectB, { recursive: true })
  await writeFile(join(projectA, 'docs', 'alt.canvas'), emptyBoard)
  environment = projectA
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Speicherbereich Projekt', () => {
  it('legt Boards am Speicherort an und lässt vorhandene Canvas-Dateien an ihrem Ort', async () => {
    const { route } = profile('profil-1')

    expect(await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)).toEqual({
      board: {
        id: 'Whiteboards/Plan.canvas',
        path: 'Whiteboards/Plan.canvas',
        name: 'Plan',
        archived: false
      }
    })
    const library = await route.call(whiteboardLibrary.library, { scope: 'project' }, page)

    expect(library.boards.map((entry) => entry.path)).toEqual(['Whiteboards/Plan.canvas', 'docs/alt.canvas'])
    expect(await filesUnder(projectA)).toEqual(['Whiteboards/Plan.canvas', 'docs/alt.canvas'])
  })

  it('liest, schreibt und öffnet ein Board erneut', async () => {
    const { route } = profile('profil-1')
    const path = 'Whiteboards/Plan.canvas'
    await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)

    const opened = await route.call(whiteboardLibrary.read, { scope: 'project', path }, page)
    if (opened.kind !== 'text') throw new Error('Board nicht lesbar')
    const saved = await route.call(
      whiteboardLibrary.save,
      { scope: 'project', path, baseHash: opened.hash, text: board('Ziel') },
      page
    )
    const reopened = await route.call(whiteboardLibrary.read, { scope: 'project', path }, page)

    expect(saved.kind).toBe('saved')
    expect(reopened).toMatchObject({ kind: 'text', text: board('Ziel') })
  })

  it('schreibt nicht über einen veralteten Stand', async () => {
    const { route } = profile('profil-1')
    const path = 'docs/alt.canvas'
    const opened = await route.call(whiteboardLibrary.read, { scope: 'project', path }, page)
    if (opened.kind !== 'text') throw new Error('Board nicht lesbar')
    await writeFile(join(projectA, 'docs', 'alt.canvas'), board('von außen'))

    const saved = await route.call(
      whiteboardLibrary.save,
      { scope: 'project', path, baseHash: opened.hash, text: board('meins') },
      page
    )

    expect(saved).toMatchObject({ kind: 'changed', state: { kind: 'text', text: board('von außen') } })
  })

  it('zeigt nach dem Wechsel nur die Boards des neuen Projekts und legt dort an', async () => {
    const { route } = profile('profil-1')
    await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)
    environment = projectB

    expect((await route.call(whiteboardLibrary.library, { scope: 'project' }, page)).boards).toEqual([])
    await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)
    expect(await filesUnder(projectB)).toEqual(['Whiteboards/Plan.canvas'])
    expect(await filesUnder(projectA)).toEqual(['Whiteboards/Plan.canvas', 'docs/alt.canvas'])
  })

  it('überschreibt kein gleichnamiges Board (whiteboard-canvas/02)', async () => {
    const { route } = profile('profil-1')
    await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)
    const file = join(projectA, 'Whiteboards', 'Plan.canvas')
    await writeFile(file, board('meins'))

    expect(await route.call(whiteboardLibrary.create, { scope: 'project', name: ' Plan ' }, page)).toEqual({
      reason: 'exists',
      entry: 'Whiteboards/Plan.canvas'
    })
    expect(await readFile(file, 'utf8')).toBe(board('meins'))
  })

  it.each(['../Plan', 'a/b', 'a\\b', 'con', 'a:b', '   '])(
    'legt mit dem Namen „%s“ nichts an (whiteboard-canvas/02)',
    async (name) => {
      const { route } = profile('profil-1')

      expect(await route.call(whiteboardLibrary.create, { scope: 'project', name }, page)).toMatchObject({
        reason: 'outside'
      })
      expect(await filesUnder(projectA)).toEqual(['docs/alt.canvas'])
    }
  )

  it('scheitert ohne Umgebung des Fensters', async () => {
    const { route } = profile('profil-1')
    environment = undefined

    await expect(route.call(whiteboardLibrary.library, { scope: 'project' }, page)).rejects.toThrow()
  })
})

describe('Offenes Board im Editor (whiteboard-canvas/01)', () => {
  it('beobachtet ein Board unter der Wurzel seines Bereichs', () => {
    const { folder, route } = profile('profil-1')
    watch.show.mockClear()
    route.send(whiteboardLibrary.show, { scope: 'project', path: 'docs/alt.canvas' }, page)
    route.send(whiteboardLibrary.show, { scope: 'personal', path: 'Notiz.canvas' }, page)
    route.send(whiteboardLibrary.show, { scope: 'personal' }, page)
    expect(watch.show.mock.calls).toEqual([
      [projectA, 'project', 'docs/alt.canvas', page],
      [join(folder, 'whiteboards'), 'personal', 'Notiz.canvas', page],
      [join(folder, 'whiteboards'), 'personal', undefined, page]
    ])
  })

  it('beobachtet die Dateiknoten in der Umgebung des Fensters, auch auf persönlichen Boards (whiteboard-canvas/04)', () => {
    const { route } = profile('profil-1')
    watch.watchFiles.mockClear()
    route.send(whiteboardLibrary.watchFiles, { scope: 'personal', path: 'Notiz.canvas', files: ['docs/a.md'] }, page)
    expect(watch.watchFiles.mock.calls).toEqual([[projectA, 'personal', 'Notiz.canvas', ['docs/a.md'], page]])
    environment = undefined
    route.send(whiteboardLibrary.watchFiles, { scope: 'project', path: 'a.canvas', files: [] }, page)
    expect(watch.watchFiles).toHaveBeenCalledTimes(1)
  })

  it('beobachtet ohne Umgebung kein Projektboard', () => {
    const { route } = profile('profil-1')
    environment = undefined
    watch.show.mockClear()
    route.send(whiteboardLibrary.show, { scope: 'project', path: 'a.canvas' }, page)
    expect(watch.show).not.toHaveBeenCalled()
  })
})

describe('Speicherbereich Persönlich', () => {
  it('legt Boards im Profil an, nie im Projekt, und behält sie beim Projektwechsel', async () => {
    const { route, folder } = profile('profil-1')

    await route.call(whiteboardLibrary.create, { scope: 'personal', name: 'Notizen' }, page)
    await route.call(
      whiteboardLibrary.setArchived,
      { scope: 'personal', id: 'Notizen.canvas', path: 'Notizen.canvas', archived: true },
      page
    )
    environment = projectB
    const library = await route.call(whiteboardLibrary.library, { scope: 'personal' }, page)

    expect(library.boards).toEqual([{ id: 'Notizen.canvas', path: 'Notizen.canvas', name: 'Notizen', archived: true }])
    expect(await filesUnder(join(folder, 'whiteboards'))).toEqual(['Notizen.canvas'])
    expect(await filesUnder(projectA)).toEqual(['docs/alt.canvas'])
    expect(await filesUnder(projectB)).toEqual([])
  })

  it('liest, schreibt und öffnet ein persönliches Board erneut', async () => {
    const { route } = profile('profil-1')
    await route.call(whiteboardLibrary.create, { scope: 'personal', name: 'Notizen' }, page)
    const opened = await route.call(whiteboardLibrary.read, { scope: 'personal', path: 'Notizen.canvas' }, page)
    if (opened.kind !== 'text') throw new Error('Board nicht lesbar')

    await route.call(
      whiteboardLibrary.save,
      { scope: 'personal', path: 'Notizen.canvas', baseHash: opened.hash, text: board('privat') },
      page
    )
    environment = projectB

    expect(await route.call(whiteboardLibrary.read, { scope: 'personal', path: 'Notizen.canvas' }, page)).toMatchObject(
      {
        kind: 'text',
        text: board('privat')
      }
    )
  })

  it('schreibt ein persönliches Board nicht über einen veralteten Stand', async () => {
    const { route, folder } = profile('profil-1')
    await route.call(whiteboardLibrary.create, { scope: 'personal', name: 'Notizen' }, page)
    const opened = await route.call(whiteboardLibrary.read, { scope: 'personal', path: 'Notizen.canvas' }, page)
    if (opened.kind !== 'text') throw new Error('Board nicht lesbar')
    await writeFile(join(folder, 'whiteboards', 'Notizen.canvas'), board('anderes Fenster'))

    expect(
      await route.call(
        whiteboardLibrary.save,
        { scope: 'personal', path: 'Notizen.canvas', baseHash: opened.hash, text: board('meins') },
        page
      )
    ).toMatchObject({ kind: 'changed', state: { kind: 'text', text: board('anderes Fenster') } })
  })
})

describe('Getrennte Bereiche', () => {
  it('hält gleichnamige Boards unabhängig', async () => {
    const { route } = profile('profil-1')
    await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)
    await route.call(whiteboardLibrary.create, { scope: 'personal', name: 'Plan' }, page)
    const personal = await route.call(whiteboardLibrary.read, { scope: 'personal', path: 'Plan.canvas' }, page)
    if (personal.kind !== 'text') throw new Error('Board nicht lesbar')

    await route.call(
      whiteboardLibrary.save,
      { scope: 'personal', path: 'Plan.canvas', baseHash: personal.hash, text: board('privat') },
      page
    )
    await route.call(
      whiteboardLibrary.setArchived,
      { scope: 'personal', id: 'Plan.canvas', path: 'Plan.canvas', archived: true },
      page
    )

    expect(await readFile(join(projectA, 'Whiteboards/Plan.canvas'), 'utf8')).toBe(emptyBoard)
    expect(
      (await route.call(whiteboardLibrary.library, { scope: 'project' }, page)).boards.every((b) => !b.archived)
    ).toBe(true)
  })

  it('weist ein Ziel außerhalb der Wurzel des Bereichs oder ohne .canvas ab', async () => {
    const { route } = profile('profil-1')
    await writeFile(join(directory, 'fremd.canvas'), emptyBoard)
    const save = (scope: 'project' | 'personal', path: string) =>
      route.call(whiteboardLibrary.save, { scope, path, baseHash: 'x', text: board('fremd'), create: true }, page)

    expect(await save('project', '../fremd.canvas')).toEqual({
      kind: 'failed',
      reason: 'outside',
      entry: '../fremd.canvas'
    })
    expect(await save('personal', '../../fremd.canvas')).toMatchObject({ kind: 'failed', reason: 'outside' })
    expect(await save('project', 'docs/notiz.md')).toEqual({
      kind: 'failed',
      reason: 'outside',
      entry: 'docs/notiz.md'
    })
    expect(await route.call(whiteboardLibrary.read, { scope: 'project', path: '../fremd.canvas' }, page)).toMatchObject(
      {
        kind: 'unavailable'
      }
    )
    expect(await readFile(join(directory, 'fremd.canvas'), 'utf8')).toBe(emptyBoard)
  })

  it('meldet fehlende Schreibrechte, ohne in den anderen Bereich auszuweichen', async () => {
    const denied: EnvironmentFiles = { ...environmentFiles, update: async () => ({ reason: 'denied' }) }
    const { route, folder } = profile('profil-1', denied)

    expect(
      await route.call(
        whiteboardLibrary.save,
        { scope: 'project', path: 'docs/alt.canvas', baseHash: 'x', text: '{}' },
        page
      )
    ).toEqual({ kind: 'failed', reason: 'denied', entry: 'docs/alt.canvas' })
    expect(await route.call(whiteboardLibrary.create, { scope: 'project', name: 'Plan' }, page)).toEqual({
      reason: 'denied',
      entry: 'Whiteboards/Plan.canvas'
    })
    await expect(readdir(join(folder, 'whiteboards'))).rejects.toThrow()
  })

  it('weicht bei abgewiesenem persönlichem Schreiben nicht ins Projekt aus', async () => {
    const denied: EnvironmentFiles = { ...environmentFiles, update: async () => ({ reason: 'denied' }) }
    const { route } = profile('profil-1', denied)

    expect(await route.call(whiteboardLibrary.create, { scope: 'personal', name: 'Notizen' }, page)).toEqual({
      reason: 'denied',
      entry: 'Notizen.canvas'
    })
    expect(
      await route.call(
        whiteboardLibrary.save,
        { scope: 'personal', path: 'Notizen.canvas', baseHash: 'x', text: '{}', create: true },
        page
      )
    ).toEqual({ kind: 'failed', reason: 'denied', entry: 'Notizen.canvas' })
    expect(await filesUnder(projectA)).toEqual(['docs/alt.canvas'])
  })

  it('nimmt Metadaten nur für Canvas-Dateien an', async () => {
    const { route } = profile('profil-1')

    expect(
      await route.call(
        whiteboardLibrary.setArchived,
        { scope: 'project', id: 'x', path: 'docs/notiz.md', archived: true },
        page
      )
    ).toEqual({ reason: 'outside', entry: 'docs/notiz.md' })
    expect(await filesUnder(projectA)).toEqual(['docs/alt.canvas'])
  })
})

describe('Geteilte Metadaten mit zwei Profilen', () => {
  beforeEach(async () => {
    // Testdaten nach einem Git-Abgleich: Board, Gruppenbaum, Zuordnung und Vorlage im Projektindex.
    await mkdir(join(projectA, '.minimap', 'whiteboards'), { recursive: true })
    await writeFile(join(projectA, '.minimap/whiteboards/retro.canvas'), emptyBoard)
    await writeFile(
      join(projectA, '.minimap/whiteboards/index.json'),
      JSON.stringify({
        version: 1,
        boards: { 'b-alt': { path: 'docs/alt.canvas', group: 'g-dev' } },
        groups: { 'g-produkt': { name: 'Produkt' }, 'g-dev': { name: 'Entwicklung', parent: 'g-produkt' } },
        templates: { 't-retro': { name: 'Retro', path: '.minimap/whiteboards/retro.canvas' } }
      })
    )
  })

  it('liest im zweiten Profil Board, Gruppen, Zuordnung und Vorlage, aber nicht die Priorisierung des ersten', async () => {
    const first = profile('profil-1')
    const second = profile('profil-2')
    first.appData.update('whiteboard-views.json', () => ({
      project: { [projectA]: { all: { pinned: ['b-alt'], order: ['b-alt'] } } }
    }))
    await first.route.call(
      whiteboardLibrary.setArchived,
      { scope: 'project', id: 'b-alt', path: 'docs/alt.canvas', archived: true },
      page
    )

    const own = await first.route.call(whiteboardLibrary.library, { scope: 'project' }, page)
    const shared = await second.route.call(whiteboardLibrary.library, { scope: 'project' }, page)

    expect(own.views).toEqual({ all: { pinned: ['b-alt'], order: ['b-alt'] } })
    expect(shared).toMatchObject({
      // Die Vorlage ist kein Board (whiteboard-vorlagen/01).
      boards: [{ id: 'b-alt', path: 'docs/alt.canvas', archived: true, group: 'g-dev' }],
      groups: [
        { id: 'g-dev', name: 'Entwicklung', parent: 'g-produkt' },
        { id: 'g-produkt', name: 'Produkt' }
      ],
      templates: [{ id: 't-retro', name: 'Retro', path: '.minimap/whiteboards/retro.canvas' }],
      views: {}
    })
    const index = await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')
    expect(index).not.toMatch(/pinned|order/)
  })

  it('schreibt Anheftung und Reihenfolge nur ins eigene Profil, nie ins Projekt (whiteboards/05)', async () => {
    const first = profile('profil-1')
    const second = profile('profil-2')
    const before = await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')
    const files = await filesUnder(projectA)

    const written = await first.route.call(
      whiteboardLibrary.setView,
      { scope: 'project', view: 'g-dev', pinned: ['b-alt'], order: ['b-alt'] },
      page
    )

    expect(written).toEqual({ ok: true })
    expect((await first.route.call(whiteboardLibrary.library, { scope: 'project' }, page)).views).toEqual({
      'g-dev': { pinned: ['b-alt'], order: ['b-alt'] }
    })
    expect((await second.route.call(whiteboardLibrary.library, { scope: 'project' }, page)).views).toEqual({})
    expect(await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')).toBe(before)
    expect(await filesUnder(projectA)).toEqual(files)
  })

  it('ändert einen Index einer neueren App nicht', async () => {
    const { route } = profile('profil-1')
    const newer = JSON.stringify({ version: 2, boards: {} })
    await writeFile(join(projectA, '.minimap/whiteboards/index.json'), newer)

    expect(
      await route.call(
        whiteboardLibrary.setArchived,
        { scope: 'project', id: 'b-alt', path: 'docs/alt.canvas', archived: true },
        page
      )
    ).toEqual({ reason: 'read-only', entry: '.minimap/whiteboards/index.json' })
    expect(await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')).toBe(newer)
  })

  it('überschreibt einen unlesbaren Index nicht', async () => {
    const { route } = profile('profil-1')
    const conflict = '<<<<<<< HEAD\n{"boards":{}}\n=======\n{}\n>>>>>>> main\n'
    await writeFile(join(projectA, '.minimap/whiteboards/index.json'), conflict)

    expect(
      await route.call(
        whiteboardLibrary.setArchived,
        { scope: 'project', id: 'b-alt', path: 'docs/alt.canvas', archived: true },
        page
      )
    ).toEqual({ reason: 'read-only', entry: '.minimap/whiteboards/index.json' })
    expect(await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')).toBe(conflict)
    expect((await route.call(whiteboardLibrary.library, { scope: 'project' }, page)).boards).toHaveLength(2)
  })

  it('ändert einen persönlichen Index einer neueren App nicht', async () => {
    const { route, folder } = profile('profil-1')
    const newer = JSON.stringify({ version: 99_999, boards: {} })
    await writeFile(join(folder, 'whiteboards-personal.json'), newer)

    expect(
      await route.call(
        whiteboardLibrary.setArchived,
        { scope: 'personal', id: 'a', path: 'a.canvas', archived: true },
        page
      )
    ).toEqual({ reason: 'read-only', entry: 'a.canvas' })
    expect(await readFile(join(folder, 'whiteboards-personal.json'), 'utf8')).toBe(newer)
  })

  it('liest beim Öffnen, ohne den Index umzuschreiben', async () => {
    const { route } = profile('profil-1')
    const before = await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')

    await route.call(whiteboardLibrary.library, { scope: 'project' }, page)
    await route.call(whiteboardLibrary.read, { scope: 'project', path: 'docs/alt.canvas' }, page)

    expect(await readFile(join(projectA, '.minimap/whiteboards/index.json'), 'utf8')).toBe(before)
  })
})
