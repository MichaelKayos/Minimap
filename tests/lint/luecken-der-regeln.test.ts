// Schreibweisen, die `no-restricted-imports` und `no-restricted-properties` früher
// durchließen (codebase-quality/66): `import('…')`, Typimporte, das globale Objekt
// (`globalThis.open`, `window.navigator.clipboard`), bloße Modulnamen, Node-Globals
// in shared und ein Alias für `app`. Jeder Fall prüft den Text, als stünde er in
// der genannten echten Datei, auch in einer .vue-Datei.
import { describe, expect, it } from 'vitest'
import { nodeGlobalNames, rendererImports } from '../../eslint.config.js'
import { findings, probe, source } from './proben'

const main = probe.environment
const renderer = probe.renderer
const vue = probe.vue
const shared = probe.shared

const syntax = (re: RegExp): RegExp => new RegExp(`^no-restricted-syntax: .*${re.source}`)
const globalRule = (re: RegExp): RegExp => new RegExp(`^no-restricted-globals: .*${re.source}`)

// Die bloßen Node-Module, die die Oberfläche nicht importiert (rendererImports in eslint.config.js).
const nodeModules = rendererImports.paths
  .map(({ name }) => name)
  .filter((name) => /^(fs|path|child_process)(\/promises)?$/.test(name))

