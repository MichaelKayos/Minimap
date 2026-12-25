import { absolutePath, type AbsolutePath, entryPath } from '@src/shared/brands'
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { CANVAS_EDIT_BYTES } from '@src/shared/canvas/model'
import { PREVIEW_TEXT_BYTES } from '@src/shared/explorer'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { readCanvas, saveCanvas, vaultRootOf } from '@src/main/ipc/plugins/canvas/file'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'

let root: string
let environment: AbsolutePath

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-canvas-')))
  environment = absolutePath(join(root, 'projekt'))
  await mkdir(environment, { recursive: true })
  await writeFile(join(root, 'geheim.canvas'), 'geheim')
})

afterAll(() => rm(root, { recursive: true, force: true }))

async function file(name: string, content: string): Promise<string> {
  await writeFile(join(environment, name), content)
  return name
}

describe('readCanvas', () => {
  it('liest die ganze Datei mit Prüfsumme', async () => {
    const text = `{"nodes":"${'ä'.repeat(PREVIEW_TEXT_BYTES)}"}`
    const name = entryPath(await file('gross.canvas', text))
    expect(await readCanvas(environmentFiles, environment, name)).toEqual({
      kind: 'text',
      text,
      hash: sha256OfText(text)
    })
  })

  it('meldet tooLarge über CANVAS_EDIT_BYTES', async () => {
    const name = entryPath(await file('riesig.canvas', ''))
    await truncate(join(environment, name), CANVAS_EDIT_BYTES + 1)
    expect(await readCanvas(environmentFiles, environment, name)).toEqual({ kind: 'tooLarge' })
  })

  it('liefert Text auch ohne gültiges JSON, aber keine Binärdaten', async () => {
    const name = entryPath(await file('kaputt.canvas', 'kein json'))
    expect(await readCanvas(environmentFiles, environment, name)).toMatchObject({ kind: 'text', text: 'kein json' })
    await writeFile(join(environment, 'bin.canvas'), new Uint8Array([0, 1, 2, 255]))
    expect(await readCanvas(environmentFiles, environment, entryPath('bin.canvas'))).toEqual({
      kind: 'unavailable',
      reason: 'unreadable'
    })
  })

  it('meldet fehlende Dateien', async () => {
    expect(await readCanvas(environmentFiles, environment, entryPath('nirgends.canvas'))).toEqual({
      kind: 'unavailable',
      reason: 'missing'
    })
  })

  it('meldet Ziele außerhalb', async ({ skip }) => {
    if (!(await tryFileSymlink(join(root, 'geheim.canvas'), join(environment, 'raus.canvas')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    expect(await readCanvas(environmentFiles, environment, entryPath('raus.canvas'))).toEqual({
      kind: 'unavailable',
      reason: 'outside'
    })
  })
})

describe('saveCanvas', () => {
  it('speichert bei passender Prüfsumme und meldet die neue', async () => {
    const name = entryPath(await file('a.canvas', 'alt'))
    const result = await saveCanvas(environmentFiles, environment, name, sha256OfText('alt'), 'neu', false)
    expect(result).toEqual({ kind: 'saved', hash: sha256OfText('neu') })
    expect(await readFile(join(environment, name), 'utf8')).toBe('neu')
    // Keine Temp-Dateien übrig.
    expect((await readdir(environment)).filter((entry) => entry.endsWith('.tmp'))).toEqual([])
  })

  it('lehnt Schreiben mit veraltetem Stand ab', async () => {
    const name = entryPath(await file('b.canvas', 'von außen geändert'))
    const result = await saveCanvas(environmentFiles, environment, name, sha256OfText('alt'), 'meins', false)
    expect(result).toEqual({
      kind: 'changed',
      state: { kind: 'text', text: 'von außen geändert', hash: sha256OfText('von außen geändert') }
    })
    expect(await readFile(join(environment, name), 'utf8')).toBe('von außen geändert')
    expect((await readdir(environment)).filter((entry) => entry.endsWith('.tmp'))).toEqual([])
  })

  it('schreibt nicht durch Verweise nach außen', async ({ skip }) => {
    if (!(await tryFileSymlink(join(root, 'geheim.canvas'), join(environment, 'nach-aussen.canvas')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    const result = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('nach-aussen.canvas'),
      sha256OfText('geheim'),
      'x',
      false
    )
    expect(result).toMatchObject({ kind: 'failed', reason: 'outside' })
    expect(await readFile(join(root, 'geheim.canvas'), 'utf8')).toBe('geheim')
  })

  it('liest und schreibt nicht durch einen Ordner-Verweis nach außen, auch nicht neu (architecture/37)', async () => {
    await symlink(root, join(environment, 'raus-ordner'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await readCanvas(environmentFiles, environment, entryPath('raus-ordner/geheim.canvas'))).toEqual({
      kind: 'unavailable',
      reason: 'missing'
    })
    const replaced = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('raus-ordner/geheim.canvas'),
      sha256OfText('geheim'),
      'x',
      true
    )
    expect(replaced).toMatchObject({ kind: 'failed', reason: 'outside' })
    const created = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('raus-ordner/neu.canvas'),
      sha256OfText(''),
      '{}',
      true
    )
    expect(created).toMatchObject({ kind: 'failed', reason: 'outside' })
    expect(await readFile(join(root, 'geheim.canvas'), 'utf8')).toBe('geheim')
    await expect(lstat(join(root, 'neu.canvas'))).rejects.toThrow()
  })

  it('schreibt nicht aus der Umgebung hinaus', async () => {
    const result = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('../geheim.canvas'),
      sha256OfText('geheim'),
      'x',
      true
    )
    expect(result).toMatchObject({ kind: 'failed', reason: 'outside' })
    expect(await readFile(join(root, 'geheim.canvas'), 'utf8')).toBe('geheim')
  })

  it('legt eine gelöschte Datei nur mit create an', async () => {
    await mkdir(join(environment, 'neu'), { recursive: true })
    const ohne = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('neu/weg.canvas'),
      sha256OfText(''),
      '{}',
      false
    )
    expect(ohne).toMatchObject({ kind: 'failed', reason: 'missing' })
    await expect(lstat(join(environment, 'neu', 'weg.canvas'))).rejects.toThrow()

    const mit = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('neu/weg.canvas'),
      sha256OfText(''),
      '{}',
      true
    )
    expect(mit).toEqual({ kind: 'saved', hash: sha256OfText('{}') })
    expect(await readFile(join(environment, 'neu', 'weg.canvas'), 'utf8')).toBe('{}')
  })

  it('vergleicht auch mit create, solange die Datei da ist, und kennt nur Pfade als Text', async () => {
    const name = entryPath(await file('c.canvas', 'von außen'))
    const result = await saveCanvas(environmentFiles, environment, name, sha256OfText('alt'), 'meins', true)
    expect(result).toMatchObject({ kind: 'changed', state: { kind: 'text', text: 'von außen' } })
    expect(await readFile(join(environment, name), 'utf8')).toBe('von außen')
    expect((await readdir(environment)).filter((entry) => entry.endsWith('.tmp'))).toEqual([])
  })

  it('legt nichts an, wenn der Ordner fehlt', async () => {
    const result = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('kein-ordner/x.canvas'),
      sha256OfText(''),
      '{}',
      true
    )
    expect(result).toMatchObject({ kind: 'failed', reason: 'missing' })
  })

  it('schreibt über einen Verweis innerhalb ins Ziel', async ({ skip }) => {
    await file('ziel.canvas', 'alt')
    if (!(await tryFileSymlink(join(environment, 'ziel.canvas'), join(environment, 'verweis.canvas')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    const result = await saveCanvas(
      environmentFiles,
      environment,
      entryPath('verweis.canvas'),
      sha256OfText('alt'),
      'neu',
      false
    )
    expect(result).toEqual({ kind: 'saved', hash: sha256OfText('neu') })
    expect((await lstat(join(environment, 'verweis.canvas'))).isSymbolicLink()).toBe(true)
    expect(await readFile(join(environment, 'ziel.canvas'), 'utf8')).toBe('neu')
  })
})

describe('vaultRootOf', () => {
  it('findet den Ordner mit .obsidian', async () => {
    await mkdir(join(environment, 'vault', '.obsidian'), { recursive: true })
    await mkdir(join(environment, 'vault', 'tief', 'er'), { recursive: true })
    expect(await vaultRootOf(environmentFiles, environment, entryPath('vault/tief/er/a.canvas'))).toBe('vault')
    expect(await vaultRootOf(environmentFiles, environment, entryPath('vault/a.canvas'))).toBe('vault')
  })

  it('nimmt den nächsten Vault und sonst die Umgebung', async () => {
    await mkdir(join(environment, 'vault', 'innen', '.obsidian'), { recursive: true })
    expect(await vaultRootOf(environmentFiles, environment, entryPath('vault/innen/a.canvas'))).toBe('vault/innen')
    expect(await vaultRootOf(environmentFiles, environment, entryPath('ohne/a.canvas'))).toBe('')
    await mkdir(join(environment, '.obsidian'))
    expect(await vaultRootOf(environmentFiles, environment, entryPath('ohne/a.canvas'))).toBe('')
    expect(await vaultRootOf(environmentFiles, environment, entryPath('a.canvas'))).toBe('')
  })
})
