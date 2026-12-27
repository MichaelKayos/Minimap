import { describe, expect, it } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { INKS, QUICK_STYLE, type Board } from '@src/shared/whiteboard/board'
import { createWhiteboardFiles } from '@src/main/whiteboards'
import { CANVAS_EDIT_BYTES } from '@src/shared/canvas/model'
import type { WhiteboardPage } from '@src/shared/whiteboard/saved'
import { memoryFiles } from '../../../fakes/memory-files'

const ROOT = absolutePath('/projekte/nordlicht')
const decoder = new TextDecoder()

const board: Board = {
  strokes: [{ id: 's1', tool: 'pen', points: [1, 2, 30, 40], color: INKS.red, ...QUICK_STYLE }],
  notes: [{ id: 'n1', x: 10, y: 20, text: 'Idee' }]
}
const page: WhiteboardPage = {
  title: 'Sessions',
  view: { kind: 'kept', view: { kind: 'page', page: { kind: 'grid' } } }
}

function setUp(entries: Record<string, string> = {}) {
  const files = memoryFiles(entries)
  const text = (path: string): string | undefined => {
    const data = files.contents().get(path)
    return data && decoder.decode(data)
  }
  return { files, text, whiteboards: createWhiteboardFiles({ files }) }
}

/** Speichert neu und gibt den Eintrag zurück; ein Grund lässt den Test scheitern. */
async function saved(whiteboards: ReturnType<typeof setUp>['whiteboards'], name = 'Skizze') {
  const file = await whiteboards.save(ROOT, { board, target: { kind: 'new', name } })
  if ('reason' in file) throw new Error(file.reason)
  return file
}

