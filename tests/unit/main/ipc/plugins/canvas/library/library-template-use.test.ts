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

// Ein Board aus einer Vorlage anlegen (whiteboard-vorlagen/02), mit echten Dateizugriffen.
let directory: string
let project: AbsolutePath
let folder: string

function library() {
  const appData = createAppData((file) => join(folder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  let next = 0
  return createWhiteboardLibrary({
    files: environmentFiles,
    stored: jsonWhiteboards(appData),
    profile: { folder: absolutePath(folder), boards: absolutePath(join(folder, 'whiteboards')) },
    newId: () => `t${++next}`
  })
}

const projectPlace = () => ({ scope: 'project' as const, environment: project })
const templatePath = (name: string) => join(project, '.minimap/whiteboards/templates', `${name}.canvas`)
const indexPath = () => join(project, '.minimap/whiteboards/index.json')

interface Doc {
  nodes: { id: string; type: string; file?: string; text?: string; minimap?: unknown; [key: string]: unknown }[]
  edges: { id: string; minimap?: unknown; [key: string]: unknown }[]
  metadata?: unknown
}

/** Ein Board mit Text, einem Ticket und einer fehlenden Datei. */
const sourceBoard: Doc = {
  nodes: [
    { id: 'n1', type: 'text', text: 'Ziele', x: 0, y: 0, width: 200, height: 80 },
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
    { id: 'n3', type: 'text', text: 'Weiter', x: 0, y: 120, width: 200, height: 80 }
  ] as Doc['nodes'],
  edges: [{ id: 'e1', fromNode: 'n1', toNode: 'n3' }] as Doc['edges']
}

/** Jede Datei unter `root`, relativ, sortiert. */
async function allFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  return entries
    .filter((item) => item.isFile())
    .map((item) =>
      join(item.parentPath, item.name)
        .slice(root.length + 1)
        .replaceAll('\\', '/')
    )
    .sort()
}

const canvasFiles = async (root: string): Promise<string[]> =>
  (await allFiles(root)).filter((path) => path.endsWith('.canvas'))

/** Sichert das Board als Projektvorlage „Retro“ (ID `t1`). */
async function retro(lib = library()) {
  const saved = await lib.saveTemplate(projectPlace(), {
    source: entryPath('docs/plan.canvas'),
    name: 'Retro',
    environment: project
  })
  expect(saved).toEqual({ ok: true, id: 't1' })
  return lib
}

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-verwenden-')))
  project = absolutePath(join(directory, 'projekt'))
  folder = join(directory, 'profil')
  mkdirSync(folder, { recursive: true })
  await mkdir(join(project, 'docs'), { recursive: true })
  await mkdir(join(project, '.scratch/a/issues'), { recursive: true })
  await writeFile(join(project, '.scratch/a/issues/01.md'), '# Ticket\n')
  await writeFile(join(project, 'docs', 'plan.canvas'), `${JSON.stringify(sourceBoard)}\n`)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Board aus einer Vorlage anlegen', () => {
  it('legt eine unabhängige Kopie unter eigenem Namen an und lässt die Vorlage unverändert', async () => {
    const lib = await retro()
    const before = await readFile(templatePath('Retro'), 'utf8')

    const created = await fromTemplate(lib, projectPlace(), 'Sprint 12', { id: 't1', environment: project })

    const path = 'Whiteboards/Sprint 12.canvas'
    expect(created).toEqual({ board: { id: path, path, name: 'Sprint 12', archived: false } })
    const doc = JSON.parse(await readFile(join(project, path), 'utf8')) as Doc
    expect(doc.nodes.map((node) => [node.id, node.type, node.file])).toEqual([
      ['n1', 'text', undefined],
      ['n2', 'file', '.scratch/a/issues/01.md'],
      ['n3', 'text', undefined]
    ])
    expect(await readFile(templatePath('Retro'), 'utf8')).toBe(before)
    // Bearbeiten der Kopie berührt die Vorlage nicht.
    const read = await lib.read(projectPlace(), entryPath(path))
    if (read.kind !== 'text') throw new Error('Board nicht lesbar')
    await lib.save(projectPlace(), {
      path: entryPath(path),
      baseHash: read.hash,
      text: '{"nodes":[],"edges":[]}\n',
      create: false
    })
    expect(await readFile(templatePath('Retro'), 'utf8')).toBe(before)
    const listed = await lib.library(projectPlace())
    expect(listed.boards.map((board) => board.path).sort()).toEqual([path, 'docs/plan.canvas'])
    expect(listed.templates.map((one) => one.id)).toEqual(['t1'])
  })

  it('prüft die Bezüge am Ziel erneut: Was dort fehlt, wird ein neutraler Platzhalter', async () => {
    const lib = await retro()
    await rm(join(project, '.scratch/a/issues/01.md'))

    const preview = await lib.previewFromTemplate(projectPlace(), { id: 't1', environment: project })
    expect(preview).toMatchObject({ neutral: ['n2'] })
    await fromTemplate(lib, projectPlace(), 'Neu', { id: 't1', environment: project })

    const text = await readFile(join(project, 'Whiteboards/Neu.canvas'), 'utf8')
    const doc = JSON.parse(text) as Doc
    expect(doc.nodes[1]).toMatchObject({ id: 'n2', type: 'text', text: '' })
    expect(text).not.toContain('01.md')
    expect('text' in preview && JSON.parse(preview.text)).toEqual(doc)
  })

  it('legt nichts an, wenn seit der Vorschau ein Bezug wegfiel oder die Vorlage sich änderte', async () => {
    const lib = await retro()
    const choice = { id: 't1', environment: project }
    const hashOf = async () => {
      const preview = await lib.previewFromTemplate(projectPlace(), choice)
      if (!('text' in preview)) throw new Error('Vorschau gescheitert')
      return preview.hash
    }
    const seen = await hashOf()
    expect(await hashOf()).toBe(seen)
    await rm(join(project, '.scratch/a/issues/01.md'))

    expect(await lib.createFromTemplate(projectPlace(), 'Neu', { ...choice, hash: seen })).toEqual({
      refused: 'changed'
    })
    const next = await hashOf()
    await writeFile(templatePath('Retro'), '{"nodes":[],"edges":[]}')
    expect(await lib.createFromTemplate(projectPlace(), 'Neu', { ...choice, hash: next })).toEqual({
      refused: 'changed'
    })
    expect(await canvasFiles(project)).toEqual(['.minimap/whiteboards/templates/Retro.canvas', 'docs/plan.canvas'])

    const last = await hashOf()
    expect(await lib.createFromTemplate(projectPlace(), 'Neu', { ...choice, hash: last })).toMatchObject({
      board: { name: 'Neu' }
    })
  })

  it('die Vorschau schreibt nichts', async () => {
    const lib = await retro()
    const index = await readFile(indexPath(), 'utf8')

    const preview = await lib.previewFromTemplate(projectPlace(), { id: 't1', environment: project })

    expect(preview).toMatchObject({ neutral: [] })
    expect(await canvasFiles(project)).toEqual(['.minimap/whiteboards/templates/Retro.canvas', 'docs/plan.canvas'])
    expect(await readFile(indexPath(), 'utf8')).toBe(index)
  })

  it('überschreibt kein vorhandenes Board', async () => {
    const lib = await retro()
    await mkdir(join(project, 'Whiteboards'))
    await writeFile(join(project, 'Whiteboards/Neu.canvas'), 'eigen')

    expect(await fromTemplate(lib, projectPlace(), 'Neu', { id: 't1', environment: project })).toMatchObject({
      reason: 'exists'
    })
    expect(await readFile(join(project, 'Whiteboards/Neu.canvas'), 'utf8')).toBe('eigen')
  })

  it('startet aus einer Arbeitsvorlage nichts: genau eine Datei, ohne Sessions, Aufträge und Regeln', async () => {
    const lib = await retro()
    const work: Doc = JSON.parse(await readFile(templatePath('Retro'), 'utf8')) as Doc
    work.nodes[0] = {
      ...work.nodes[0],
      minimap: { sessions: ['s1'], jobs: ['j1'], assignment: 'Alex', roles: ['Prüfer'], tickets: ['T-1'] }
    } as Doc['nodes'][0]
    work.metadata = { minimap: { rules: [{ when: 'done' }], approvals: ['ok'] } }
    await writeFile(templatePath('Retro'), JSON.stringify(work))
    const index = await readFile(indexPath(), 'utf8')
    // Projekt und Profil zusammen: Auch ein Ticket, eine Rolle oder eine Session wäre eine neue Datei.
    const before = await allFiles(directory)

    await fromTemplate(lib, projectPlace(), 'Start', { id: 't1', environment: project })

    const text = await readFile(join(project, 'Whiteboards/Start.canvas'), 'utf8')
    for (const word of ['sessions', 'jobs', 'assignment', 'rules', 'approvals', 'roles', 'tickets']) {
      expect(text).not.toContain(word)
    }
    const after = await allFiles(directory)
    expect(after.filter((path) => !before.includes(path))).toEqual(['projekt/Whiteboards/Start.canvas'])
    expect(before.filter((path) => !after.includes(path))).toEqual([])
    expect(await readFile(indexPath(), 'utf8')).toBe(index)
  })
})

