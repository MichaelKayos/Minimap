import { mkdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { fromTemplate } from './from-template.testutil'

// Zwei Profile, die dasselbe Projekt lesen (wie nach einem Git-Abgleich), mit echten Dateizugriffen.
let directory: string
let project: AbsolutePath

function profile(name: string) {
  const folder = join(directory, name)
  mkdirSync(folder, { recursive: true })
  const appData = createAppData((file) => join(folder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  let next = 0
  const library = createWhiteboardLibrary({
    files: environmentFiles,
    stored: jsonWhiteboards(appData),
    profile: { folder: absolutePath(folder), boards: absolutePath(join(folder, 'whiteboards')) },
    newId: () => `${name}-t${++next}`
  })
  return { folder, library }
}

const projectPlace = () => ({ scope: 'project' as const, environment: project })
const templateFile = (name: string) => join(project, '.minimap/whiteboards/templates', `${name}.canvas`)

/** Ein Board mit Text, einem Ticket, einer fehlenden Datei, einer Session, einem Profilpfad und persönlichen Ausgaben. */
const sourceBoard = {
  nodes: [
    { id: 'n1', type: 'text', text: 'Ziele', x: 0, y: 0, width: 200, height: 80, minimap: { outputs: ['geheim'] } },
    {
      id: 'n2',
      type: 'file',
      file: '.scratch/a/issues/01.md',
      x: 240,
      y: 0,
      width: 200,
      height: 80,
      minimap: { ref: { kind: 'ticket' } }
    },
    { id: 'n3', type: 'file', file: 'docs/fehlt.md', x: 0, y: 120, width: 200, height: 80 },
    {
      id: 'n4',
      type: 'text',
      text: 'Session Planung',
      x: 240,
      y: 120,
      width: 200,
      height: 80,
      minimap: { ref: { kind: 'session', id: 'sess-42' } }
    },
    { id: 'n5', type: 'file', file: 'C:/Users/luis/AppData/notiz.md', x: 0, y: 240, width: 200, height: 80 }
  ],
  edges: [{ id: 'e1', fromNode: 'n1', toNode: 'n4', minimap: { approvals: ['ok'] } }]
}
const sourceText = `${JSON.stringify(sourceBoard, null, '\t')}\n`

async function canvasFiles(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  return entries
    .filter((item) => item.isFile() && item.name.endsWith('.canvas'))
    .map((item) =>
      join(item.parentPath, item.name)
        .slice(folder.length + 1)
        .replaceAll('\\', '/')
    )
    .sort()
}

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-vorlagen-')))
  project = absolutePath(join(directory, 'projekt'))
  await mkdir(join(project, 'docs'), { recursive: true })
  await mkdir(join(project, '.scratch/a/issues'), { recursive: true })
  await writeFile(join(project, '.scratch/a/issues/01.md'), '# Ticket\n')
  await writeFile(join(project, 'docs', 'plan.canvas'), sourceText)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Als Vorlage sichern', () => {
  it('schreibt das Layout direkt als eigene Datei und teilt die Projektvorlage mit einem zweiten Profil', async () => {
    const first = profile('p1')
    const saved = await first.library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })

    expect(saved).toEqual({ ok: true, id: 'p1-t1' })
    const shared = await profile('p2').library.library(projectPlace())
    expect(shared.templates).toEqual([
      { id: 'p1-t1', name: 'Retro', path: '.minimap/whiteboards/templates/Retro.canvas' }
    ])
    // Eine Vorlage ist kein Board.
    expect(shared.boards.map((board) => board.path)).toEqual(['docs/plan.canvas'])
    expect(await readFile(join(project, 'docs', 'plan.canvas'), 'utf8')).toBe(sourceText)
  })

  it('behält zulässige Bezüge und macht Sessions, fehlende Dateien und Profilpfade zu Platzhaltern', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })

    const text = await readFile(templateFile('Retro'), 'utf8')
    const doc = JSON.parse(text) as typeof sourceBoard
    expect(doc.nodes.map((node) => [node.id, node.type, node.file])).toEqual([
      ['n1', 'text', undefined],
      ['n2', 'file', '.scratch/a/issues/01.md'],
      ['n3', 'text', undefined],
      ['n4', 'text', undefined],
      ['n5', 'text', undefined]
    ])
    expect(doc.nodes[1]?.minimap).toEqual({ ref: { kind: 'ticket' } })
    for (const secret of ['sess-42', 'Session Planung', 'geheim', 'approvals', 'luis', 'fehlt']) {
      expect(text).not.toContain(secret)
    }
    // Die Datei hält die Schreibweise der Quelle (Tabulatoren).
    expect(text).toContain('\n\t"nodes"')
  })

  it('zeigt vorher genau das, was die Datei danach enthält, und nennt die ersetzten Bezüge, ohne zu schreiben', async () => {
    const { library, folder } = profile('p1')
    const source = entryPath('docs/plan.canvas')

    const preview = await library.previewTemplate(projectPlace(), { source, environment: project })
    expect(preview).toMatchObject({
      ok: true,
      replaced: [
        { id: 'n3', kind: 'file', label: 'fehlt.md' },
        { id: 'n4', kind: 'session', label: '' },
        { id: 'n5', kind: 'file', label: 'notiz.md' }
      ]
    })
    expect(await canvasFiles(project)).toEqual(['docs/plan.canvas'])
    expect(await readdir(folder)).toEqual([])

    await library.saveTemplate(projectPlace(), { source, name: 'Retro', environment: project })
    expect('ok' in preview && preview.text).toBe(await readFile(templateFile('Retro'), 'utf8'))
  })

  it('nennt statt der Vorschau den Grund: fehlendes Board, Vorlage als Quelle', async () => {
    const { library } = profile('p1')
    const preview = (path: string) =>
      library.previewTemplate(projectPlace(), { source: entryPath(path), environment: project })
    expect(await preview('docs/weg.canvas')).toEqual({ reason: 'missing' })
    expect(await preview('.minimap/whiteboards/templates/Retro.canvas')).toEqual({ reason: 'outside' })
  })

  it('weist einen vergebenen Namen ab und lässt Datei und Index, wie sie sind', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    const before = await readFile(templateFile('Retro'), 'utf8')

    expect(
      await library.saveTemplate(projectPlace(), {
        source: entryPath('docs/plan.canvas'),
        name: 'Retro',
        environment: project
      })
    ).toEqual({ refused: 'taken' })
    expect(await readFile(templateFile('Retro'), 'utf8')).toBe(before)
    expect((await library.library(projectPlace())).templates).toHaveLength(1)
    expect(await canvasFiles(join(project, '.minimap'))).toEqual(['whiteboards/templates/Retro.canvas'])
  })

  it('weicht nach einem Umbenennen auf einen freien Dateinamen aus', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    await library.renameTemplate(projectPlace(), 'p1-t1', 'Alt')

    expect(
      await library.saveTemplate(projectPlace(), {
        source: entryPath('docs/plan.canvas'),
        name: 'Retro',
        environment: project
      })
    ).toEqual({ ok: true, id: 'p1-t2' })
    expect((await library.library(projectPlace())).templates.map((one) => [one.name, one.path])).toEqual([
      ['Alt', '.minimap/whiteboards/templates/Retro.canvas'],
      ['Retro', '.minimap/whiteboards/templates/Retro 2.canvas']
    ])
  })

  it('sichert keine Vorlage aus einer Vorlage und kein fehlendes Board', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    const template = entryPath('.minimap/whiteboards/templates/Retro.canvas')

    expect(
      await library.saveTemplate(projectPlace(), { source: template, name: 'B', environment: project })
    ).toMatchObject({ reason: 'outside' })
    expect(
      await library.saveTemplate(projectPlace(), {
        source: entryPath('docs/weg.canvas'),
        name: 'C',
        environment: project
      })
    ).toMatchObject({ reason: 'missing' })
  })
})

