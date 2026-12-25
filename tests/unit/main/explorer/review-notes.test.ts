import { jsonEditor } from '@src/main/adapters/app-data/editor-profile'
import { mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, afterEach, describe, it, expect } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { readReviewNotes, saveReviewNote } from '@src/main/explorer/review-notes'

let root: AbsolutePath
const storage = { files, editor: jsonEditor(createAppData((file) => join(root, '.local', file))) }
const path = 'Plan.md'
const body = 'Bitte prüfen.\n\n---\n\n**Danke!**'
const create = { action: 'create', path, body } as const
const folder = () => join(root, '.minimap', 'reviews', 'notes')
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-review-'))))
  await writeFile(join(root, path), '# Plan')
})
afterEach(() => rm(root, { recursive: true, force: true }))

describe('Rückmeldungen im Projekt (dateien/82)', () => {
  it('ordnet ein Zitat nur im richtigen Dokument und gegen den letzten Stand neu zu', async () => {
    const saved = await saveReviewNote(storage, root, create, 'user')
    if ('reason' in saved) throw new Error(saved.reason)
    const anchor = {
      quote: 'Plan',
      headings: ['Plan'],
      startLine: 1,
      endLine: 1,
      before: '# ',
      after: '',
      version: 'neu',
      offset: 2
    }
    const request = { action: 'reanchor', path, id: saved.note.id, version: saved.version, anchor } as const
    expect(await saveReviewNote(storage, root, request, 'agent')).toEqual({ reason: 'forbidden' })
    expect(await saveReviewNote(storage, root, { ...request, path: 'Andere.md' }, 'user')).toEqual({
      reason: 'invalid'
    })
    expect(await saveReviewNote(storage, root, request, 'user')).toMatchObject({
      note: { anchor, path, body, status: 'open' }
    })
    expect(await saveReviewNote(storage, root, request, 'user')).toEqual({ reason: 'changed' })
    expect(await readFile(join(root, path), 'utf8')).toBe('# Plan')
  })

  it('legt pro Rückmeldung eine Markdown-Datei an und lässt die Quelle unverändert', async () => {
    expect(await readReviewNotes(storage, root, path)).toEqual({ notes: [], invalid: 0 })
    for (const kind of [undefined, 'question', 'change', 'problem', 'suggestion'] as const) {
      expect(await saveReviewNote(storage, root, { ...create, kind }, 'user')).toMatchObject({
        note: { body, kind: kind ?? 'comment', status: 'open' }
      })
    }
    const names = await readdir(folder())
    expect(names).toHaveLength(5)
    expect(await readFile(join(folder(), names[0]!), 'utf8')).toContain(body)
    expect(await readReviewNotes(storage, root, path)).toMatchObject({ notes: expect.any(Array), invalid: 0 })
    expect(await readFile(join(root, path), 'utf8')).toBe('# Plan')
  })

  it('erlaubt dem Agenten das Vorlegen, nur dem Nutzer den Abschluss und erneutes Öffnen', async () => {
    const saved = await saveReviewNote(storage, root, create, 'user')
    if ('reason' in saved) throw new Error(saved.reason)
    const status = { action: 'status', id: saved.note.id, version: saved.version, status: 'done' } as const
    expect(await saveReviewNote(storage, root, status, 'agent')).toEqual({ reason: 'forbidden' })
    const review = await saveReviewNote(storage, root, { ...status, status: 'review' }, 'agent')
    if ('reason' in review) throw new Error(review.reason)
    expect(review.note.status).toBe('review')
    const done = await saveReviewNote(storage, root, { ...status, version: review.version }, 'user')
    if ('reason' in done) throw new Error(done.reason)
    expect(done.note.status).toBe('done')
    const reopened = await saveReviewNote(storage, root, { ...status, version: done.version, status: 'open' }, 'user')
    expect(reopened).toMatchObject({ note: { body, status: 'open' } })
  })

  it('lässt bei zwei konkurrierenden Aktualisierungen genau eine zu', async () => {
    const saved = await saveReviewNote(storage, root, create, 'user')
    if ('reason' in saved) throw new Error(saved.reason)
    const status = { action: 'status', id: saved.note.id, version: saved.version } as const
    const results = await Promise.all([
      saveReviewNote(storage, root, { ...status, status: 'review' }, 'user'),
      saveReviewNote(storage, root, { ...status, status: 'done' }, 'user')
    ])
    expect(results.filter((result) => 'note' in result)).toHaveLength(1)
    expect(results).toContainEqual({ reason: 'changed' })
  })

  it('verwirft ungültige Daten und meldet beschädigte Dateien neben gültigen', async () => {
    expect(await saveReviewNote(storage, root, { ...create, body: '  ' }, 'user')).toEqual({ reason: 'invalid' })
    expect(await saveReviewNote(storage, root, { ...create, path: '../Plan.md' }, 'user')).toEqual({
      reason: 'invalid'
    })
    expect(await readdir(root)).toEqual([path])
    const saved = await saveReviewNote(storage, root, create, 'user')
    await writeFile(join(folder(), 'defekt.md'), '---\nschema_version: 1\nstatus: unbekannt\n---\nTest')
    await writeFile(join(folder(), 'fehlt.md'), 'Text')
    expect(await readReviewNotes(storage, root, path)).toEqual({ notes: [saved], invalid: 2 })
    expect(await readReviewNotes(storage, root, 'anderes.md')).toEqual({ notes: [], invalid: 2 })
  })

  it.each([
    ['kurzen Zeilen', 'a\n\n'],
    ['Backslashes in CRLF-Text', '\\\\\\\r\n'],
    ['Zeichen, die YAML nur maskiert schreibt', '\u2028\u0001'],
    ['halben Ersatzzeichen und Umbrüchen', '\ud800\n']
  ])('liest eine erlaubte Rückmeldung mit vollen Feldern aus %s wieder, auch nach git mit CRLF', async (_, unit) => {
    const filled = (length: number): string => unit.repeat(length).slice(0, length - 1) + 'x'
    const anchor = {
      quote: filled(32_000),
      headings: Array.from({ length: 6 }, () => filled(1000)),
      before: filled(2000),
      after: filled(2000),
      startLine: 1,
      endLine: Number.MAX_SAFE_INTEGER,
      version: filled(128)
    }
    const saved = await saveReviewNote(storage, root, { ...create, anchor }, 'user')
    if ('reason' in saved) throw new Error(saved.reason)
    expect(await readReviewNotes(storage, root, path)).toEqual({ notes: [saved], invalid: 0 })
    const status = { action: 'status', id: saved.note.id, version: saved.version, status: 'review' } as const
    expect(await saveReviewNote(storage, root, status, 'user')).toMatchObject({ note: { anchor, status: 'review' } })
    const file = join(folder(), saved.note.id + '.md')
    await writeFile(file, (await readFile(file, 'utf8')).replaceAll('\n', '\r\n'))
    expect(await readReviewNotes(storage, root, path)).toMatchObject({ notes: [{ note: { anchor } }], invalid: 0 })
  })

  // Der Kopf ist so lang, wie dieser Leser höchstens liest. Gemessen sind höchstens rund zwei
  // Sekunden, neben anderen Testläufen sieben.
  it.each([
    ['verschachtelte Schlüssel', 'x: ' + '{'.repeat(184_990) + '}'.repeat(184_990)],
    ['viele Schlüssel', Array.from({ length: 34_000 }, (_, index) => `s${index}: 1`).join('\n')],
    ['viele Sammlungen hintereinander', '{}'.repeat(184_990)],
    ['Leerzeilen nach verschachtelten Listen', '- '.repeat(92_000) + 'a' + '\n'.repeat(184_000)],
    ['Leerzeilen nach verschachtelten Abschnitten', ': '.repeat(92_000) + 'a' + '\n'.repeat(184_000)],
    ['Kommentare nach Leerzeilen', 'a: |\n  x\n' + '\n'.repeat(184_000) + ' #\n'.repeat(61_000)]
  ])(
    'lehnt einen bösartigen Kopf bis zur Grenze ab und hält dabei höchstens Sekunden auf: %s',
    async (_, yaml) => {
      await saveReviewNote(storage, root, create, 'user')
      await writeFile(join(folder(), 'fremd.md'), `---\n${yaml}\n---\nText`)
      const start = performance.now()
      expect(await readReviewNotes(storage, root, path)).toMatchObject({ notes: [{ note: { body } }], invalid: 1 })
      expect(performance.now() - start).toBeLessThan(15_000)
    },
    30_000
  )

  it('folgt keiner umgelenkten Ablage innerhalb der Umgebung', async () => {
    await symlink(root, join(root, '.minimap'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await saveReviewNote(storage, root, create, 'user')).toEqual({ reason: 'outside' })
    expect(await readReviewNotes(storage, root, path)).toEqual({ reason: 'outside' })
    expect(await readFile(join(root, path), 'utf8')).toBe('# Plan')
  })
})
