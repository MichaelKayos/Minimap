import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { changeNote, createNote, removeNote, restoreNote } from '@src/main/studio'
import { createNotesReader } from '@src/main/studio/notes'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { Note } from '@src/shared/studio/note'

const fixtures = join(__dirname, '../../../../fixtures/design-studio')
const notes = '.minimap/studio/notes'
const known = 'an-01m9j631vryj1tbam6'

const fresh: Note = {
  id: 'an-01m9k00000000000aa',
  prototype: 'pr-01m9fh5nt0garhjtdh',
  createdAt: '2026-12-12T09:00:00.000Z',
  revision: 1,
  route: '/kunden',
  viewport: { width: 1440, height: 900 },
  review: 'open',
  area: { x: 0, y: 10, width: 100, height: 50, scrollY: 0 },
  comment: 'Bereich enger.'
}

describe('Rückmeldungen schreiben (S2, S7)', () => {
  let directory: string
  let env: AbsolutePath

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-notes-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(env)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  const copy = async (from: string, to = `${notes}/${from.split('/').at(-1)}`): Promise<void> => {
    await mkdir(dirname(join(env, to)), { recursive: true })
    await cp(join(fixtures, from), join(env, to))
  }
  const text = (name: string): Promise<string> => readFile(join(env, notes, name), 'utf8')
  const versionOf = async (id: string): Promise<string> => {
    const read = await files.readText(env, `${notes}/${id}.md` as never)
    if ('reason' in read) throw new Error(read.reason)
    return read.version
  }

  it('legt mit createExclusive an: ein zweiter Klick mit derselben ID bekommt exists, es entsteht eine Datei', async () => {
    const both = await Promise.all([createNote(files, env, fresh), createNote(files, env, fresh)])
    expect(both.filter((result) => 'ok' in result)).toHaveLength(1)
    expect(both).toContainEqual({ reason: 'exists' })
    expect(await readdir(join(env, notes))).toEqual([`${fresh.id}.md`])
  })

  it('speichert gegen den gelesenen Inhalt, nicht gegen die Revision: Editor ändert den Text ohne Revision → changed', async () => {
    await copy(`studio/notes/${known}.md`)
    const base = await versionOf(known)
    const edited = (await text(`${known}.md`)).replace('Beschriftung', 'Von Hand: Beschriftung')
    await writeFile(join(env, notes, `${known}.md`), edited)
    const result = await changeNote(files, env, known, base, { comment: 'Meins.' })
    expect(result).toMatchObject({ reason: 'changed', current: { revision: 2 } })
    expect('current' in result && result.current.comment).toContain('Von Hand')
    expect(await text(`${known}.md`)).toBe(edited)
  })

  it('zwei Fenster mit demselben Stand: genau eines speichert', async () => {
    await copy(`studio/notes/${known}.md`)
    const base = await versionOf(known)
    const both = await Promise.all([
      changeNote(files, env, known, base, { comment: 'Fenster A' }),
      changeNote(files, env, known, base, { comment: 'Fenster B' })
    ])
    expect(both.filter((result) => 'ok' in result)).toEqual([expect.objectContaining({ ok: true, revision: 3 })])
    expect(both.filter((result) => 'reason' in result && result.reason === 'changed')).toHaveLength(1)
  })

  it('eine fehlende Datei beim Speichern heißt gone; Wiederherstellen legt dieselbe ID mit expect absent an', async () => {
    await copy(`studio/notes/${known}.md`)
    const base = await versionOf(known)
    await rm(join(env, notes, `${known}.md`))
    expect(await changeNote(files, env, known, base, { comment: 'x' })).toEqual({ reason: 'gone' })
    const restored = await restoreNote(files, env, { ...fresh, id: known, revision: 3 })
    expect(restored).toMatchObject({ ok: true, revision: 3 })
    expect(await text(`${known}.md`)).toContain('revision: 3')
    expect(await restoreNote(files, env, { ...fresh, id: known, revision: 3 })).toMatchObject({ reason: 'changed' })
  })

  it('löscht nur gegen den gelesenen Stand; sonst changed, und die Datei bleibt', async () => {
    await copy(`studio/notes/${known}.md`)
    const base = await versionOf(known)
    await writeFile(join(env, notes, `${known}.md`), (await text(`${known}.md`)).replace('Mobil', 'Tablet'))
    expect(await removeNote(files, env, { id: known, version: base })).toMatchObject({ reason: 'changed' })
    expect(await readdir(join(env, notes))).toEqual([`${known}.md`])
    expect(await removeNote(files, env, { id: known, version: await versionOf(known) })).toMatchObject({ ok: true })
    expect(await readdir(join(env, notes))).toEqual([])
  })

  it('jeder Schreibweg lehnt eine neuere Fassung mit newer-version ab, Datei byte-gleich', async () => {
    const id = 'an-01m9j9a1b2c3d4e5f6'
    await copy(`newer/${id}.md`)
    const before = await readFile(join(env, notes, `${id}.md`))
    const base = await versionOf(id)
    expect(await changeNote(files, env, id, base, { comment: 'x' })).toEqual({ reason: 'newer-version' })
    expect(await removeNote(files, env, { id, version: base })).toEqual({ reason: 'newer-version' })
    expect(await readFile(join(env, notes, `${id}.md`))).toEqual(before)
  })
})

