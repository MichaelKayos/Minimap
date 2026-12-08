import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles as files } from '../../../../../src/main/adapters/node-files/text-files'

// Ersetzen und Temp-Datei lassen sich so scheitern oder dazwischenfunken lassen,
// ohne `chmod` (das unter Windows und als Administrator nicht sperrt).
vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  return { ...actual, rename: vi.fn(actual.rename), writeFile: vi.fn(actual.writeFile) }
})

const fs = await import('node:fs/promises')
const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex')
const busy = (code: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: busy`), { code })

let temp: string
let folder: string
let counter = 0

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-text-files-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))
beforeEach(async () => {
  folder = join(temp, `case-${++counter}`)
  await mkdir(folder)
})
afterEach(() => {
  vi.mocked(fs.rename).mockReset().mockImplementation(actual.rename)
  vi.mocked(fs.writeFile).mockReset().mockImplementation(actual.writeFile)
})

describe('writeText', () => {
  it('legt mit `absent` an und lässt eine vorhandene Datei stehen', async () => {
    const target = join(folder, 'a.md')
    expect(await files.writeText(target, 'neu\n', 'absent')).toBe('saved')
    expect(await readFile(target, 'utf8')).toBe('neu\n')
    expect(await files.writeText(target, 'anders\n', 'absent')).toBe('exists')
    expect(await readFile(target, 'utf8')).toBe('neu\n')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it('ersetzt mit `any` ohne Bedingung und legt an, was fehlt', async () => {
    const target = join(folder, 'a.md')
    expect(await files.writeText(target, 'eins', 'any')).toBe('saved')
    expect(await files.writeText(target, 'zwei', 'any')).toBe('saved')
    expect(await readFile(target, 'utf8')).toBe('zwei')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it('ersetzt bei passendem Hash und behält Zeilenenden und BOM des Textes', async () => {
    const target = join(folder, 'a.md')
    const before = '﻿alt\r\nzeile\r\n'
    await writeFile(target, before, 'utf8')
    expect(await files.writeText(target, '﻿neu\r\n', { sha256: sha256(before) })).toBe('saved')
    expect(await readFile(target)).toEqual(Buffer.from('﻿neu\r\n', 'utf8'))
  })

  it('lässt die Datei bei anderem Hash stehen, auch wenn sie fehlt', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'außen')
    expect(await files.writeText(target, 'neu', { sha256: sha256('alt') })).toBe('changed')
    expect(await readFile(target, 'utf8')).toBe('außen')
    expect(await files.writeText(join(folder, 'fehlt.md'), 'neu', { sha256: sha256('alt') })).toBe('changed')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it('merkt eine Änderung zwischen dem Lesen des Aufrufers und dem Ersetzen', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'alt')
    const hash = sha256('alt')
    // Während die Temp-Datei entsteht, schreibt jemand anderes das Ziel.
    vi.mocked(fs.writeFile).mockImplementationOnce(async (...args) => {
      await actual.writeFile(target, 'außen')
      return actual.writeFile(...args)
    })
    expect(await files.writeText(target, 'neu', { sha256: hash })).toBe('changed')
    expect(await readFile(target, 'utf8')).toBe('außen')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it('wiederholt das Ersetzen, solange ein anderes Programm die Datei hält', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'alt')
    vi.mocked(fs.rename).mockRejectedValueOnce(busy('EBUSY')).mockRejectedValueOnce(busy('EPERM')).mockRejectedValueOnce(busy('EACCES'))
    expect(await files.writeText(target, 'neu', { sha256: sha256('alt') })).toBe('saved')
    expect(await readFile(target, 'utf8')).toBe('neu')
    expect(fs.rename).toHaveBeenCalledTimes(4)
  })

  it('gibt nach zehn Versuchen auf, lässt die Datei stehen und räumt die Temp-Datei weg', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'alt')
    vi.mocked(fs.rename).mockRejectedValue(busy('EPERM'))
    await expect(files.writeText(target, 'neu', 'any')).rejects.toMatchObject({ code: 'EPERM' })
    expect(fs.rename).toHaveBeenCalledTimes(10)
    expect(await readFile(target, 'utf8')).toBe('alt')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it('wiederholt andere Fehler nicht', async () => {
    const target = join(folder, 'a.md')
    vi.mocked(fs.rename).mockRejectedValueOnce(busy('EXDEV'))
    await expect(files.writeText(target, 'neu', 'any')).rejects.toMatchObject({ code: 'EXDEV' })
    expect(fs.rename).toHaveBeenCalledTimes(1)
    expect(await readdir(folder)).toEqual([])
  })

  it('meldet sich als schreibend, solange es schreibt', async () => {
    const target = join(folder, 'a.md')
    const before = files.writing()
    let during: { busy: boolean; stamp: number } | undefined
    vi.mocked(fs.rename).mockImplementationOnce(async (...args) => {
      during = files.writing()
      return actual.rename(...args)
    })
    await files.writeText(target, 'neu', 'any')
    expect(before.busy).toBe(false)
    expect(during).toMatchObject({ busy: true })
    expect(during!.stamp).not.toBe(before.stamp)
    expect(files.writing()).toMatchObject({ busy: false })
    expect(files.writing().stamp).not.toBe(during!.stamp)
  })
})

describe('createExclusive, makeFolder, remove', () => {
  it('legt Text und Bytes an, nie über eine vorhandene Datei', async () => {
    const text = join(folder, 'a.md')
    const bytes = join(folder, 'b.png')
    expect(await files.createExclusive(text, 'eins')).toBe('created')
    expect(await files.createExclusive(text, 'zwei')).toBe('exists')
    expect(await readFile(text, 'utf8')).toBe('eins')
    expect(await files.createExclusive(bytes, new Uint8Array([1, 2, 3]))).toBe('created')
    expect([...(await readFile(bytes))]).toEqual([1, 2, 3])
  })

  it('legt einen Ordner an und meldet einen vorhandenen', async () => {
    expect(await files.makeFolder(join(folder, 'x'))).toBe('created')
    expect(await files.makeFolder(join(folder, 'x'))).toBe('exists')
    await expect(files.makeFolder(join(folder, 'fehlt', 'x'))).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('löscht eine Datei und meldet eine fehlende', async () => {
    const target = join(folder, 'a.md')
    await writeFile(target, 'x')
    expect(await files.remove(target)).toBe('removed')
    expect(await files.remove(target)).toBe('missing')
  })
})