describe('Whiteboard speichern: nichts geht verloren', () => {
  it('legt den fehlenden Ordner an und schreibt die Datei; gelesen ist es dasselbe', async () => {
    const { whiteboards, files } = setUp()
    const file = await saved(whiteboards)
    expect(file).toMatchObject({ path: 'Whiteboards/Skizze.canvas', name: 'Skizze' })
    expect([...files.contents().keys()]).toEqual(['Whiteboards/Skizze.canvas'])
    expect(await whiteboards.open(ROOT, file.path)).toEqual({ file, board })
  })

  it('ein vorhandener Name bleibt unberührt', async () => {
    const { whiteboards, text } = setUp({ 'Whiteboards/Skizze.canvas': 'fremd' })
    expect(await whiteboards.save(ROOT, { board, target: { kind: 'new', name: 'Skizze' } })).toEqual({
      reason: 'exists'
    })
    expect(text('Whiteboards/Skizze.canvas')).toBe('fremd')
  })

  it('eine außen geänderte oder gelöschte Datei wird erst nach der Rückfrage überschrieben', async () => {
    const { whiteboards, files, text } = setUp()
    const file = await saved(whiteboards)
    const target = { kind: 'file', path: file.path, version: file.version } as const
    await files.writeText(ROOT, file.path, 'von außen', 'any')
    expect(await whiteboards.save(ROOT, { board, target })).toEqual({ reason: 'changed' })
    expect(text(file.path)).toBe('von außen')
    await files.remove(ROOT, entryPath('Whiteboards'), { recursive: true })
    expect(await whiteboards.save(ROOT, { board, target })).toEqual({ reason: 'changed' })
    expect(text(file.path)).toBeUndefined()
    expect(await whiteboards.save(ROOT, { board, target: { ...target, version: null } })).toMatchObject({
      path: file.path
    })
    expect(await whiteboards.open(ROOT, file.path)).toMatchObject({ board })
  })

  it('mit der Grundlage kommt zusammen, was beide Seiten änderten; die Antwort trägt den neuen Stand', async () => {
    const { whiteboards, files } = setUp()
    const file = await saved(whiteboards)
    const foreign: Board = { ...board, strokes: [...board.strokes, { ...board.strokes[0]!, id: 'fremd' }] }
    const other = { kind: 'file', path: file.path, version: file.version } as const
    await whiteboards.save(ROOT, { board: foreign, target: other })
    const mine: Board = { ...board, notes: [{ id: 'n1', x: 10, y: 20, text: 'Neu' }] }
    expect(await whiteboards.save(ROOT, { board: mine, target: other })).toEqual({ reason: 'changed' })
    const answer = await whiteboards.save(ROOT, { board: mine, target: { ...other, base: board } })
    const both = { strokes: foreign.strokes, notes: mine.notes }
    expect(answer).toMatchObject({ path: file.path, merged: { board: both } })
    const read = await files.readText(ROOT, file.path)
    expect('version' in read && read.version).toBe('version' in answer && answer.version)
    expect(await whiteboards.open(ROOT, file.path)).toMatchObject({ board: both })
  })

  it('schreibt nur gegen den eben gelesenen Stand: Ändert sich die Datei dazwischen, liest es neu', async () => {
    const { whiteboards, files } = setUp()
    const file = await saved(whiteboards)
    const write = async (id: string) => {
      const now = await whiteboards.open(ROOT, file.path)
      if ('reason' in now) throw new Error(now.reason)
      const strokes = [...now.board.strokes, { ...board.strokes[0]!, id }]
      const target = { kind: 'file', path: file.path, version: now.file.version } as const
      await whiteboards.save(ROOT, { board: { ...now.board, strokes }, target })
    }
    await write('erster')
    let raced = false
    const racing = createWhiteboardFiles({
      files: {
        ...files,
        // Erst ist gelesen, dann schreibt der andere, dann kommt das eigene Schreiben.
        readText: async (...args) => {
          const read = await files.readText(...args)
          if (!raced) {
            raced = true
            await write('zweiter')
          }
          return read
        }
      }
    })
    const target = { kind: 'file', path: file.path, version: file.version, base: board } as const
    const answer = await racing.save(ROOT, { board: { ...board, notes: [] }, target })
    const strokes = [{ id: 's1' }, { id: 'erster' }, { id: 'zweiter' }]
    expect(answer).toMatchObject({ merged: { board: { strokes, notes: [] } } })
  })

  it('unlesbar oder gelöscht fragt auch mit Grundlage zuerst, danach entsteht die Datei neu', async () => {
    const { whiteboards, files } = setUp()
    const file = await saved(whiteboards)
    const target = { kind: 'file', path: file.path, version: file.version, base: board } as const
    await files.writeText(ROOT, file.path, 'kaputt', 'any')
    expect(await whiteboards.save(ROOT, { board, target })).toEqual({ reason: 'changed' })
    expect(await whiteboards.save(ROOT, { board, target: { ...target, version: null } })).toHaveProperty('version')
    await files.remove(ROOT, entryPath('Whiteboards'), { recursive: true })
    expect(await whiteboards.save(ROOT, { board, target })).toEqual({ reason: 'changed' })
    expect(await whiteboards.save(ROOT, { board, target: { ...target, version: null } })).toHaveProperty('version')
    expect(await whiteboards.open(ROOT, file.path)).toMatchObject({ board })
  })

  it('Pinsel und Textmarker des Editors behalten ihren Stil, neu angelegt wie nach dem Löschen der Datei', async () => {
    const { whiteboards, files, text } = setUp()
    const styled: Board = {
      strokes: [
        { id: 'm', tool: 'marker', points: [0, 0, 9, 9], color: '#ffd15c', width: 22, opacity: 42, tip: 'flat' },
        { id: 'b', tool: 'brush', points: [1, 1], width: 12, opacity: 80, tip: 'taper' },
        { id: 'u', points: [2, 2, 3, 3], width: 6, opacity: 90, tip: 'chisel' }
      ],
      notes: []
    }
    const file = await whiteboards.save(ROOT, { board: styled, target: { kind: 'new', name: 'Skizze' } })
    if ('reason' in file) throw new Error(file.reason)
    expect(await whiteboards.open(ROOT, file.path)).toEqual({ file, board: styled })
    const first = text(file.path)
    await files.remove(ROOT, entryPath('Whiteboards'), { recursive: true })
    const target = { kind: 'file', path: file.path, version: null } as const
    expect(await whiteboards.save(ROOT, { board: styled, target })).toMatchObject({ path: file.path })
    expect(text(file.path)).toBe(first)
    expect(await whiteboards.open(ROOT, file.path)).toMatchObject({ board: styled })
  })

  it('ein gescheitertes Schreiben nennt den Grund, die Datei bleibt', async () => {
    const { files, text } = setUp()
    const file = await saved(createWhiteboardFiles({ files }))
    const before = text(file.path)
    const full = createWhiteboardFiles({
      files: { ...files, update: () => Promise.resolve({ reason: 'no-space' as const }) }
    })
    const target = { kind: 'file', path: file.path, version: file.version } as const
    expect(await full.save(ROOT, { board: { strokes: [], notes: [] }, target })).toEqual({ reason: 'no-space' })
    expect(text(file.path)).toBe(before)
  })

  it('kein Name und kein Pfad führt aus dem Speicherort oder der Umgebung', async () => {
    const { whiteboards, files } = setUp()
    for (const name of ['../oben', 'a/b', 'a\\b', '..', '', ' ', 'C:x', 'con', 'a.'.padEnd(90, 'x')])
      expect(await whiteboards.save(ROOT, { board, target: { kind: 'new', name } }), name).toEqual({
        reason: 'invalid-name'
      })
    for (const path of ['../oben.canvas', '/tmp/x.canvas', 'C:/x.canvas', 'package.json']) {
      const entry = entryPath(path.startsWith('/') ? `/${path}` : path)
      expect(await whiteboards.save(ROOT, { board, target: { kind: 'file', path: entry, version: null } })).toEqual({
        reason: 'outside'
      })
      expect(await whiteboards.open(ROOT, entry)).toEqual({ reason: 'outside' })
    }
    expect(files.contents().size).toBe(0)
  })

  it('liegt am Speicherort eine Datei statt eines Ordners, bleibt sie', async () => {
    const { whiteboards, text } = setUp({ Whiteboards: 'Text' })
    expect(await whiteboards.save(ROOT, { board, target: { kind: 'new', name: 'Skizze' } })).toEqual({
      reason: 'not-a-file'
    })
    expect(text('Whiteboards')).toBe('Text')
  })
})

