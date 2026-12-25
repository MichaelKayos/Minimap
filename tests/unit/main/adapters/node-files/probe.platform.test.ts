import { absolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, readdir, readFile, readlink, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'

/**
 * Lässt, sobald gesetzt, den Eintrag unter diesem Pfad genau dann entstehen,
 * wenn das Aufräumen geprüft hat, dass der Name frei ist: der Wettlauf zwischen
 * Prüfen und Zurückbenennen.
 */
const race = vi.hoisted(() => ({ path: undefined as string | undefined }))
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return {
    ...actual,
    lstat: (async (path: string, ...rest: unknown[]) => {
      try {
        return await (actual.lstat as (...args: unknown[]) => Promise<unknown>)(path, ...rest)
      } catch (error) {
        if (path === race.path) {
          race.path = undefined
          await actual.writeFile(path, 'neu')
        }
        throw error
      }
    }) as typeof actual.lstat
  }
})

let root: string
let counter = 0
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-probe-')))
})
afterAll(() => rm(root, { recursive: true, force: true }))
afterEach(() => {
  vi.useRealTimers()
  race.path = undefined
})

async function folder(): Promise<string> {
  const path = join(root, `case-${++counter}`)
  await mkdir(path)
  return path
}

const STRANDED = '.a.md.minimap-0123456789ab.probe'

describe('probeMove räumt liegengebliebene Proben auf', () => {
  it('benennt eine alte Probe zurück, wenn ihr Name frei ist, und löscht nichts', async () => {
    const env = absolutePath(await folder())
    await writeFile(join(env, STRANDED), 'mein Text')
    await writeFile(join(env, 'b.md'), 'b')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, entryPath('b.md'))).toBe('movable')
    expect((await readdir(env)).sort()).toEqual(['a.md', 'b.md'])
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('mein Text')
  })

  it('lässt eine frische Probe stehen: Sie gehört einer laufenden', async () => {
    const env = absolutePath(await folder())
    await writeFile(join(env, STRANDED), 'mein Text')
    await writeFile(join(env, 'b.md'), 'b')
    expect(await files.probeMove(env, entryPath('b.md'))).toBe('movable')
    expect((await readdir(env)).sort()).toEqual([STRANDED, 'b.md'])
  })

  it('lässt eine alte Probe stehen, wenn ihr Name schon wieder belegt ist, und überschreibt nichts', async () => {
    const env = absolutePath(await folder())
    await writeFile(join(env, STRANDED), 'alt')
    await writeFile(join(env, 'a.md'), 'neu')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, entryPath('a.md'))).toBe('movable')
    expect((await readdir(env)).sort()).toEqual([STRANDED, 'a.md'])
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('neu')
    expect(await readFile(join(env, STRANDED), 'utf8')).toBe('alt')
  })

  it('überschreibt nicht, was zwischen Prüfen und Zurückbenennen unter dem Namen entsteht', async () => {
    const env = absolutePath(await folder())
    await writeFile(join(env, STRANDED), 'alt')
    await writeFile(join(env, 'b.md'), 'b')
    race.path = join(env, 'a.md')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, entryPath('b.md'))).toBe('movable')
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('neu')
    expect(await readFile(join(env, STRANDED), 'utf8')).toBe('alt')
  })

  it('benennt einen alten Ordner als Probe zurück, mit Inhalt', async () => {
    const env = absolutePath(await folder())
    const stranded = '.notizen.minimap-0123456789ab.probe'
    await mkdir(join(env, stranded))
    await writeFile(join(env, stranded, 'x.md'), 'x')
    await writeFile(join(env, 'b.md'), 'b')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, entryPath('b.md'))).toBe('movable')
    expect((await readdir(env)).sort()).toEqual(['b.md', 'notizen'])
    expect(await readFile(join(env, 'notizen', 'x.md'), 'utf8')).toBe('x')
  })

  it('legt einen Verweis als Probe neu an, ohne zu überschreiben, was inzwischen dort liegt', async ({ skip }) => {
    skip(process.platform === 'win32', 'nicht unter Windows: Verweise auf Dateien brauchen dort besondere Rechte')
    const env = absolutePath(await folder())
    await symlink('ziel.md', join(env, STRANDED))
    await symlink('ziel.md', join(env, '.c.md.minimap-0123456789ab.probe'))
    await writeFile(join(env, 'b.md'), 'b')
    race.path = join(env, 'a.md')
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1000 })
    expect(await files.probeMove(env, entryPath('b.md'))).toBe('movable')
    expect(await readFile(join(env, 'a.md'), 'utf8')).toBe('neu')
    expect(await readlink(join(env, STRANDED))).toBe('ziel.md')
    expect(await readlink(join(env, 'c.md'))).toBe('ziel.md')
  })
})