describe('Vorlagen bearbeiten, umbenennen, entfernen', () => {
  it('Änderungen an der Vorlage lassen Quelle und bestehende Boards unberührt', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    await fromTemplate(library, projectPlace(), 'Sprint', { id: 'p1-t1', environment: project })
    const board = await readFile(join(project, 'Whiteboards/Sprint.canvas'), 'utf8')
    expect(board).toContain('Ziele')
    const template = entryPath('.minimap/whiteboards/templates/Retro.canvas')
    const read = await library.read(projectPlace(), template)
    if (read.kind !== 'text') throw new Error('Vorlage nicht lesbar')

    const saved = await library.save(projectPlace(), {
      path: template,
      baseHash: read.hash,
      text: '{"nodes":[],"edges":[]}\n',
      create: false
    })
    expect(saved).toMatchObject({ kind: 'saved' })
    expect(await readFile(join(project, 'Whiteboards/Sprint.canvas'), 'utf8')).toBe(board)
    expect(await readFile(join(project, 'docs', 'plan.canvas'), 'utf8')).toBe(sourceText)
  })

  it('benennt nur im Index um und weist einen vergebenen Namen ab', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Start',
      environment: project
    })

    expect(await library.renameTemplate(projectPlace(), 'p1-t1', ' Rückblick ')).toEqual({ ok: true, id: 'p1-t1' })
    expect(await library.renameTemplate(projectPlace(), 'p1-t2', 'rückblick')).toEqual({ refused: 'taken' })
    expect(await library.renameTemplate(projectPlace(), 'weg', 'X')).toEqual({ refused: 'gone' })
    expect((await library.library(projectPlace())).templates.map((one) => [one.id, one.name, one.path])).toEqual([
      ['p1-t1', 'Rückblick', '.minimap/whiteboards/templates/Retro.canvas'],
      ['p1-t2', 'Start', '.minimap/whiteboards/templates/Start.canvas']
    ])
  })

  it('entfernt Eintrag und Datei der Vorlage, nie ein Board', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    // Ein Eintrag, der auf ein Board zeigt, etwa von Hand geschrieben.
    const index = join(project, '.minimap/whiteboards/index.json')
    const raw = JSON.parse(await readFile(index, 'utf8')) as { templates: Record<string, unknown> }
    raw.templates['fremd'] = { name: 'Fremd', path: 'docs/plan.canvas' }
    await writeFile(index, JSON.stringify(raw))

    expect(await library.removeTemplate(projectPlace(), 'p1-t1')).toEqual({ ok: true, id: 'p1-t1' })
    expect(await library.removeTemplate(projectPlace(), 'fremd')).toEqual({ ok: true, id: 'fremd' })
    expect(await library.removeTemplate(projectPlace(), 'p1-t1')).toEqual({ refused: 'gone' })
    expect(await canvasFiles(project)).toEqual(['docs/plan.canvas'])
    expect((await library.library(projectPlace())).templates).toEqual([])
  })
})

