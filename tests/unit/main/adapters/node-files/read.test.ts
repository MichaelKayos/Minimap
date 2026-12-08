import { mkdir, mkdtemp, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '../../../../file-symlink'
import { environmentFiles as files } from '../../../../../src/main/adapters/node-files/text-files'

let root: string
const at = (...parts: string[]): string => join(root, ...parts)

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-read-')))
  await mkdir(at('ordner', 'tief'), { recursive: true })
  await writeFile(at('text.md'), '﻿Hallo\n')
  await writeFile(at('binaer'), Buffer.from([0x41, 0, 0x42]))
  await writeFile(at('kaputt'), Buffer.from([0xff, 0xfe, 0x41]))
  await writeFile(at('gross'), '')
  await truncate(at('gross'), 2048)
})

afterAll(() => rm(root, { recursive: true, force: true }))

describe('Lesen über den Datei-Port (technik/71)', () => {
  it('liest eine ganze Datei oder meldet, warum nicht', async () => {
    expect(await files.readBytes(at('text.md'), 100)).toMatchObject({ kind: 'bytes', size: 9 })
    expect(await files.readBytes(at('gross'), 1024)).toEqual({ kind: 'tooLarge' })
    expect(await files.readBytes(at('fehlt'), 1024)).toEqual({ kind: 'missing' })
    expect(await files.readBytes(at('ordner'), 1024)).toEqual({ kind: 'folder' })
    // Unter einer Datei: `ENOTDIR` unter macOS und Linux, `ENOENT` unter Windows.
    expect(await files.readBytes(at('text.md', 'x'), 1024)).toEqual({ kind: process.platform === 'win32' ? 'missing' : 'unreadable' })
  })

  it('liest mit `start` nur den Anfang und nennt die Größe', async () => {
    const read = await files.readBytes(at('gross'), 10, { mode: 'start' })
    expect(read).toMatchObject({ kind: 'bytes', size: 2048 })
    expect(read.kind === 'bytes' && read.data.length).toBe(10)
  })

  it('liest Text in UTF-8 mit BOM, sonst nichts', async () => {
    expect(await files.readText(at('text.md'), 100)).toBe('﻿Hallo\n')
    expect(await files.readText(at('binaer'), 100)).toBeUndefined()
    expect(await files.readText(at('kaputt'), 100)).toBeUndefined()
    expect(await files.readText(at('gross'), 100)).toBeUndefined()
    expect(await files.readText(at('fehlt'), 100)).toBeUndefined()
  })

  it('folgt einem Verweis am Ende nur mit `follow`', async ({ skip }) => {
    if (!(await tryFileSymlink(at('text.md'), at('verweis.md')))) skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    expect((await files.readBytes(at('verweis.md'), 100)).kind).not.toBe('bytes')
    expect(await files.readText(at('verweis.md'), 100)).toBeUndefined()
    expect(await files.readText(at('verweis.md'), 100, { follow: true })).toBe('﻿Hallo\n')
  })

  it('folgt einem Verweis auf einen Ordner nur mit `follow`, auch ohne Rechte für Datei-Symlinks', async () => {
    await symlink(at('ordner'), at('verweis-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await files.readBytes(at('verweis-ordner'), 100)).toEqual({ kind: 'unreadable' })
    expect(await files.readBytes(at('verweis-ordner'), 100, { follow: true })).toEqual({ kind: 'folder' })
  })

  it('listet einen Ordner ohne Verweisen zu folgen', async () => {
    await mkdir(at('liste'))
    await writeFile(at('liste', 'a.md'), 'a')
    await mkdir(at('liste', 'b'))
    await symlink(at('ordner'), at('liste', 'c'), process.platform === 'win32' ? 'junction' : 'dir')
    const entries = await files.readDir(at('liste'))
    expect(entries.sort((a, b) => a.name.localeCompare(b.name))).toEqual([
      { name: 'a.md', kind: 'file' },
      { name: 'b', kind: 'folder' },
      { name: 'c', kind: 'link' }
    ])
    await expect(files.readDir(at('fehlt'))).rejects.toThrow()
  })

  it('beschreibt, was es an einem Pfad gibt, mit einer Version, die sich mit der Datei ändert', async () => {
    await symlink(at('ordner'), at('zum-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await files.stat(at('ordner'))).toMatchObject({ kind: 'folder' })
    expect(await files.stat(at('zum-ordner'))).toMatchObject({ kind: 'folder' })
    expect(await files.stat(at('zum-ordner'), { follow: false })).toMatchObject({ kind: 'link' })
    expect(await files.stat(at('fehlt'))).toBeUndefined()
    if (process.platform === 'win32') expect(await files.stat(at('text.md', 'x'))).toBeUndefined()
    else await expect(files.stat(at('text.md', 'x'))).rejects.toThrow()

    await writeFile(at('version.txt'), 'eins')
    const before = await files.stat(at('version.txt'))
    expect(before).toMatchObject({ kind: 'file', size: 4 })
    await writeFile(at('version.txt'), 'zwei!')
    expect((await files.stat(at('version.txt')))?.version).not.toBe(before?.version)
  })

  it('legt mit `parents` auch fehlende Ordner darüber an', async () => {
    expect(await files.makeFolder(at('neu', 'a', 'b'), { parents: true })).toBe('created')
    expect(await files.makeFolder(at('neu', 'a', 'b'), { parents: true })).toBe('exists')
    expect(await files.stat(at('neu', 'a', 'b'))).toMatchObject({ kind: 'folder' })
    await expect(files.makeFolder(at('text.md'), { parents: true })).rejects.toThrow()
  })
})
