import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isInside, listFolders, resolveFolder } from '../../../../src/main/folders'
import { readEntries, resolveEntry } from '../../../../src/main/explorer/entries'

const windows = process.platform === 'win32'

/** Eine Umgebung mit Ordner, Datei und Verweisen nach innen und außen. */
let root: string
let env: string
let outside: string

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pfade-')))
  env = join(root, 'Umgebung')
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

describe('isInside: liegt ein Pfad in der Umgebung? (Q8)', () => {
  it('lehnt .., andere Laufwerke und UNC-Pfade ab', () => {
    expect(isInside(env, join(env, 'src'))).toBe(true)
    expect(isInside(env, env)).toBe(true)
    expect(isInside(env, join(env, '..'))).toBe(false)
    expect(isInside(env, join(env, '..', 'Draußen'))).toBe(false)
    expect(isInside(env, join(env, 'src', '..', '..'))).toBe(false)
    // Ein Ordner, der nur so anfängt wie die Umgebung.
    expect(isInside(env, `${env}-Kopie`)).toBe(false)
    if (windows) {
      const other = env.startsWith('C') ? 'D:\\Projekt' : 'C:\\Projekt'
      expect(isInside(env, other)).toBe(false)
      expect(isInside(env, '\\\\server\\freigabe\\datei')).toBe(false)
    }
  })

  // Nur macOS behandelt beide als denselben Ordner; unter Linux und NTFS sind es zwei (technik/54).
  it('vergleicht Umlaute zerlegt und zusammengesetzt nur unter macOS gleich', () => {
    const nfd = join(root, 'Übung'.normalize('NFD'))
    const nfc = join(root, 'Übung'.normalize('NFC'), 'x')
    expect(isInside(nfd, nfc)).toBe(process.platform === 'darwin')
  })
})

describe('Startordner prüfen (folders.ts)', () => {
  it('nimmt Ordner der Umgebung, keine außerhalb, keine Datei, keinen Verweis nach außen', async () => {
    expect(await resolveFolder(env, 'src')).toBe(join(env, 'src'))
    expect(await resolveFolder(env, '')).toBe(env)
    expect(await resolveFolder(env, '..')).toBeUndefined()
    expect(await resolveFolder(env, join('..', 'Draußen'))).toBeUndefined()
    expect(await resolveFolder(env, join('src', 'a.ts'))).toBeUndefined()
    expect(await resolveFolder(env, 'fehlt')).toBeUndefined()
    expect(await resolveFolder(env, 'nach-draussen')).toBeUndefined()
    // Ein Verweis nach innen führt zum echten Ordner.
    expect(await resolveFolder(env, 'nach-innen')).toBe(join(env, 'src'))
  })

  it('listet Ordner Ebene für Ebene, ohne Verweisen zu folgen', async () => {
    const { folders, truncated } = await listFolders(env)
    expect(truncated).toBe(false)
    expect(folders).toEqual(['', 'src', join('src', 'tief')])
  })
})

describe('Einträge aus der Oberfläche prüfen (entries.ts)', () => {
  it('lehnt Pfade außerhalb, über .. und die Umgebung selbst ab', async () => {
    expect(await resolveEntry(env, join('src', 'a.ts'))).toEqual({ path: join(env, 'src', 'a.ts'), target: join(env, 'src', 'a.ts') })
    expect(await resolveEntry(env, '')).toBeUndefined()
    expect(await resolveEntry(env, '.')).toBeUndefined()
    expect(await resolveEntry(env, join('..', 'Draußen', 'geheim.txt'))).toBeUndefined()
    expect(await resolveEntry(env, join('src', '..', '..', 'Draußen'))).toBeUndefined()
    expect(await resolveEntry(env, join(outside, 'geheim.txt'))).toBeUndefined()
    expect(await resolveEntry(env, 42)).toBeUndefined()
    expect(await resolveEntry(env, 'fehlt.txt')).toBeUndefined()
    if (windows) expect(await resolveEntry(env, '\\\\server\\freigabe\\x')).toBeUndefined()
  })

  it('kennt einen Verweis nach außen, gibt aber sein Ziel nicht heraus', async () => {
    expect(await resolveEntry(env, 'nach-draussen')).toEqual({ path: join(env, 'nach-draussen'), target: undefined })
    // Durch den Verweis hindurch liegt der Pfad außerhalb.
    expect(await resolveEntry(env, join('nach-draussen', 'geheim.txt'))).toBeUndefined()
  })

  it('zeigt Ordner vor Dateien und markiert Verweise nach innen und außen', async () => {
    expect(await readEntries(env, env)).toEqual([
      { name: 'nach-draussen', kind: 'folder', link: 'outside' },
      { name: 'nach-innen', kind: 'folder', link: 'inside' },
      { name: 'src', kind: 'folder' }
    ])
  })
})