describe('Vorlage ohne Datei', () => {
  it('steht weiter in der Liste; Entfernen gibt den Namen frei', async () => {
    const { library } = profile('p1')
    await library.saveTemplate(projectPlace(), {
      source: entryPath('docs/plan.canvas'),
      name: 'Retro',
      environment: project
    })
    await rm(templateFile('Retro'))

    expect((await library.library(projectPlace())).templates.map((one) => one.id)).toEqual(['p1-t1'])
    expect(await library.removeTemplate(projectPlace(), 'p1-t1')).toEqual({ ok: true, id: 'p1-t1' })
    expect(
      await library.saveTemplate(projectPlace(), {
        source: entryPath('docs/plan.canvas'),
        name: 'Retro',
        environment: project
      })
    ).toEqual({ ok: true, id: 'p1-t2' })
  })
})

describe('Persönliche Vorlagen', () => {
  it('bleiben im Profil und gelangen nicht ins Projekt', async () => {
    const { library, folder } = profile('p1')
    await mkdir(join(folder, 'whiteboards'), { recursive: true })
    await writeFile(join(folder, 'whiteboards', 'Ideen.canvas'), sourceText)

    const saved = await library.saveTemplate(
      { scope: 'personal' },
      { source: entryPath('Ideen.canvas'), name: 'Skizze', environment: project }
    )

    expect(saved).toEqual({ ok: true, id: 'p1-t1' })
    const personal = await library.library({ scope: 'personal' })
    expect(personal.templates).toEqual([{ id: 'p1-t1', name: 'Skizze', path: 'templates/Skizze.canvas' }])
    expect(personal.boards.map((board) => board.path)).toEqual(['Ideen.canvas'])
    expect(await canvasFiles(project)).toEqual(['docs/plan.canvas'])
    expect((await profile('p2').library.library({ scope: 'personal' })).templates).toEqual([])
    // Das Ticket der Umgebung bleibt auch persönlich erreichbar.
    const doc = JSON.parse(
      await readFile(join(folder, 'whiteboards/templates/Skizze.canvas'), 'utf8')
    ) as typeof sourceBoard
    expect(doc.nodes[1]?.file).toBe('.scratch/a/issues/01.md')
  })
})
