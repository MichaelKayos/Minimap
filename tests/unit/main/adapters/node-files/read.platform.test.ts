import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, stat, symlink, truncate, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { readBytesAt, STAMP_SETTLE_MS } from '@src/main/adapters/node-files/read'

let root: AbsolutePath
const at = (...parts: string[]): AbsolutePath => absolutePath(join(root, ...parts))

beforeAll(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-read-'))))
  await mkdir(at('ordner', 'tief'), { recursive: true })
  await writeFile(at('text.md'), '﻿Hallo\n')
  await writeFile(at('binaer'), Buffer.from([0x41, 0, 0x42]))
  await writeFile(at('kaputt'), Buffer.from([0xff, 0xfe, 0x41]))
  await writeFile(at('gross'), '')
  await truncate(at('gross'), 2048)
})

afterAll(() => rm(root, { recursive: true, force: true }))

describe('Lesen über den Datei-Port (architecture/37)', () => {
  it('liest eine ganze Datei oder meldet, warum nicht', async () => {
    expect(await readBytesAt(at('text.md'), 100)).toMatchObject({ kind: 'bytes', size: 9 })
    expect(await readBytesAt(at('gross'), 1024)).toEqual({ kind: 'tooLarge' })
    expect(await readBytesAt(at('fehlt'), 1024)).toEqual({ kind: 'missing' })
    expect(await readBytesAt(at('ordner'), 1024)).toEqual({ kind: 'folder' })
    // Unter einer Datei: `ENOTDIR` unter macOS und Linux, `ENOENT` unter Windows.
    expect(await readBytesAt(at('text.md', 'x'), 1024)).toEqual({
      kind: process.platform === 'win32' ? 'missing' : 'unreadable'
    })
  })

  it('liest mit `start` nur den Anfang und nennt die Größe', async () => {
    const read = await readBytesAt(at('gross'), 10, { mode: 'start' })
    expect(read).toMatchObject({ kind: 'bytes', size: 2048 })
    expect(read.kind === 'bytes' && read.data.length).toBe(10)
  })

  it('liest Bytes eines Eintrags der Umgebung, mit `version` nur für die ganze Datei (architecture/54)', async () => {
    expect(await files.readBytes(root, entryPath('text.md'), 100)).toMatchObject({
      size: 9,
      version: expect.any(String)
    })
    expect(await files.readBytes(root, entryPath('text.md'), 100, { mode: 'start' })).toMatchObject({
      size: 9,
      version: expect.any(String)
    })
    const start = await files.readBytes(root, entryPath('gross'), 10, { mode: 'start' })
    expect(start).toMatchObject({ size: 2048, version: undefined })
    expect('data' in start && start.data.length).toBe(10)
    expect(await files.readBytes(root, entryPath('gross'), 1024)).toEqual({ reason: 'too-large' })
    expect(await files.readBytes(root, entryPath('fehlt'), 1024)).toEqual({ reason: 'missing' })
    expect(await files.readBytes(root, entryPath('ordner'), 1024)).toEqual({ reason: 'not-a-file' })
    expect(await files.readBytes(root, entryPath('../x'), 1024)).toEqual({ reason: 'outside' })
  })

  it('liest Text in UTF-8 mit BOM, sonst nichts', async () => {
    expect(await files.readTextAt(at('text.md'), 100)).toBe('﻿Hallo\n')
    expect(await files.readTextAt(at('binaer'), 100)).toBeUndefined()
    expect(await files.readTextAt(at('kaputt'), 100)).toBeUndefined()
    expect(await files.readTextAt(at('gross'), 100)).toBeUndefined()
    expect(await files.readTextAt(at('fehlt'), 100)).toBeUndefined()
  })

  it('folgt einem Verweis am Ende nur mit `follow`', async ({ skip }) => {
    if (!(await tryFileSymlink(at('text.md'), at('verweis.md'))))
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    expect((await readBytesAt(at('verweis.md'), 100)).kind).not.toBe('bytes')
    expect(await files.readTextAt(at('verweis.md'), 100)).toBeUndefined()
    expect(await files.readTextAt(at('verweis.md'), 100, { follow: true })).toBe('﻿Hallo\n')
  })

  it('folgt einem Verweis auf einen Ordner nur mit `follow`, auch ohne Rechte für Datei-Symlinks', async () => {
    await symlink(at('ordner'), at('verweis-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await readBytesAt(at('verweis-ordner'), 100)).toEqual({ kind: 'unreadable' })
    expect(await readBytesAt(at('verweis-ordner'), 100, { follow: true })).toEqual({ kind: 'folder' })
  })

  it('listet einen Ordner ohne Verweisen zu folgen', async () => {
    await mkdir(at('liste'))
    await writeFile(at('liste', 'a.md'), 'a')
    await mkdir(at('liste', 'b'))
    await symlink(at('ordner'), at('liste', 'c'), process.platform === 'win32' ? 'junction' : 'dir')
    const entries = await files.list(root, entryPath('liste'))
    expect(Array.isArray(entries) && entries.sort((a, b) => a.name.localeCompare(b.name))).toEqual([
      { name: 'a.md', kind: 'file' },
      { name: 'b', kind: 'folder' },
      { name: 'c', kind: 'link' }
    ])
    expect(await files.list(root, entryPath('fehlt'))).toEqual({ reason: 'missing' })
    // `''` ist die Umgebung selbst.
    expect(Array.isArray(await files.list(root, entryPath('')))).toBe(true)
    expect(await files.list(root, entryPath('text.md'))).toEqual({ reason: 'not-a-file' })
  })

  it('gibt mit `stamps` jeder ruhigen Datei einen Stempel, der sich mit jeder Änderung ändert (workflow-board/54)', async () => {
    await mkdir(at('stempel'))
    await writeFile(at('stempel', 'a.md'), 'eins')
    await mkdir(at('stempel', 'unter'))
    const stamps = async (): Promise<Record<string, string | undefined>> => {
      const entries = await files.list(root, entryPath('stempel'), { stamps: true })
      return Object.fromEntries((Array.isArray(entries) ? entries : []).map(({ name, stamp }) => [name, stamp]))
    }
    // Eben erst geändert: Der Stempel trägt nicht, die Zeitstempel der Dateisysteme sind grob.
    expect((await stamps())['a.md']).toBeUndefined()

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + STAMP_SETTLE_MS + 1_000 })
    try {
      const first = await stamps()
      expect(first['a.md']).toEqual(expect.any(String))
      expect(first['unter']).toBeUndefined()
      expect((await stamps())['a.md']).toBe(first['a.md'])
      // Ohne `stamps` kein Stempel.
      expect(await files.list(root, entryPath('stempel'))).not.toContainEqual(
        expect.objectContaining({ stamp: expect.anything() })
      )

      // Gleiche Größe, `mtime` zurückgesetzt: `ctime` verrät die Änderung trotzdem.
      const { mtime } = await stat(at('stempel', 'a.md'))
      await writeFile(at('stempel', 'a.md'), 'zwei')
      await utimes(at('stempel', 'a.md'), mtime, mtime)
      expect((await stamps())['a.md']).not.toBe(first['a.md'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('beschreibt mit `links`, wohin Verweise zeigen (architecture/54)', async () => {
    await mkdir(at('verweise'))
    await mkdir(join(root, '..', `${basename(root)}-draussen`), { recursive: true })
    const type = process.platform === 'win32' ? 'junction' : 'dir'
    await symlink(at('ordner'), at('verweise', 'innen'), type)
    await symlink(join(root, '..', `${basename(root)}-draussen`), at('verweise', 'aussen'), type)
    await symlink(at('fehlt-auch'), at('verweise', 'leer'), type)
    const entries = await files.list(root, entryPath('verweise'), { links: true })
    expect(Array.isArray(entries) && entries.sort((a, b) => a.name.localeCompare(b.name))).toEqual([
      { name: 'aussen', kind: 'link', link: { kind: 'folder', where: 'outside' } },
      { name: 'innen', kind: 'link', link: { kind: 'folder', where: 'inside' } },
      { name: 'leer', kind: 'link', link: 'broken' }
    ])
    await rm(join(root, '..', `${basename(root)}-draussen`), { recursive: true, force: true })
  })

  it('nennt Art, Kennzeichen, Stand und Rechte eines Eintrags (architecture/54)', async () => {
    await writeFile(at('stand.md'), 'eins')
    const before = await files.stat(root, entryPath('stand.md'))
    expect(before).toMatchObject({ kind: 'file', executable: false, writable: true })
    await writeFile(at('stand.md'), 'zwei!')
    const after = await files.stat(root, entryPath('stand.md'))
    expect('identity' in after && 'identity' in before && after.identity === before.identity).toBe(true)
    expect('stamp' in after && 'stamp' in before && after.stamp !== before.stamp).toBe(true)
    expect(await files.stat(root, entryPath(''))).toMatchObject({ kind: 'folder' })
    expect(await files.stat(root, entryPath('fehlt'))).toEqual({ reason: 'missing' })
    expect(await files.stat(root, entryPath('../x'))).toEqual({ reason: 'outside' })
  })

  it('löscht mit `recursive` einen Ordner und folgt Verweisen darin nicht (architecture/54)', async () => {
    await mkdir(at('weg', 'tief'), { recursive: true })
    await writeFile(at('weg', 'tief', 'a.md'), 'a')
    await symlink(at('ordner'), at('weg', 'zum-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await files.remove(root, entryPath('weg'))).toMatchObject({ reason: expect.any(String) })
    expect(await files.remove(root, entryPath('weg'), { recursive: true })).toBe('removed')
    expect(await files.kind(root, entryPath('weg'))).toEqual({ reason: 'missing' })
    expect(await files.kind(root, entryPath('ordner/tief'))).toBe('folder')
    expect(await files.remove(root, entryPath('weg'), { recursive: true })).toEqual({ reason: 'missing' })
    expect(await files.remove(root, entryPath(''), { recursive: true })).toEqual({ reason: 'outside' })
  })

  it('entfernt einen Verweis auf einen Ordner nur als Verweis (architecture/54)', async () => {
    await symlink(at('ordner'), at('nur-verweis'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await files.remove(root, entryPath('nur-verweis'), { recursive: true })).toBe('removed')
    expect(await files.kind(root, entryPath('ordner/tief'))).toBe('folder')
  })

  it('prüft, ob sich ein Eintrag bewegen lässt, und lässt ihn, wie er war (architecture/54)', async () => {
    await mkdir(at('beweglich'))
    expect(await files.probeMove(root, entryPath('beweglich'))).toBe('movable')
    expect(await files.kind(root, entryPath('beweglich'))).toBe('folder')
    expect(await files.probeMove(root, entryPath('fehlt'))).toEqual({ reason: 'missing' })
    expect(await files.probeMove(root, entryPath(''))).toEqual({ reason: 'outside' })
  })

  it('erkennt Ordner außerhalb der Umgebung (`folderAt`)', async () => {
    expect(await files.folderAt(at('ordner'))).toBe(true)
    expect(await files.folderAt(at('text.md'))).toBe(false)
    expect(await files.folderAt(at('fehlt'))).toBe(false)
  })

  it('beschreibt, was es an einem Pfad gibt', async () => {
    await symlink(at('ordner'), at('zum-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await files.kind(root, entryPath('ordner'))).toBe('folder')
    expect(await files.kind(root, entryPath('zum-ordner'))).toBe('folder')
    expect(await files.kind(root, entryPath('zum-ordner'), { follow: false })).toBe('link')
    expect(await files.kind(root, entryPath('text.md'))).toBe('file')
    expect(await files.kind(root, entryPath('fehlt'))).toEqual({ reason: 'missing' })
    expect(await files.kind(root, entryPath('text.md/x'))).toEqual({ reason: 'missing' })
    expect(await files.kind(root, entryPath('../x'))).toEqual({ reason: 'outside' })
  })

  it('legt mit `parents` auch fehlende Ordner darüber an', async () => {
    expect(await files.makeFolder(root, entryPath('neu/a/b'), { parents: true })).toBe('created')
    expect(await files.makeFolder(root, entryPath('neu/a/b'), { parents: true })).toBe('exists')
    expect(await files.kind(root, entryPath('neu/a/b'))).toBe('folder')
    expect(await files.makeFolder(root, entryPath('text.md'), { parents: true })).toMatchObject({
      reason: expect.any(String)
    })
    expect(await files.makeFolder(root, entryPath('../neu'), { parents: true })).toEqual({ reason: 'outside' })
  })
})