describe('Whiteboards der Seiten', () => {
  it('heißen wie ihre Seite; ist der Name vergeben, zählt er weiter', async () => {
    const { whiteboards, text } = setUp({
      'Whiteboards/Sessions.canvas': 'fremd',
      'Whiteboards/Sessions 2.canvas': '{'
    })
    const file = await whiteboards.save(ROOT, { board, target: { kind: 'page', page } })
    expect(file).toMatchObject({ name: 'Sessions 3' })
    expect(text('Whiteboards/Sessions.canvas')).toBe('fremd')
    expect(await whiteboards.list(ROOT)).toMatchObject({ files: [{ ...file, page }] })
  })

  it('ein Ordner, eine zu große Datei und eine, die kein Text ist, zählen als vergeben, auch anders geschrieben', async () => {
    const { whiteboards } = setUp({
      'Whiteboards/sessions.CANVAS': 'x'.repeat(CANVAS_EDIT_BYTES + 1),
      'Whiteboards/Sessions 2.canvas/im Ordner.md': '',
      'Whiteboards/Sessions 3.canvas': '\0'
    })
    const target = { kind: 'page', page } as const
    expect(await whiteboards.save(ROOT, { board, target })).toMatchObject({ name: 'Sessions 4' })
    const taken = { kind: 'new', name: 'Sessions 2' } as const
    expect(await whiteboards.save(ROOT, { board, target: taken })).toEqual({ reason: 'exists' })
  })

  it('liest Speicherort und Ordner einmal, auch wenn der Name oft vergeben ist', async () => {
    const taken = Array.from({ length: 30 }, (_, at) => [
      `Whiteboards/${at ? `Sessions ${at + 1}` : 'Sessions'}.canvas`,
      ''
    ])
    const { files } = setUp(Object.fromEntries(taken))
    const calls = { list: 0, readText: 0 }
    const counting = createWhiteboardFiles({
      files: {
        ...files,
        list: (...args) => (calls.list++, files.list(...args)),
        readText: (...args) => (calls.readText++, files.readText(...args))
      }
    })
    expect(await counting.save(ROOT, { board, target: { kind: 'page', page } })).toMatchObject({ name: 'Sessions 31' })
    // Einmal für die Schreibweise des Speicherorts, einmal für die vergebenen Namen.
    expect(calls).toEqual({ list: 2, readText: 1 })
  })

  it('ein Titel mit verbotenen Zeichen ergibt einen Namen, den Windows kennt', async () => {
    const { whiteboards } = setUp()
    const target = { kind: 'page', page: { title: '../a: "b"?.' } } as const
    expect(await whiteboards.save(ROOT, { board, target })).toMatchObject({ path: 'Whiteboards/a b.canvas' })
  })
})

