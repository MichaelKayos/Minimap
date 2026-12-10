import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { listFolders, resolveFolder } from '@src/main/environment/folders'
import { readEntries, resolveEntry } from '@src/main/explorer/entries'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

const windows = process.platform === 'win32'

/** Eine Umgebung mit Ordner, Datei und Verweisen nach innen und außen. */
let root: string
let env: AbsolutePath
let outside: string

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pfade-')))
  env = absolutePath(join(root, 'Umgebung'))
  outside = join(root, 'Draußen')
  await mkdir(join(env, 'src', 'tief'), { recursive: true })
  await mkdir(outside)
  await writeFile(join(env, 'src', 'a.ts'), 'a')
  await writeFile(join(outside, 'geheim.txt'), 'geheim')
  // Verzeichnis-Verknüpfungen gehen unter Windows ohne besondere Rechte.
  await symlink(outside, join(env, 'nach-draussen'), 'junction')
  await symlink(join(env, 'src'), join(env, 'nach-innen'), 'junction')
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

/** Reihenfolge des Dateisystems ist offen: nach Name (Codepunkte) ordnen, die Vollständigkeit bleibt geprüft. */
const byName = <T extends { name: string }>(entries: T[]): T[] =>
  [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

describe('Startordner prüfen (folders.ts)', () => {
  it('nimmt Ordner der Umgebung, keine außerhalb, keine Datei, keinen Verweis nach außen', async () => {
    expect(await resolveFolder(environmentFiles, env, 'src')).toBe(join(env, 'src'))
    expect(await resolveFolder(environmentFiles, env, '')).toBe(env)
    expect(await resolveFolder(environmentFiles, env, '..')).toBeUndefined()
    expect(await resolveFolder(environmentFiles, env, join('..', 'Draußen'))).toBeUndefined()
    expect(await resolveFolder(environmentFiles, env, join('src', 'a.ts'))).toBeUndefined()
    expect(await resolveFolder(environmentFiles, env, 'fehlt')).toBeUndefined()
    expect(await resolveFolder(environmentFiles, env, 'nach-draussen')).toBeUndefined()
    // Ein Verweis nach innen führt zum echten Ordner.
    expect(await resolveFolder(environmentFiles, env, 'nach-innen')).toBe(join(env, 'src'))
  })

  it('listet Ordner Ebene für Ebene, ohne Verweisen zu folgen', async () => {
    const { folders, truncated } = await listFolders(environmentFiles, env)
    expect(truncated).toBe(false)
    expect(folders).toEqual(['', 'src', join('src', 'tief')])
  })
})

describe('Einträge aus der Oberfläche prüfen (entries.ts)', () => {
  it('lehnt Pfade außerhalb, über .. und die Umgebung selbst ab', async () => {
    expect(await resolveEntry(environmentFiles, env, join('src', 'a.ts'))).toEqual({
      path: join(env, 'src', 'a.ts'),
      target: join(env, 'src', 'a.ts')
    })
    expect(await resolveEntry(environmentFiles, env, '')).toBeUndefined()
    expect(await resolveEntry(environmentFiles, env, '.')).toBeUndefined()
    expect(await resolveEntry(environmentFiles, env, join('..', 'Draußen', 'geheim.txt'))).toBeUndefined()
    expect(await resolveEntry(environmentFiles, env, join('src', '..', '..', 'Draußen'))).toBeUndefined()
    expect(await resolveEntry(environmentFiles, env, join(outside, 'geheim.txt'))).toBeUndefined()
    expect(await resolveEntry(environmentFiles, env, 42)).toBeUndefined()
    expect(await resolveEntry(environmentFiles, env, 'fehlt.txt')).toBeUndefined()
    if (windows) expect(await resolveEntry(environmentFiles, env, '\\\\server\\freigabe\\x')).toBeUndefined()
  })

  it('kennt einen Verweis nach außen, gibt aber sein Ziel nicht heraus', async () => {
    expect(await resolveEntry(environmentFiles, env, 'nach-draussen')).toEqual({
      path: join(env, 'nach-draussen'),
      target: undefined
    })
    // Durch den Verweis hindurch liegt der Pfad außerhalb.
    expect(await resolveEntry(environmentFiles, env, join('nach-draussen', 'geheim.txt'))).toBeUndefined()
  })

  it('liefert unsortiert und markiert Verweise nach innen und außen', async () => {
    expect(byName(await readEntries(environmentFiles, env, entryPath('')))).toEqual([
      { name: 'nach-draussen', kind: 'folder', link: 'outside' },
      { name: 'nach-innen', kind: 'folder', link: 'inside' },
      { name: 'src', kind: 'folder' }
    ])
    expect(byName(await readEntries(environmentFiles, env, entryPath('src')))).toEqual([
      { name: 'a.ts', kind: 'file' },
      { name: 'tief', kind: 'folder' }
    ])
  })

  it('liest keinen Ordner durch einen Verweis nach außen (technik/111)', async () => {
    await expect(readEntries(environmentFiles, env, entryPath('nach-draussen'))).rejects.toThrow(
      'outside: nach-draussen'
    )
    await expect(readEntries(environmentFiles, env, entryPath('fehlt'))).rejects.toThrow('missing: fehlt')
  })
})