describe('Lücken der Import- und Globals-Regeln (codebase-quality/66)', { timeout: 30_000 }, () => {
  describe('import() und Typimporte', () => {
    it.each([
      ['electron', "export const x = import('electron')", /electron steht im Hauptprozess/],
      ['electron als Typ', "export type X = import('electron').WebContents", /electron steht im Hauptprozess/],
      ['electron/main', "export const x = import('electron/main')", /electron steht im Hauptprozess/],
      ['node-pty', "export const x = import('node-pty')", /node-pty steht nur/],
      ['chokidar als Typ', "export type X = import('chokidar').FSWatcher", /chokidar steht nur/],
      ['Agent SDK', "export const x = import('@anthropic-ai/claude-agent-sdk')", /ClaudeData/]
    ])('meldet %s im Hauptprozess', async (_name, line, message) => {
      expect(await findings(main, source(main, line))).toContainEqual(expect.stringMatching(syntax(message)))
    })

    it.each([
      ['electron', "import('electron')"],
      ['node:fs', "import('node:fs')"],
      ['node:fs/promises als Typ', "type X = typeof import('node:fs/promises')"],
      ['fs', "import('fs')"],
      ['path', "import('path')"],
      ['child_process', "import('child_process')"],
      ['node-pty', "import('node-pty')"],
      ['chokidar', "import('chokidar')"],
      ['Agent SDK', "import('@anthropic-ai/claude-agent-sdk')"]
    ])('meldet %s in der Oberfläche, auch in einer .vue-Datei', async (_name, expression) => {
      for (const file of [renderer, vue]) {
        const line = expression.startsWith('type ') ? `export ${expression}` : `export const x = ${expression}`
        expect(await findings(file, source(file, line))).toContainEqual(
          expect.stringMatching(/^no-restricted-syntax: /)
        )
      }
    })

    it('meldet import() in shared und in ports', async () => {
      for (const file of [shared, probe.ports]) {
        expect(await findings(file, "export const x = import('node:fs')\n")).toContainEqual(
          expect.stringMatching(syntax(/Node-Module/))
        )
      }
    })

    it('lässt import() dort zu, wo der statische Import erlaubt ist, und für andere Pakete', async () => {
      expect(await findings(probe.app, "export const x = import('electron')\n")).toEqual([])
      expect(await findings(probe.electronAdapter, "export const x = import('electron')\n")).toEqual([])
      expect(await findings(probe.ptyAdapter, "export const x = import('node-pty')\n")).toEqual([])
      expect(await findings(probe.preload, "export const x = import('electron')\n")).toEqual([])
      expect(await findings(renderer, "export const x = import('shiki/themes/dark-plus.mjs')\n")).toEqual([])
      expect(await findings(renderer, "export const x = import('electron-builder')\n")).toEqual([])
      expect(await findings(renderer, "export const x = import('./path-utils')\n")).toEqual([])
    })
  })

  describe('bloße Modulnamen in der Oberfläche', () => {
    it.each(nodeModules)('verbietet den Import von %s', async (module) => {
      for (const file of [renderer, vue]) {
        const found = await findings(file, source(file, `import * as x from '${module}'\nexport const y = x`))

        expect(found).toContainEqual(
          expect.stringMatching(/^no-restricted-imports: .*Die Oberfläche importiert keine Node-Module/)
        )
      }
    })
  })

  describe('globales Objekt in der Oberfläche', () => {
    it.each([
      ['window.open', "window.open('https://example.com/')", /open\(\) ist window\.open/],
      ['globalThis.open', "globalThis.open('https://example.com/')", /open\(\) ist window\.open/],
      ['self.confirm', "self.confirm('Sicher?')", /confirm\(\) ist window\.confirm/],
      ['window.window.confirm', "window.window.confirm('Sicher?')", /confirm\(\) ist window\.confirm/],
      ['alert', "alert('Hallo')", /alert\(\) ist window\.alert/],
      ['globalThis.alert', "globalThis.alert('Hallo')", /alert\(\) ist window\.alert/],
      ['prompt', "prompt('Name?')", /prompt\(\) ist window\.prompt/],
      ['print', 'print()', /print\(\) ist window\.print/],
      ['window.print', 'window.print()', /print\(\) ist window\.print/],
      ['window.close', 'window.close()', /close\(\) ist window\.close/],
      ['globalThis.minimap', 'globalThis.minimap', /Nur der API-Zugang/],
      ['self.minimap', 'self.minimap', /Nur der API-Zugang/],
      ['globalThis.process', 'globalThis.process', /process ist ein Node-Global/]
    ])('verbietet %s, auch in einer .vue-Datei', async (_name, expression, message) => {
      for (const file of [renderer, vue]) {
        const found = await findings(file, source(file, `export const x = ${expression}`))

        expect(found).toContainEqual(expect.stringMatching(globalRule(message)))
      }
    })

    it.each([
      ['window.navigator.clipboard', "window.navigator.clipboard.writeText('x')"],
      ['globalThis.navigator.clipboard', 'globalThis.navigator.clipboard.readText()']
    ])('verbietet %s', async (_name, expression) => {
      for (const file of [renderer, vue]) {
        const found = await findings(file, source(file, `export const x = ${expression}`))

        expect(found).toContainEqual(expect.stringMatching(syntax(/api\.clipboard/)))
      }
    })

    it('lässt window.minimap im API-Zugang zu, die übrigen Globals aber nicht', async () => {
      const file = probe.rendererApi

      expect(await findings(file, 'export const x = globalThis.minimap\n')).toEqual([])
      expect(await findings(file, 'export const x = globalThis.open\n')).toContainEqual(
        expect.stringMatching(globalRule(/open\(\)/))
      )
    })

    it('lässt eigene Namen und andere Eigenschaften zu', async () => {
      const code =
        "const print = (text: string): string => text\nexport const x = print('a') + window.innerWidth + globalThis.devicePixelRatio\nexport const y = { open: true }.open\n"

      expect(await findings(renderer, code)).toEqual([])
    })
  })

  describe('Node-Globals in shared', () => {
    it.each(nodeGlobalNames)('verbietet %s', async (name) => {
      const found = await findings(shared, `export const x = typeof ${name}\n`)

      expect(found).toContainEqual(expect.stringMatching(globalRule(new RegExp(`${name} ist ein Node-Global`))))
    })

    it('verbietet process auch über das globale Objekt', async () => {
      const found = await findings(shared, 'export const x = globalThis.process\n')

      expect(found).toContainEqual(expect.stringMatching(globalRule(/process ist ein Node-Global/)))
    })

    it('gilt nicht für den Hauptprozess', async () => {
      expect(await findings(main, 'export const x = process.cwd()\nexport const y = Buffer.from(String(x))\n')).toEqual(
        []
      )
    })
  })

  describe('app.getPath und seine Verwandten', () => {
    const found = /^no-restricted-syntax: .*stehen nur in src\/main\/app/

    it.each([
      ['getAppPath', "import { app } from 'electron'\nexport const x = app.getAppPath()"],
      ['ein Alias', "import { app } from 'electron'\nconst a = app\nexport const x = a.getPath('userData')"],
      ['electron.app', "import * as electron from 'electron'\nexport const x = electron.app.getVersion()"],
      ['Klammern', "import { app } from 'electron'\nexport const x = app['isPackaged']"],
      ['Destrukturieren', "import { app } from 'electron'\nconst { getPath } = app\nexport const x = getPath('logs')"]
    ])('meldet %s außerhalb des Zusammenbaus', async (_name, code) => {
      expect(await findings(probe.page, `${code}\n`)).toContainEqual(expect.stringMatching(found))
      expect(await findings(main, `${code}\n`)).toContainEqual(expect.stringMatching(found))
    })

    it('lässt sie im Zusammenbau zu', async () => {
      const code = "import { app } from 'electron'\nexport const x = app.getAppPath()\n"

      expect(await findings(probe.app, code)).toEqual([])
    })
  })
})
