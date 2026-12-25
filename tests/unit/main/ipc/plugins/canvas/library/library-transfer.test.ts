import { existsSync, mkdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { createWhiteboardLibrary } from '@src/main/ipc/plugins/canvas/library'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'

// Kopieren und Verschieben zwischen Projekt und Persönlich (whiteboards/07), mit echten Dateizugriffen.
let directory: string
let project: AbsolutePath
let profileFolder: string

function setup(files: EnvironmentFiles = environmentFiles) {
  mkdirSync(profileFolder, { recursive: true })
  const appData = createAppData((file) => join(profileFolder, file), {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
  let next = 0
  return createWhiteboardLibrary({
    files,
    stored: jsonWhiteboards(appData),
    profile: { folder: absolutePath(profileFolder), boards: absolutePath(join(profileFolder, 'whiteboards')) },
    newId: () => `g${++next}`
  })
}

const projectPlace = () => ({ scope: 'project' as const, environment: project })
const personalPlace = { scope: 'personal' as const }
const personalFile = (name: string) => join(profileFolder, 'whiteboards', `${name}.canvas`)
const projectFile = (name: string) => join(project, 'Whiteboards', `${name}.canvas`)

/** Ein Board mit Text, einem Ticket, einer fehlenden Datei, einer Session, einem Profilpfad, einem Link und Ausgaben. */
const board = {
  nodes: [
    { id: 'n1', type: 'text', text: 'Ziele', x: 0, y: 0, width: 200, height: 80, minimap: { outputs: ['geheim'] } },
    {
      id: 'n2',
      type: 'file',
      file: 'docs/plan.md',
      x: 240,
      y: 0,
      width: 200,
      height: 80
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
    { id: 'n5', type: 'file', file: 'C:/Users/luis/AppData/notiz.md', x: 0, y: 240, width: 200, height: 80 },
    { id: 'n6', type: 'link', url: 'file:///C:/Users/luis/privat.txt', x: 240, y: 240, width: 200, height: 80 }
  ],
  edges: [{ id: 'e1', fromNode: 'n1', toNode: 'n4', minimap: { approvals: ['ok'] } }]
}
const boardText = `${JSON.stringify(board, null, '\t')}\n`

async function hashOf(library: ReturnType<typeof setup>, from: 'project' | 'personal', path: string) {
  const preview = await library.transferPreview({
    from: from === 'project' ? projectPlace() : personalPlace,
    to: from === 'project' ? personalPlace : projectPlace(),
    source: { id: path, path: entryPath(path) }
  })
  if (!('ok' in preview)) throw new Error(`Vorschau gescheitert: ${preview.reason}`)
  return preview.hash
}

beforeEach(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-wb-transfer-')))
  project = absolutePath(join(directory, 'projekt'))
  profileFolder = join(directory, 'profil')
  await mkdir(join(project, 'docs'), { recursive: true })
  await writeFile(join(project, 'docs', 'plan.md'), '# Plan\n')
  await writeFile(join(project, 'docs', 'plan.canvas'), boardText)
})
afterEach(() => rm(directory, { recursive: true, force: true }))

describe('Vorschau', () => {
  it('zeigt das Board im Ziel mit Platzhaltern und nennt die ersetzten Bezüge, ohne zu schreiben', async () => {
    const library = setup()
    const preview = await library.transferPreview({
      from: projectPlace(),
      to: personalPlace,
      source: { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') }
    })

    expect(preview).toMatchObject({
      ok: true,
      replaced: [
        { id: 'n3', kind: 'file', label: 'fehlt.md' },
        { id: 'n4', kind: 'session', label: '' },
        { id: 'n5', kind: 'file', label: 'notiz.md' },
        { id: 'n6', kind: 'link', label: '' }
      ]
    })
    if (!('ok' in preview)) return
    for (const secret of ['sess-42', 'Session Planung', 'geheim', 'approvals', 'luis']) {
      expect(preview.text).not.toContain(secret)
    }
    expect(existsSync(personalFile('Plan'))).toBe(false)
  })

  it('nennt den Grund, wenn die Quelle fehlt', async () => {
    const preview = await setup().transferPreview({
      from: projectPlace(),
      to: personalPlace,
      source: { id: 'docs/weg.canvas', path: entryPath('docs/weg.canvas') }
    })
    expect(preview).toEqual({ reason: 'missing' })
  })
})

describe('Kopieren', () => {
  it('legt eine unabhängige Kopie im Profil an; die Quelle bleibt samt Anheftung', async () => {
    const library = setup()
    await library.setView(projectPlace(), 'all', { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas'] })
    const hash = await hashOf(library, 'project', 'docs/plan.canvas')

    const result = await library.transfer(
      {
        from: projectPlace(),
        to: personalPlace,
        source: { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') }
      },
      { name: 'Plan privat', hash, group: undefined, move: false }
    )

    expect(result).toEqual({
      ok: true,
      board: { id: 'Plan privat.canvas', path: 'Plan privat.canvas', name: 'Plan privat', archived: false },
      source: 'kept'
    })
    expect(await readFile(join(project, 'docs', 'plan.canvas'), 'utf8')).toBe(boardText)
    const copy = await readFile(personalFile('Plan privat'), 'utf8')
    const doc = JSON.parse(copy) as typeof board
    // Die vorhandene Datei bleibt als Bezug, alles andere wird neutral.
    expect(doc.nodes.map((node) => [node.id, node.type, node.file])).toEqual([
      ['n1', 'text', undefined],
      ['n2', 'file', 'docs/plan.md'],
      ['n3', 'text', undefined],
      ['n4', 'text', undefined],
      ['n5', 'text', undefined],
      ['n6', 'text', undefined]
    ])
    for (const secret of ['sess-42', 'Session Planung', 'geheim', 'approvals', 'luis']) {
      expect(copy).not.toContain(secret)
    }
    expect((await library.library(projectPlace())).views).toEqual({
      all: { pinned: ['docs/plan.canvas'], order: ['docs/plan.canvas'] }
    })
    expect((await library.library(personalPlace)).boards.map((entry) => entry.path)).toEqual(['Plan privat.canvas'])
  })

  it('lässt die Quelle gleich, wenn die Kopie danach bearbeitet wird', async () => {
    const library = setup()
    const source = { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') }
    const hash = await hashOf(library, 'project', source.path)
    await library.transfer(
      { from: projectPlace(), to: personalPlace, source },
      { name: 'Plan', hash, group: undefined, move: false }
    )

    const path = entryPath('Plan.canvas')
    const read = await library.read(personalPlace, path)
    if (read.kind !== 'text') throw new Error('Kopie nicht lesbar')
    const text = '{"nodes":[],"edges":[]}\n'
    expect(await library.save(personalPlace, { path, baseHash: read.hash, text, create: false })).toMatchObject({
      kind: 'saved'
    })

    expect(await readFile(personalFile('Plan'), 'utf8')).toBe(text)
    expect(await readFile(join(project, 'docs', 'plan.canvas'), 'utf8')).toBe(boardText)
  })

  it('macht einen Verweis auf eine vorhandene Unterhaltung der Inbox zum Platzhalter', async () => {
    await mkdir(join(project, '.minimap/chats/t1'), { recursive: true })
    await writeFile(join(project, '.minimap/chats/t1/m1.md'), 'privat')
    const chat = { id: 'c', type: 'file', file: '.minimap/chats/t1/m1.md', x: 0, y: 0, width: 10, height: 10 }
    await writeFile(join(project, 'chat.canvas'), JSON.stringify({ nodes: [chat], edges: [] }))

    const preview = await setup().transferPreview({
      from: projectPlace(),
      to: personalPlace,
      source: { id: 'chat.canvas', path: entryPath('chat.canvas') }
    })

    expect(preview).toMatchObject({ ok: true, replaced: [{ id: 'c', kind: 'file', label: 'm1.md' }] })
    expect('ok' in preview && preview.text).not.toContain('chats')
  })

  it('rechnet einen Bezug vom Vault des Projektboards auf die Umgebung um', async () => {
    await mkdir(join(project, 'vault', '.obsidian'), { recursive: true })
    await mkdir(join(project, 'vault', 'notes'), { recursive: true })
    await writeFile(join(project, 'vault', 'notes', 'a.md'), '# A\n')
    const vaultBoard = {
      nodes: [{ id: 'a', type: 'file', file: 'notes/a.md', x: 0, y: 0, width: 10, height: 10 }],
      edges: []
    }
    await writeFile(join(project, 'vault', 'b.canvas'), JSON.stringify(vaultBoard))
    const library = setup()
    const hash = await hashOf(library, 'project', 'vault/b.canvas')

    await library.transfer(
      { from: projectPlace(), to: personalPlace, source: { id: 'b', path: entryPath('vault/b.canvas') } },
      { name: 'B', hash, group: undefined, move: false }
    )

    const doc = JSON.parse(await readFile(personalFile('B'), 'utf8')) as typeof vaultBoard
    expect(doc.nodes[0]?.file).toBe('vault/notes/a.md')
  })

  it('weist einen vergebenen Namen ab und überschreibt nichts', async () => {
    mkdirSync(join(profileFolder, 'whiteboards'), { recursive: true })
    await writeFile(personalFile('Plan'), '{"nodes":[],"edges":[]}')
    const library = setup()
    const hash = await hashOf(library, 'project', 'docs/plan.canvas')

    const result = await library.transfer(
      {
        from: projectPlace(),
        to: personalPlace,
        source: { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') }
      },
      { name: 'plan', hash, group: undefined, move: true }
    )

    expect(result).toEqual({ reason: 'exists' })
    expect(await readFile(personalFile('Plan'), 'utf8')).toBe('{"nodes":[],"edges":[]}')
    expect(await readFile(join(project, 'docs', 'plan.canvas'), 'utf8')).toBe(boardText)
  })

  it('schreibt nichts, wenn sich die Quelle seit der Vorschau geändert hat', async () => {
    const library = setup()
    const hash = await hashOf(library, 'project', 'docs/plan.canvas')
    await writeFile(join(project, 'docs', 'plan.canvas'), '{"nodes":[],"edges":[]}')

    const result = await library.transfer(
      {
        from: projectPlace(),
        to: personalPlace,
        source: { id: 'docs/plan.canvas', path: entryPath('docs/plan.canvas') }
      },
      { name: 'Plan', hash, group: undefined, move: true }
    )

    expect(result).toEqual({ reason: 'changed' })
    expect(existsSync(personalFile('Plan'))).toBe(false)
    expect(existsSync(join(project, 'docs', 'plan.canvas'))).toBe(true)
  })
})

describe('Verschieben', () => {
  async function personalBoard(library: ReturnType<typeof setup>) {
    await library.create(personalPlace, 'Idee', project)
    await writeFile(personalFile('Idee'), boardText)
    await library.setView(personalPlace, 'all', { pinned: ['Idee.canvas'], order: ['Idee.canvas', 'Anderes.canvas'] })
    return hashOf(library, 'personal', 'Idee.canvas')
  }

  it('schreibt das Ziel in die Gruppe, entfernt danach die Quelle und ihre Anheftungen; das Ziel ist nicht angeheftet', async () => {
    const library = setup()
    const group = await library.createGroup(projectPlace(), { name: 'Produkt' })
    expect(group).toEqual({ ok: true, id: 'g1' })
    // Ein alter Pin unter dem Pfad des Ziels gilt nicht für das neue Board.
    await library.setView(projectPlace(), 'g1', { pinned: ['Whiteboards/Idee.canvas'], order: [] })
    const hash = await personalBoard(library)

    const result = await library.transfer(
      {
        from: personalPlace,
        to: projectPlace(),
        source: { id: 'Idee.canvas', path: entryPath('Idee.canvas') }
      },
      { name: 'Idee', hash, group: 'g1', move: true }
    )

    expect(result).toEqual({
      ok: true,
      board: {
        id: 'Whiteboards/Idee.canvas',
        path: 'Whiteboards/Idee.canvas',
        name: 'Idee',
        archived: false,
        group: 'g1'
      },
      source: 'removed'
    })
    expect(existsSync(personalFile('Idee'))).toBe(false)
    const target = await library.library(projectPlace())
    expect(target.boards.find((entry) => entry.name === 'Idee')).toMatchObject({ group: 'g1' })
    expect(target.views).toEqual({})
    expect((await library.library(personalPlace)).views).toEqual({ all: { pinned: [], order: ['Anderes.canvas'] } })
    // Vom persönlichen Board aus gilt der Dateibezug ab der Umgebung; im Projekt bleibt er gleich.
    const doc = JSON.parse(await readFile(projectFile('Idee'), 'utf8')) as typeof board
    expect(doc.nodes[1]?.file).toBe('docs/plan.md')
  })

  it('lässt beide Stände stehen, wenn sich die Quelle nicht entfernen lässt', async () => {
    const locked: EnvironmentFiles = {
      ...environmentFiles,
      remove: async (root, entry, options) =>
        entry === 'Idee.canvas' ? { reason: 'locked' } : environmentFiles.remove(root, entry, options)
    }
    const library = setup(locked)
    const hash = await personalBoard(library)

    const result = await library.transfer(
      {
        from: personalPlace,
        to: projectPlace(),
        source: { id: 'Idee.canvas', path: entryPath('Idee.canvas') }
      },
      { name: 'Idee', hash, group: undefined, move: true }
    )

    expect(result).toMatchObject({ ok: true, source: 'remove-failed' })
    expect(await readFile(personalFile('Idee'), 'utf8')).toBe(boardText)
    expect(existsSync(projectFile('Idee'))).toBe(true)
    expect((await library.library(personalPlace)).views['all']?.pinned).toEqual(['Idee.canvas'])
  })

  it('entfernt die Quelle nicht, wenn das Ziel beim Zurücklesen abweicht, und lässt kein eigenes Ziel stehen', async () => {
    const target = 'Whiteboards/Idee.canvas'
    const garbled: EnvironmentFiles = {
      ...environmentFiles,
      readText: async (root, entry, options) => {
        const read = await environmentFiles.readText(root, entry, options)
        return entry === target && 'text' in read ? { ...read, text: '{}' } : read
      }
    }
    const library = setup(garbled)
    const hash = await personalBoard(library)

    const result = await library.transfer(
      { from: personalPlace, to: projectPlace(), source: { id: 'Idee.canvas', path: entryPath('Idee.canvas') } },
      { name: 'Idee', hash, group: undefined, move: true }
    )

    expect(result).toEqual({ reason: 'failed' })
    expect(existsSync(projectFile('Idee'))).toBe(false)
    expect(await readFile(personalFile('Idee'), 'utf8')).toBe(boardText)
    expect((await library.library(personalPlace)).views['all']?.pinned).toEqual(['Idee.canvas'])
  })

  it('entfernt das eigene Ziel wieder, wenn die gewählte Gruppe fehlt, und lässt die Quelle', async () => {
    const library = setup()
    const hash = await personalBoard(library)

    const result = await library.transfer(
      {
        from: personalPlace,
        to: projectPlace(),
        source: { id: 'Idee.canvas', path: entryPath('Idee.canvas') }
      },
      { name: 'Idee', hash, group: 'weg', move: true }
    )

    expect(result).toEqual({ reason: 'gone' })
    expect(existsSync(projectFile('Idee'))).toBe(false)
    expect(existsSync(personalFile('Idee'))).toBe(true)
  })

  it('trägt den Indexeintrag der Quelle aus', async () => {
    const library = setup()
    const hash = await personalBoard(library)
    await library.setArchived(personalPlace, { id: 'Idee.canvas', path: entryPath('Idee.canvas') }, true)

    await library.transfer(
      {
        from: personalPlace,
        to: projectPlace(),
        source: { id: 'Idee.canvas', path: entryPath('Idee.canvas') }
      },
      { name: 'Idee', hash, group: undefined, move: true }
    )

    const index = JSON.parse(await readFile(join(profileFolder, 'whiteboards-personal.json'), 'utf8')) as {
      boards?: Record<string, unknown>
    }
    expect(index.boards).toEqual({})
    // Ohne Gruppe entsteht kein Projektindex.
    expect(existsSync(join(project, '.minimap/whiteboards/index.json'))).toBe(false)
  })
})