describe('Rückmeldungen lesen', () => {
  let directory: string
  let env: AbsolutePath

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-notes-read-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(join(env, notes), { recursive: true })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('eine kaputte Datei verhindert die übrigen nicht; Temp-Dateien und fremde Namen zählen nicht', async () => {
    for (const from of [
      `studio/notes/${known}.md`,
      'studio/notes/an-01m9j6fccr5vx1ywcy.md',
      'broken/an-01m9ja00000000000a.md',
      'newer/an-01m9j9a1b2c3d4e5f6.md',
      'edge/an-01m9jd00000000000c.md'
    ])
      await cp(join(fixtures, from), join(env, notes, from.split('/').at(-1)!))
    await writeFile(join(env, notes, `.${known}.md.minimap-ab12.tmp`), 'halb')
    await writeFile(join(env, notes, `${known}.md~`), 'Sicherung')
    await writeFile(join(env, notes, 'notizen.md'), 'fremd')
    const waits: number[] = []
    const reader = createNotesReader({ files, wait: async (ms) => void waits.push(ms) })
    const read = await reader.read(env)
    expect(read.problems).toEqual([{ file: 'an-01m9ja00000000000a.md', reason: 'conflicted' }])
    expect(read.notes.map((note) => [note.id, note.kind])).toEqual([
      ['an-01m9j631vryj1tbam6', 'editable'],
      ['an-01m9j6fccr5vx1ywcy', 'editable'],
      ['an-01m9j9a1b2c3d4e5f6', 'newer'],
      ['an-01m9jd00000000000c', 'editable']
    ])
    // Erst nach drei weiteren Versuchen gilt die Datei als fehlerhaft.
    expect(waits).toHaveLength(3)
  })

  it('ein halber Text wird neu gelesen und gilt nicht als fehlerhaft, wenn der nächste Versuch passt', async () => {
    const whole = await readFile(join(fixtures, `studio/notes/${known}.md`), 'utf8')
    await writeFile(join(env, notes, `${known}.md`), whole.slice(0, 60))
    const reader = createNotesReader({
      files,
      wait: async () => writeFile(join(env, notes, `${known}.md`), whole)
    })
    const read = await reader.read(env)
    expect(read.problems).toEqual([])
    expect(read.notes).toMatchObject([{ id: known, kind: 'editable' }])
  })

  it('liest einen Arbeitsordner mit CRLF', async () => {
    const whole = await readFile(join(fixtures, `studio/notes/${known}.md`), 'utf8')
    await writeFile(join(env, notes, `${known}.md`), whole.replace(/\r?\n/g, '\r\n'))
    const read = await createNotesReader({ files }).read(env)
    expect(read.notes).toMatchObject([{ id: known, kind: 'editable', revision: 2 }])
  })
})