describe('Fehlende Vorlage', () => {
  it('meldet eine unbekannte ID oder eine fehlende Datei und schreibt nichts', async () => {
    const lib = await retro()
    expect(await lib.previewFromTemplate(projectPlace(), { id: 'weg', environment: project })).toEqual({
      refused: 'gone'
    })
    await rm(templatePath('Retro'))

    expect(await lib.previewFromTemplate(projectPlace(), { id: 't1', environment: project })).toEqual({
      refused: 'gone'
    })
    expect(await fromTemplate(lib, projectPlace(), 'Neu', { id: 't1', environment: project })).toEqual({
      refused: 'gone'
    })
    expect(await canvasFiles(project)).toEqual(['docs/plan.canvas'])
  })

  it('liest keinen Eintrag, der aus dem Ordner der Vorlagen zeigt', async () => {
    const lib = await retro()
    const raw = JSON.parse(await readFile(indexPath(), 'utf8')) as { templates: Record<string, unknown> }
    raw.templates['fremd'] = { name: 'Fremd', path: 'docs/plan.canvas' }
    await writeFile(indexPath(), JSON.stringify(raw))

    expect(await fromTemplate(lib, projectPlace(), 'Neu', { id: 'fremd', environment: project })).toEqual({
      refused: 'gone'
    })
  })
})

describe('Persönliche Vorlage', () => {
  it('legt im Profil an; ohne Umgebung bleibt kein Dateibezug', async () => {
    const lib = library()
    await mkdir(join(folder, 'whiteboards'), { recursive: true })
    await writeFile(join(folder, 'whiteboards', 'Ideen.canvas'), JSON.stringify(sourceBoard))
    await lib.saveTemplate(
      { scope: 'personal' },
      { source: entryPath('Ideen.canvas'), name: 'Skizze', environment: project }
    )

    const created = await fromTemplate(lib, { scope: 'personal' }, 'Ohne', { id: 't1', environment: undefined })

    expect(created).toMatchObject({ board: { path: 'Ohne.canvas' } })
    const doc = JSON.parse(await readFile(join(folder, 'whiteboards', 'Ohne.canvas'), 'utf8')) as Doc
    expect(doc.nodes[1]).toMatchObject({ id: 'n2', type: 'text', text: '' })
    expect(await canvasFiles(project)).toEqual(['docs/plan.canvas'])
  })
})
