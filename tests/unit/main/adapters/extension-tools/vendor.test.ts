/**
 * Das Typenpaket im Gerüst (erweiterungen/13): `@minimap/extension-api` ist nicht auf npm. `scaffold_extension` legt
 * es darum als Kopie unter `vendor/extension-api/` in den Ordner der Erweiterung, und die `package.json` der Vorlage
 * nennt es mit `file:`; so installiert `npm install` ohne Registry. Die Typen darin brauchen kein Repository: Das
 * Gerüst besteht die Typprüfung nur mit dem Kopierten und den Paketen aus npm (hier verlinkt aus Minimap).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { scaffold } from '@src/main/adapters/extension-tools/offline'

const template = resolve('packages/extension-api/template')
let root: string
let folder: string

beforeEach(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-vendor-')))
  folder = join(root, 'projekt', '.minimap', 'extensions', 'kosten')
  mkdirSync(folder, { recursive: true })
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Ein Pfad mit `/` wie in den Dateinamen von TypeScript. */
const slashed = (path: string) => path.replaceAll('\\', '/')

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>

/** `node_modules` wie nach `npm install`: das Paket aus `vendor/`, der Rest aus Minimap. */
function installed(): void {
  const modules = join(folder, 'node_modules')
  mkdirSync(join(modules, '@minimap'), { recursive: true })
  symlinkSync(join(folder, 'vendor', 'extension-api'), join(modules, '@minimap', 'extension-api'), 'junction')
  for (const name of ['valibot', 'vue', '@vue'])
    symlinkSync(resolve('node_modules', name), join(modules, name), 'junction')
}

describe('Typenpaket im Gerüst (erweiterungen/13)', () => {
  it('liegt unter vendor/extension-api/ und wird mit file: installiert', async () => {
    const answer = await scaffold(folder, template, 'Kosten')
    expect(answer).toMatchObject({ ok: true })
    const own = json(join(folder, 'package.json')) as { devDependencies: Record<string, string> }
    expect(own.devDependencies['@minimap/extension-api']).toBe('file:./vendor/extension-api')
    const vendored = json(join(folder, 'vendor', 'extension-api', 'package.json'))
    expect(vendored).toMatchObject({
      name: '@minimap/extension-api',
      peerDependencies: { valibot: expect.any(String) }
    })
    expect(vendored).not.toHaveProperty('files')
    const runtime = (await import(pathToFileURL(join(folder, 'vendor', 'extension-api', 'index.js')).href)) as {
      defineExtension: <T>(extension: T) => T
    }
    expect(runtime.defineExtension({ a: 1 })).toEqual({ a: 1 })
    const index = readFileSync(join(folder, 'vendor', 'extension-api', 'index.d.ts'), 'utf8')
    expect(index).not.toMatch(/from '[^']*src\/shared/)
    for (const [, target] of index.matchAll(/from '(\.\/types\/[^']+)'/g)) {
      const base = join(folder, 'vendor', 'extension-api', target ?? '')
      expect(existsSync(`${base}.d.ts`) || existsSync(join(base, 'index.d.ts')), target).toBe(true)
    }
  })

  it('das Gerüst besteht die Typprüfung nur mit dem Kopierten', async () => {
    await scaffold(folder, template)
    installed()
    const config = ts.getParsedCommandLineOfConfigFile(
      join(folder, 'tsconfig.json'),
      {},
      {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: () => {}
      }
    )
    if (!config) throw new Error('tsconfig.json des Gerüsts nicht lesbar')
    const program = ts.createProgram(
      config.fileNames.filter((file) => !file.endsWith('vite.config.ts')),
      config.options
    )
    const errors = ts
      .getPreEmitDiagnostics(program)
      .map(
        (one) =>
          `${one.file ? dirname(one.file.fileName) : ''}: ${ts.flattenDiagnosticMessageText(one.messageText, '\n')}`
      )
    expect(errors).toEqual([])
    // Die Typen kommen aus der Kopie, nicht aus dem Repository. TypeScript nennt Dateien auch unter Windows mit `/`.
    const read = program.getSourceFiles().map(({ fileName }) => fileName)
    expect(read.some((file) => file.includes('/vendor/extension-api/types/'))).toBe(true)
    expect(read.some((file) => file.startsWith(`${slashed(resolve('src'))}/`))).toBe(false)
  }, 60_000)
})
