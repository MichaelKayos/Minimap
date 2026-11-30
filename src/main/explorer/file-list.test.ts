import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { listFiles } from './file-list'

let root: string
let environment: string

async function file(...parts: string[]): Promise<void> {
  const path = join(environment, ...parts)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, '')
}

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-files-')))
  environment = join(root, 'projekt')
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
  await symlink(join(root, 'aussen'), join(environment, 'ordner-raus'))
  await symlink(join(root, 'aussen', 'geheim.txt'), join(environment, 'datei-raus'))
  await symlink(environment, join(environment, 'src', 'kreis'))
  await symlink(join(environment, 'README.md'), join(environment, 'src', 'datei-rein'))
  await symlink(join(environment, 'fehlt'), join(environment, 'ohne-ziel'))
  await symlink('selbst', join(environment, 'selbst'))
})

afterAll(() => rm(root, { recursive: true, force: true }))

/** Alle gemeldeten Dateien und ob welche fehlen. */
async function list(limit?: number, signal?: AbortSignal) {
  const files: string[] = []
  let last: { truncated: boolean; unreadable: number } | undefined
  await listFiles(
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
    expect(files.toSorted()).toEqual([
      '.DS_Store',
      '.git/HEAD',
      '.gitignore',
      'README.md',
      // Ein Verweis ist ein Eintrag wie im Baum. Sein Ziel liest hier niemand.
      'datei-raus',
      'node_modules/paket/index.js',
      'ohne-ziel',
      'selbst',
      'src/datei-rein',
      'src/tief/noch/tiefer.ts'
    ])
    expect(done).toBe(true)
    expect(truncated).toBe(false)
  })

  it('zählt die Ordner, die sich nicht lesen lassen', async () => {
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
    const { files, truncated } = await list(7)
    expect(files).toHaveLength(7)
    expect(files).toContain('README.md')
    expect(files).not.toContain('src/tief/noch/tiefer.ts')
    expect(truncated).toBe(true)
  })

  it('kürzt nicht, wenn die Dateien genau passen', async () => {
    expect((await list(10)).truncated).toBe(false)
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
