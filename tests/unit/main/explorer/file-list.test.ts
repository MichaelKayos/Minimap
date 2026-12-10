import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import { listFiles } from '@src/main/explorer/file-list'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

let root: string
let environment: AbsolutePath
/** Verweise auf Dateien, die sich anlegen ließen. Windows braucht dafür Rechte. */
const fileLinks: string[] = []

/** Unter Windows geht ein Verweis auf einen Ordner ohne Rechte als Junction. */
const folderLink = (target: string, path: string): Promise<void> =>
  symlink(target, path, process.platform === 'win32' ? 'junction' : 'dir')

async function fileLink(target: string, ...parts: string[]): Promise<void> {
  if (await tryFileSymlink(target, join(environment, ...parts))) fileLinks.push(parts.join('/'))
}

async function file(...parts: string[]): Promise<void> {
  const path = join(environment, ...parts)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, '')
}

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-files-')))
  environment = absolutePath(join(root, 'projekt'))
  await mkdir(join(root, 'aussen'), { recursive: true })
  await writeFile(join(root, 'aussen', 'geheim.txt'), '')
  await file('README.md')
  await file('.DS_Store')
  await file('.gitignore')
  await file('.git', 'HEAD')
  await file('node_modules', 'paket', 'index.js')
  await file('src', 'tief', 'noch', 'tiefer.ts')
  await mkdir(join(environment, 'leer'))
  await writeFile(join(environment, '.gitignore'), 'node_modules\nREADME.md\n')
  // Verweise: nach außen, im Kreis, ins Innere, ohne Ziel und auf sich selbst.
  await folderLink(join(root, 'aussen'), join(environment, 'ordner-raus'))
  await fileLink(join(root, 'aussen', 'geheim.txt'), 'datei-raus')
  await folderLink(environment, join(environment, 'src', 'kreis'))
  await fileLink(join(environment, 'README.md'), 'src', 'datei-rein')
  await fileLink(join(environment, 'fehlt'), 'ohne-ziel')
  await fileLink('selbst', 'selbst')
})

afterAll(() => rm(root, { recursive: true, force: true }))

/** Alle gemeldeten Dateien und ob welche fehlen. */
async function list(limit?: number, signal?: AbortSignal) {
  const files: string[] = []
  let last: { truncated: boolean; unreadable: number } | undefined
  await listFiles(
    environmentFiles,
    environment,
    (chunk) => {
      files.push(...chunk.files)
      if (chunk.done) last = chunk
    },
    { limit, signal }
  )
  return { files, done: !!last, truncated: last?.truncated, unreadable: last?.unreadable }
}

describe('listFiles', () => {
  it('nennt jede Datei, ohne Ausnahmen, und folgt keinem Verweis in einen Ordner', async () => {
    const { files, done, truncated } = await list()
    expect(files.toSorted()).toEqual(
      [
        '.DS_Store',
        '.git/HEAD',
        '.gitignore',
        'README.md',
        'node_modules/paket/index.js',
        'src/tief/noch/tiefer.ts',
        // Ein Verweis ist ein Eintrag wie im Baum. Sein Ziel liest hier niemand.
        ...fileLinks
      ].toSorted()
    )
    expect(done).toBe(true)
    expect(truncated).toBe(false)
  })

  // Unter Windows sperrt `chmod` das Lesen eines Ordners nicht.
  it('zählt die Ordner, die sich nicht lesen lassen', async ({ skip }) => {
    if (process.platform === 'win32') skip('Unter Windows sperrt chmod das Lesen eines Ordners nicht.')
    expect((await list()).unreadable).toBe(0)
    const locked = join(environment, 'src', 'tief')
    await chmod(locked, 0o000)
    try {
      const { files, unreadable } = await list()
      expect(unreadable).toBe(1)
      expect(files).toContain('README.md')
    } finally {
      await chmod(locked, 0o755)
    }
  })

  it('lässt über der Obergrenze die tiefsten weg und sagt es', async () => {
    const limit = (await list()).files.length - 3
    const { files, truncated } = await list(limit)
    expect(files).toHaveLength(limit)
    expect(files).toContain('README.md')
    expect(files).not.toContain('src/tief/noch/tiefer.ts')
    expect(truncated).toBe(true)
  })

  it('kürzt nicht, wenn die Dateien genau passen', async () => {
    expect((await list((await list()).files.length)).truncated).toBe(false)
  })

  it('hört nach dem Abbrechen auf und meldet nichts mehr', async () => {
    expect(await list(undefined, AbortSignal.abort())).toEqual({
      files: [],
      done: false,
      truncated: undefined,
      unreadable: undefined
    })
  })
})