describe('Whiteboards auflisten', () => {
  it('Unlesbares und Fremdes steht mit seinem Grund neben den übrigen; ohne Ordner ist die Liste leer', async () => {
    const { whiteboards, files } = setUp()
    expect(await whiteboards.list(ROOT)).toEqual({ files: [], unreadable: [] })
    const file = await saved(whiteboards)
    const others = {
      'kaputt.canvas': '{',
      'fremd.canvas': '{"nodes":[],"edges":[]}',
      'liste.canvas': '[]',
      'neuer.canvas': '{"metadata":{"minimap":{"version":2,"strokes":[]}}}',
      'notiz.md': '# Notiz'
    }
    for (const [name, content] of Object.entries(others))
      await files.writeText(ROOT, entryPath('Whiteboards', name), content, 'any')
    const list = await whiteboards.list(ROOT)
    expect(list).toMatchObject({ files: [{ name: 'fremd' }, file] })
    expect('unreadable' in list && list.unreadable.map(({ name, reason }) => [name, reason])).toEqual([
      ['kaputt', 'not-a-whiteboard'],
      ['liste', 'not-a-whiteboard'],
      ['neuer', 'newer-version']
    ])
    expect(await whiteboards.open(ROOT, 'Whiteboards/fremd.canvas')).toMatchObject({
      board: { strokes: [], notes: [] }
    })
    const nodes = [{ id: 'k', type: 'text', x: 0, y: 0, width: 9, height: 9, text: 'Karte' }]
    await files.writeText(ROOT, entryPath('Whiteboards/karte.canvas'), JSON.stringify({ nodes }), 'any')
    expect(await whiteboards.open(ROOT, 'Whiteboards/karte.canvas')).toMatchObject({ cards: 1 })
    expect(await whiteboards.open(ROOT, 'Whiteboards/neuer.canvas')).toEqual({ reason: 'newer-version' })
  })
})

describe('Whiteboards auflisten: Kosten und Grenzen', () => {
  const text = '{"metadata":{"minimap":{"version":1,"strokes":[]}}}'

  it('nur eine geänderte Datei wird neu gelesen; ein Lesefehler steht da und gilt nicht für immer', async () => {
    const { files } = setUp({ 'Whiteboards/a.canvas': text, 'Whiteboards/b.canvas': text })
    let read: string[] = []
    let broken = true
    const whiteboards = createWhiteboardFiles({
      files: {
        ...files,
        readText: (root, path, options) => {
          if (path.endsWith('.canvas')) read.push(path)
          return broken && path.endsWith('b.canvas')
            ? Promise.resolve({ reason: 'failed' as const })
            : files.readText(root, path, options)
        }
      }
    })
    expect(await whiteboards.list(ROOT)).toMatchObject({
      files: [{ name: 'a' }],
      unreadable: [{ path: 'Whiteboards/b.canvas', name: 'b', reason: 'failed' }]
    })
    broken = false
    read = []
    expect(await whiteboards.list(ROOT)).toMatchObject({ files: [{ name: 'a' }, { name: 'b' }], unreadable: [] })
    expect(read).toEqual(['Whiteboards/b.canvas'])
    read = []
    const before = await whiteboards.list(ROOT)
    expect(read).toEqual([])
    await files.writeText(ROOT, entryPath('Whiteboards/a.canvas'), `${text} `, 'any')
    expect(await whiteboards.list(ROOT)).not.toEqual(before)
    expect(read).toEqual(['Whiteboards/a.canvas'])
  })

  it('nennt alle, auch über 1.000, und solche mit Namen, die Windows nicht kennt', async () => {
    const many = Object.fromEntries(Array.from({ length: 1_100 }, (_, at) => [`Whiteboards/n${at}.canvas`, text]))
    const { whiteboards } = setUp({ ...many, 'Whiteboards/a:b.canvas': text })
    const list = await whiteboards.list(ROOT)
    expect('files' in list && list.files).toHaveLength(1_101)
    expect(await whiteboards.open(ROOT, 'Whiteboards/a:b.canvas')).toMatchObject({ file: { name: 'a:b' } })
  })
})

