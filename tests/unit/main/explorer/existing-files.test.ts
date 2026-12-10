/** Vorhandene Dateien für Dateipfade im Terminal (terminal/55), gegen echte Ordner und den Node-Adapter. */
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { existingFiles } from '@src/main/explorer/existing-files'
import { absolutePath, type AbsolutePath, type EntryPath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'

let root: string
let env: AbsolutePath
const platform = pathPlatformFor(process.platform)
/** Ob die Platte Groß- und Kleinschreibung nicht unterscheidet (Windows, meist macOS). */
let foldsCase = false

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-existing-')))
  env = absolutePath(join(root, 'env'))
  await mkdir(join(env, 'src', 'Inner'), { recursive: true })
  await writeFile(join(env, 'src', 'Inner', 'Foo.ts'), 'x')
  await writeFile(join(env, 'README.md'), '# A')
  foldsCase = await realpath(join(env, 'SRC')).then(
    () => true,
    () => false
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

const ask = (...entries: string[]) => existingFiles(environmentFiles, env, entries as EntryPath[], platform)

describe('existingFiles', () => {
  it('gibt je vorhandener Datei ihren Eintrag, sonst null', async () => {
    expect(await ask('src/Inner/Foo.ts', 'src/Inner', 'src/weg.ts', '../x.ts')).toEqual([
      'src/Inner/Foo.ts',
      null,
      null,
      null
    ])
  })

  it('gibt einen Eintrag in anderer Schreibung so zurück, wie er auf der Platte steht', async () => {
    if (!foldsCase) return
    expect(await ask('SRC/inner/foo.TS', 'readme.md')).toEqual(['src/Inner/Foo.ts', 'README.md'])
  })

  it('behält den Eintrag unter einem verwiesenen Ordner, statt ins Ziel zu wechseln', async () => {
    await symlink(join(env, 'src'), join(env, 'verweis'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await ask('verweis/Inner/Foo.ts')).toEqual(['verweis/Inner/Foo.ts'])
  })

  it('behält den Eintrag eines Verweises, statt dem Ziel zu folgen', async () => {
    const made = await symlink(join(env, 'README.md'), join(env, 'Verweis.md'), 'file').then(
      () => true,
      () => false
    )
    // Ohne Recht, Verweise anzulegen (Windows ohne Entwicklermodus), gibt es nichts zu prüfen.
    if (!made) return
    expect(await ask('Verweis.md')).toEqual(['Verweis.md'])
  })
})
