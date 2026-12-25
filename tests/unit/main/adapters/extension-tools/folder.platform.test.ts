/**
 * Die Grenze der Werkzeuge „extensions“ (erweiterungen/17, Q36, Q6): geschrieben wird nur im Ordner der einen
 * Erweiterung, geprüft nach dem Auflösen von Links; `..`, Links nach draußen, `.claude/`, `.mcp.json` und
 * `CLAUDE.md` sind verweigert. Mit echten Ordnern und Links unter dem Temp-Ordner.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { extensionFolder, writeTarget } from '@src/main/adapters/extension-tools/folder'

let root: string
let folder: string

beforeEach(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-ext-tools-')))
  folder = join(root, 'projekt', '.minimap', 'extensions', 'zaehler')
  mkdirSync(join(folder, 'src'), { recursive: true })
  mkdirSync(join(root, 'draussen'))
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('Ordner der Erweiterung (erweiterungen/17)', () => {
  it('nimmt einen absoluten Ordner mit einer Kennung als Namen, auch wenn es ihn noch nicht gibt', async () => {
    expect(await extensionFolder(folder)).toEqual({ folder })
    expect(await extensionFolder(join(root, 'neu', 'zaehler'))).toEqual({ folder: join(root, 'neu', 'zaehler') })
  })

  it('verweigert keinen, einen relativen, einen ohne Kennung und einen unter .claude/', async () => {
    expect(await extensionFolder(undefined)).toEqual({ reason: 'no-folder' })
    expect(await extensionFolder('projekt/zaehler')).toEqual({ reason: 'no-folder' })
    expect(await extensionFolder(join(root, 'Grosser Name'))).toEqual({ reason: 'no-folder' })
    expect(await extensionFolder(join(root, '.claude', 'zaehler'))).toEqual({ reason: 'blocked' })
  })

  it('löst einen Link auf den Ordner auf: Gesperrt bleibt gesperrt', async () => {
    mkdirSync(join(root, '.claude', 'skills'), { recursive: true })
    symlinkSync(join(root, '.claude', 'skills'), join(root, 'versteckt'), 'junction')
    expect(await extensionFolder(join(root, 'versteckt', 'zaehler'))).toEqual({ reason: 'blocked' })
  })
})

describe('Schreibziel im Ordner (erweiterungen/17, Q36)', () => {
  it('erlaubt Dateien im Ordner, auch in Unterordnern, die es noch nicht gibt', async () => {
    expect(await writeTarget(folder, 'src/main.ts')).toEqual({ path: join(folder, 'src', 'main.ts') })
    expect(await writeTarget(folder, 'dist/neu/renderer.js')).toEqual({
      path: join(folder, 'dist', 'neu', 'renderer.js')
    })
  })

  it('verweigert .. hinaus, absolute Pfade und den Ordner selbst', async () => {
    expect(await writeTarget(folder, '../anderer/extension.json')).toEqual({ reason: 'outside' })
    expect(await writeTarget(folder, 'src/../../x.json')).toEqual({ reason: 'outside' })
    expect(await writeTarget(folder, join(root, 'draussen', 'x.js'))).toEqual({ reason: 'outside' })
    expect(await writeTarget(folder, '.')).toEqual({ reason: 'outside' })
  })

  it('verweigert .claude/, .mcp.json und CLAUDE.md in jeder Tiefe und Schreibweise', async () => {
    expect(await writeTarget(folder, '.claude/settings.json')).toEqual({ reason: 'blocked' })
    expect(await writeTarget(folder, 'src/.mcp.json')).toEqual({ reason: 'blocked' })
    expect(await writeTarget(folder, 'CLAUDE.md')).toEqual({ reason: 'blocked' })
    expect(await writeTarget(folder, 'docs/claude.md')).toEqual({ reason: 'blocked' })
  })

  it('verweigert einen Ordner, der als Link nach draußen zeigt', async () => {
    symlinkSync(join(root, 'draussen'), join(folder, 'dist'), 'junction')
    expect(await writeTarget(folder, 'dist/main.js')).toEqual({ reason: 'outside' })
    expect(await writeTarget(folder, 'dist/tief/main.js')).toEqual({ reason: 'outside' })
  })

  // Links auf Dateien braucht unter Windows besondere Rechte; Ordner gehen dort als Junction.
  it.skipIf(process.platform === 'win32')(
    'verweigert eine Datei, die als Link nach draußen zeigt, auch wenn ihr Ziel fehlt',
    async () => {
      writeFileSync(join(root, 'draussen', 'ziel.js'), '')
      symlinkSync(join(root, 'draussen', 'ziel.js'), join(folder, 'src', 'main.ts'))
      symlinkSync(join(root, 'draussen', 'fehlt.js'), join(folder, 'src', 'weg.ts'))
      expect(await writeTarget(folder, 'src/main.ts')).toEqual({ reason: 'outside' })
      expect(await writeTarget(folder, 'src/weg.ts')).toEqual({ reason: 'outside' })
    }
  )

  it.skipIf(process.platform === 'win32')(
    'verweigert einen Link im Ordner, der auf eine gesperrte Datei darin zeigt',
    async () => {
      symlinkSync(join(folder, 'CLAUDE.md'), join(folder, 'notiz.md'))
      writeFileSync(join(folder, 'CLAUDE.md'), '')
      expect(await writeTarget(folder, 'notiz.md')).toEqual({ reason: 'blocked' })
    }
  )
})
