/**
 * Gründe und Wiederholung beim Ersetzen je System (testing/64): Das System kommt
 * als Kennung in den Test, nicht von `process.platform`; Pfade und Dateisystem
 * bleiben die des Rechners.
 */
import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const host = vi.hoisted(() => ({ id: 'linux' as 'win32' | 'darwin' | 'linux' }))

vi.mock('@src/main/adapters/platform', async (original) => {
  const actual = await original<typeof import('@src/main/adapters/platform')>()
  const platform = new Proxy(actual.platform, {
    get: (target, key, receiver) => (key === 'id' ? host.id : Reflect.get(target, key, receiver))
  })
  return { ...actual, platform }
})

vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  return { ...actual, rename: vi.fn(actual.rename) }
})

const fs = await import('node:fs/promises')
const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')
const { environmentFiles: files } = await import('@src/main/adapters/node-files/text-files')

const refused = (code: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: refused`), { code })

let temp: string
let folder: AbsolutePath
let counter = 0

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-platform-reasons-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))
beforeEach(async () => {
  folder = absolutePath(join(temp, `case-${++counter}`))
  await mkdir(folder)
  await writeFile(join(folder, 'a.md'), 'alt')
})
afterEach(() => {
  vi.mocked(fs.rename).mockReset().mockImplementation(actual.rename)
})

describe('Ersetzen mit EPERM je System (testing/64)', () => {
  it('win32: nennt die Datei gesperrt, nach zehn Versuchen', async () => {
    host.id = 'win32'
    vi.mocked(fs.rename).mockRejectedValue(refused('EPERM'))

    expect(await files.writeText(folder, entryPath('a.md'), 'neu', 'any')).toEqual({ reason: 'locked' })
    expect(fs.rename).toHaveBeenCalledTimes(10)
    expect(await readFile(join(folder, 'a.md'), 'utf8')).toBe('alt')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it.each(['linux', 'darwin'] as const)('%s: nennt fehlende Rechte, ohne zu wiederholen', async (id) => {
    host.id = id
    vi.mocked(fs.rename).mockRejectedValue(refused('EPERM'))

    expect(await files.writeText(folder, entryPath('a.md'), 'neu', 'any')).toEqual({ reason: 'denied' })
    expect(fs.rename).toHaveBeenCalledOnce()
    expect(await readFile(join(folder, 'a.md'), 'utf8')).toBe('alt')
    expect(await readdir(folder)).toEqual(['a.md'])
  })

  it.each(['win32', 'linux', 'darwin'] as const)('%s: nennt EBUSY gesperrt und EACCES fehlende Rechte', async (id) => {
    host.id = id
    vi.mocked(fs.rename).mockRejectedValue(refused('EBUSY'))
    expect(await files.writeText(folder, entryPath('a.md'), 'neu', 'any')).toEqual({ reason: 'locked' })
    vi.mocked(fs.rename).mockRejectedValue(refused('EACCES'))
    expect(await files.writeText(folder, entryPath('a.md'), 'neu', 'any')).toEqual({ reason: 'denied' })
  })

  it('win32: ersetzt, sobald das andere Programm die Datei freigibt', async () => {
    host.id = 'win32'
    vi.mocked(fs.rename).mockRejectedValueOnce(refused('EPERM')).mockRejectedValueOnce(refused('EBUSY'))

    expect(await files.writeText(folder, entryPath('a.md'), 'neu', 'any')).toHaveProperty('version')
    expect(fs.rename).toHaveBeenCalledTimes(3)
    expect(await readFile(join(folder, 'a.md'), 'utf8')).toBe('neu')
  })
})