describe('Whiteboards des ganzen Projekts (gemeinsames-system.md, Entscheidung 4)', () => {
  const text = '{"metadata":{"minimap":{"version":1,"strokes":[]}}}'
  const at = (folder: string) => `---\nversion: 1\nwhiteboards: ${folder}\n---\n`
  const places = async (whiteboards: ReturnType<typeof setUp>['whiteboards']) => {
    const list = await whiteboards.listProject(ROOT)
    if ('reason' in list) throw new Error(list.reason)
    return list.files.map(({ path, folder }) => [path, folder])
  }

  it('findet jede Datei; wer nicht am Speicherort liegt, nennt seinen Ordner; Vorlagen fehlen', async () => {
    const { whiteboards } = setUp({
      'Whiteboards/plan.canvas': text,
      'Whiteboards/alt/plan.canvas': text,
      'docs/plan.canvas': text,
      'docs/kaputt.canvas': '{',
      'oben.canvas': text,
      '.minimap/whiteboards/frueher.canvas': text,
      '.minimap/whiteboards/templates/Retro.canvas': text,
      'node_modules/x/fremd.canvas': text
    })
    expect(await places(whiteboards)).toEqual([
      ['.minimap/whiteboards/frueher.canvas', '.minimap/whiteboards'],
      ['docs/plan.canvas', 'docs'],
      ['oben.canvas', ''],
      ['Whiteboards/alt/plan.canvas', 'Whiteboards/alt'],
      ['Whiteboards/plan.canvas', undefined]
    ])
    expect(await whiteboards.listProject(ROOT)).toMatchObject({
      unreadable: [{ path: 'docs/kaputt.canvas', folder: 'docs', reason: 'not-a-whiteboard' }]
    })
    // Für die Zuordnung einer Seite zählt weiter nur der Speicherort.
    expect(await whiteboards.list(ROOT)).toMatchObject({ files: [{ path: 'Whiteboards/plan.canvas' }], unreadable: [] })
  })

  it.each(['.minimap/whiteboards/templates', '.minimap/Whiteboards/Templates/meine'])(
    'liegt der Speicherort im Ordner der Vorlagen (%s), stehen seine Dateien da',
    async (folder) => {
      const { whiteboards } = setUp({ 'ENVIRONMENT.md': at(folder), [`${folder}/a.canvas`]: text })
      expect(await places(whiteboards)).toEqual([[`${folder}/a.canvas`, undefined]])
    }
  )

  it('liest nur Geändertes neu, auch wenn dazwischen nur der Speicherort gefragt war', async () => {
    const { files } = setUp({ 'Whiteboards/a.canvas': text, 'docs/b.canvas': text })
    const read: string[] = []
    const whiteboards = createWhiteboardFiles({
      files: {
        ...files,
        readText: (root, path, options) => {
          if (path.endsWith('.canvas')) read.push(path)
          return files.readText(root, path, options)
        }
      }
    })
    await whiteboards.listProject(ROOT)
    expect(read.splice(0)).toHaveLength(2)
    await whiteboards.list(ROOT)
    await whiteboards.listProject(ROOT)
    expect(read).toEqual([])
    await files.writeText(ROOT, entryPath('docs/b.canvas'), `${text} `, 'any')
    await whiteboards.listProject(ROOT)
    expect(read).toEqual(['docs/b.canvas'])
  })

  it('sagt, wenn die Suche an ihre Grenze stieß', async () => {
    const many = Object.fromEntries(Array.from({ length: 2_001 }, (_, at) => [`docs/n${at}.canvas`, '{']))
    expect(await setUp(many).whiteboards.listProject(ROOT)).toMatchObject({ truncated: true })
    expect(await setUp({ 'docs/a.canvas': text }).whiteboards.listProject(ROOT)).not.toHaveProperty('truncated')
  })

  it('lässt sich der Speicherort nicht lesen, nennt die Liste den Grund', async () => {
    const { files } = setUp({ 'docs/b.canvas': text })
    const whiteboards = createWhiteboardFiles({
      files: { ...files, readText: () => Promise.resolve({ reason: 'failed' as const }) }
    })
    expect(await whiteboards.listProject(ROOT)).toEqual({ reason: 'failed' })
  })
})

