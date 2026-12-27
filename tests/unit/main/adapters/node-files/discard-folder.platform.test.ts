// ADR 0048: Löschen, ohne Verweisen zu folgen. Echte Ordner, Junctions (Windows) und Symlinks in einem Temp-Ordner.
import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  rmdir,
  symlink,
  unlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { discardFolder } from '@src/main/adapters/node-files/discard-folder'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

let root: AbsolutePath
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-discard-'))))
  await mkdir(at('draussen', 'tief'), { recursive: true })
  await writeFile(at('draussen', 'a.txt'), 'a')
  await writeFile(at('draussen', 'tief', 'b.txt'), 'b')
})
afterEach(() => rm(root, { recursive: true, force: true }))

const at = (...parts: string[]) => absolutePath(join(root, ...parts))
const failing = (code: string) => Object.assign(new Error(code), { code })
const never = () => new AbortController().signal
const link = (path: string) => symlink(at('draussen'), path, 'junction')

/** Das Ziel der Verweise hat noch alles. */
async function expectOutside() {
  expect((await readdir(at('draussen'))).sort()).toEqual(['a.txt', 'tief'])
  expect(await readFile(at('draussen', 'a.txt'), 'utf8')).toBe('a')
  expect(await readFile(at('draussen', 'tief', 'b.txt'), 'utf8')).toBe('b')
}

async function filled() {
  await mkdir(at('box', 'src', 'tief'), { recursive: true })
  await mkdir(at('box', '.minimap'))
  await writeFile(at('box', '.minimap', 'sandbox.json'), '{}')
  await writeFile(at('box', '.minimap', 'setup.json'), '{}')
  await writeFile(at('box', 'src', 'tief', 'c.txt'), 'c')
}
const keepLast = '.minimap/sandbox.json'

describe('Ordner löschen, ohne Verweisen zu folgen', () => {
  it('entfernt Verweise in jeder Tiefe und lässt ihr Ziel, wie es ist', async () => {
    await filled()
    await link(at('box', 'node_modules'))
    await link(at('box', 'src', 'tief', 'verweis'))
    await symlink(at('fehlt'), at('box', 'src', 'ohne-ziel'), 'junction')
    expect(await sandboxFolders().discard(at('box'), { signal: never(), keepLast })).toBe('removed')
    expect(await readdir(root)).toEqual(['draussen'])
    await expectOutside()
  })

  it('entfernt einen Ordner, der selbst ein Verweis ist, ohne hineinzugehen', async () => {
    await link(at('box'))
    expect(await sandboxFolders().discard(at('box'), { signal: never(), keepLast })).toBe('removed')
    expect(await readdir(root)).toEqual(['draussen'])
    await expectOutside()
  })

  it('löscht auch schreibgeschützte Dateien, wie Git sie anlegt', async () => {
    await filled()
    await chmod(at('box', 'src', 'tief', 'c.txt'), 0o444)
    expect(await sandboxFolders().discard(at('box'), { signal: never() })).toBe('removed')
    expect(await sandboxFolders().discard(at('box'), { signal: never() })).toBe('removed')
  })

  it('hört nach dem Abbruch auf; die Markierung liegt noch da', async () => {
    await filled()
    const stop = new AbortController()
    const slow = async (path: string) => {
      await unlink(path)
      stop.abort()
    }
    const options = { signal: stop.signal, keepLast }
    expect(await discardFolder(at('box'), options, { unlink: slow })).toBe('stopped')
    expect((await lstat(at('box', '.minimap', 'sandbox.json'))).isFile()).toBe(true)
  })

  it('lässt nur liegen, was sich nicht löschen lässt, und die Markierung', async () => {
    await filled()
    await writeFile(at('box', 'src', 'frei.txt'), '')
    const held = (path: string) => (path.endsWith('c.txt') ? Promise.reject(failing('EBUSY')) : unlink(path))
    const steps = { unlink: held, wait: async () => {} }
    expect(await discardFolder(at('box'), { signal: never(), keepLast }, steps)).toEqual({ reason: 'locked' })
    expect(await readdir(at('box', '.minimap'))).toContain('sandbox.json')
    expect(await readdir(at('box', 'src'))).toEqual(['tief'])
  })

  it('wartet kurz auf einen gehaltenen Ordner', async () => {
    await filled()
    let tries = 0
    const held = (path: string) => (tries++ === 0 ? Promise.reject(failing('EBUSY')) : rmdir(path))
    const steps = { rmdir: held, wait: async () => {} }
    expect(await discardFolder(at('box'), { signal: never() }, steps)).toBe('removed')
  })

  it('geht nicht in ein eingehängtes Laufwerk', async () => {
    await filled()
    const mounted = async (path: string) => path.endsWith('src')
    expect(await discardFolder(at('box'), { signal: never() }, { mounted })).toEqual({ reason: 'failed' })
    expect(await readFile(at('box', 'src', 'tief', 'c.txt'), 'utf8')).toBe('c')
  })
})

describe('Was im Sandbox-Ordner liegt', () => {
  it('unterscheidet Ordner, Verweis und Datei', async () => {
    const folders = sandboxFolders()
    await link(at('verweis'))
    await writeFile(at('datei'), '')
    expect(await folders.kind(at('draussen'))).toBe('folder')
    expect(await folders.kind(at('verweis'))).toBe('link')
    expect(await folders.kind(at('datei'))).toBe('other')
    expect(await folders.kind(at('fehlt'))).toBe('missing')
    expect(await folders.names(at('draussen'))).toEqual(expect.arrayContaining(['a.txt', 'tief']))
    expect(await folders.names(at('fehlt'))).toEqual([])
  })

  it('versucht das Umbenennen nach dem Abbruch nicht noch einmal', async () => {
    const stop = new AbortController()
    let tries = 0
    const held = async () => {
      tries++
      stop.abort()
      return Promise.reject(failing('EBUSY'))
    }
    const folders = sandboxFolders(held, async () => {})
    expect(await folders.move(at('draussen'), root, 'x', stop.signal)).toEqual({ reason: 'locked' })
    expect(tries).toBe(1)
  })
})