describe('Speicherort der Whiteboards (app-whiteboards/07)', () => {
  const at = (folder: string) => `---\nversion: 1\nwhiteboards: ${folder}\n---\n`

  it('steht in ENVIRONMENT.md und gilt beim nächsten Speichern und Auflisten; ein neuer verschiebt und löscht nichts', async () => {
    const { whiteboards, files, text } = setUp({ 'ENVIRONMENT.md': at('docs/Skizzen') })
    const first = await saved(whiteboards)
    expect(first.path).toBe('docs/Skizzen/Skizze.canvas')
    const before = text(first.path)
    await files.writeText(ROOT, entryPath('ENVIRONMENT.md'), at('Neu/'), 'any')
    expect(await whiteboards.list(ROOT)).toEqual({ files: [], unreadable: [] })
    const second = await saved(whiteboards)
    expect(second.path).toBe('Neu/Skizze.canvas')
    expect(await whiteboards.list(ROOT)).toEqual({ files: [second], unreadable: [] })
    expect(text(first.path)).toBe(before)
    // Ein schon geöffnetes schreibt weiter in seine Datei.
    const target = { kind: 'file', path: first.path, version: first.version } as const
    expect(await whiteboards.save(ROOT, { board: { ...board, notes: [] }, target })).toMatchObject({ path: first.path })
  })

  it('ein anders geschriebener Ordner ist der vorhandene, kein zweiter daneben', async () => {
    const { whiteboards } = setUp({ 'ENVIRONMENT.md': at('Docs/skizzen'), 'docs/Skizzen/alt.md': '' })
    expect((await saved(whiteboards)).path).toBe('docs/Skizzen/Skizze.canvas')
  })

  it('ohne Datei, ohne Feld oder mit einem ungültigen gilt „Whiteboards“; nichts landet außerhalb', async () => {
    const heads = [
      '---\nversion: 1\n---\n',
      at('../draußen'),
      at('/etc'),
      at('C:/x'),
      at('[a]'),
      '---\n: kaputt [\n---\n'
    ]
    for (const head of heads) {
      const { whiteboards } = setUp({ 'ENVIRONMENT.md': head })
      expect((await saved(whiteboards)).path).toBe('Whiteboards/Skizze.canvas')
    }
  })

  it('lässt sich ENVIRONMENT.md gerade nicht lesen, entsteht nichts am falschen Ort', async () => {
    const { files } = setUp({ 'ENVIRONMENT.md': at('docs') })
    const whiteboards = createWhiteboardFiles({
      files: { ...files, readText: () => Promise.resolve({ reason: 'failed' as const }) }
    })
    expect(await whiteboards.save(ROOT, { board, target: { kind: 'new', name: 'Skizze' } })).toEqual({
      reason: 'failed'
    })
    expect(await whiteboards.list(ROOT)).toEqual({ reason: 'failed' })
    expect([...files.contents().keys()]).toEqual(['ENVIRONMENT.md'])
  })
})
