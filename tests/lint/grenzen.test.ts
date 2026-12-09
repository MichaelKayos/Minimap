// Die Grenzen aus docs/review/spec.md, Abschnitt 2.1. ESLint prüft den Text so, als stünde er in
// einer ausgedachten Datei (`probe` aus ./proben, geteilt mit luecken-der-regeln): Ein Umzug unter
// src/ bricht keinen Fall. Die Suchen über den Quelltext vergleichen Muster, keine Dateinamen.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, matchesGlob, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'
import { appShellAdapter } from '../../eslint.config.js'
import { findings, importPath, probe } from './proben'

/** `electron` im Hauptprozess außerhalb von app/ und adapters/electron/ (technik/65). */
const electronImport = expect.stringMatching(
  /^no-restricted-imports: .*electron steht im Hauptprozess nur in src\/main\/app/
)

// Der erste Aufruf lädt Konfiguration und Plugins; unter Last dauert das länger
// als die üblichen 5 Sekunden.
describe('Grenzen zwischen den Schichten', { timeout: 30_000 }, () => {
  it('lässt node-pty nur im PTY-Adapter zu, Tests ausgenommen (technik/69)', async () => {
    const code = "import { spawn } from 'node-pty'\nexport const x = spawn\n"
    const type = "import type { IPty } from 'node-pty'\nexport type X = IPty\n"

    for (const file of [probe.main, probe.app, probe.platformAdapter]) {
      for (const text of [code, type]) {
        expect(await findings(file, text)).toEqual([
          expect.stringMatching(/^boundaries\/dependencies: node-pty steht nur in src\/main\/adapters\/node-pty/)
        ])
      }
    }
    for (const file of [probe.ptyAdapter, 'src/main/adapters/node-pty/win32/probe.ts', probe.unitTest]) {
      expect(await findings(file, code)).toEqual([])
    }
  })

  it('lässt chokidar nur im Adapter des Ports FileWatcher zu (technik/80)', async () => {
    const code = "import { watch } from 'chokidar'\nexport const x = watch\n"

    for (const file of [
      probe.explorer,
      probe.workflow,
      probe.claudeDataAdapter,
      'tests/unit/main/workflow/probe.test.ts'
    ]) {
      expect(await findings(file, code)).toEqual([
        expect.stringMatching(/^boundaries\/dependencies: chokidar steht nur in src\/main\/adapters\/chokidar/)
      ])
    }
    expect(await findings(probe.chokidarAdapter, code)).toEqual([])
  })

  it('utilityProcess steht nur im Windows-Adapter für PTYs (technik/69)', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .filter((file) =>
        /\butilityProcess\b[^\n]*from 'electron'|import \{[^}]*\butilityProcess\b/.test(
          readFileSync(join('src', file), 'utf8')
        )
      )

    expect(
      files.map((file) => file.split(sep).join('/')).filter((file) => !matchesGlob(file, 'main/adapters/node-pty/**'))
    ).toEqual([])
  })

  it('app.quit() ruft nur der Ablauf zum Beenden (technik/120); die Hülle der App setzt es um (technik/123)', () => {
    const code = (text: string): string[] => text.split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    const calls = readdirSync('src/main', { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .flatMap((file) =>
        code(readFileSync(join('src/main', file), 'utf8'))
          .filter((line) => /\.quit\(\)/.test(line))
          .map(() => `main/${file.split(sep).join('/')}`)
      )

    expect(calls.filter((file) => !matchesGlob(file, 'main/{app,adapters/electron}/**'))).toEqual([])
  })

  it('WebContents, BrowserWindow, BaseWindow und WindowRef stehen nur in der Fensterhülle und den Menüs (technik/75, technik/118)', () => {
    // Die nativen Menüs bleiben vorerst bei Electron; sie bekommen die Seite, nicht das Fenster.
    const shell = ['main/windows/**', 'main/menu/**', 'main/**/*-menu.ts']
    const code = (text: string): string =>
      text
        .split('\n')
        .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
        .join('\n')
    const files = readdirSync('src/main', { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .map((file) => `main/${file.split(sep).join('/')}`)
      // Der Electron-Adapter (technik/84) sucht das Fenster eines Dialogs selbst.
      .filter(
        (file) =>
          !file.startsWith('main/app/') &&
          !file.startsWith('main/adapters/electron/') &&
          !shell.some((glob) => matchesGlob(file, glob))
      )
      .filter((file) =>
        /\b(WebContents|BrowserWindow|BaseWindow|WindowRef)\b/.test(code(readFileSync(join('src', file), 'utf8')))
      )

    expect(files).toEqual([])
  })

  it('erlaubt electron außerhalb der Funktionen', async () => {
    const found = await findings(probe.electronAdapter, "import { app } from 'electron'\nexport const x = app\n")

    expect(found).toEqual([])
  })

  it('verbietet shared den Import aus main', async () => {
    const found = await findings(
      probe.shared,
      "import { platformFor } from '../main/adapters/platform'\nexport const x = platformFor\n"
    )

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: shared importiert nichts/)])
  })

  it('lässt process.platform nur in der Auswahl der Plattform zu', async () => {
    const code = 'export const x = process.platform\n'

    for (const file of [probe.main, probe.app, probe.platformAdapter]) {
      expect(await findings(file, code)).toEqual([
        expect.stringMatching(/^no-restricted-properties: .*src\/main\/adapters\/platform\/index\.ts/)
      ])
    }
    expect(await findings('src/main/adapters/platform/index.ts', code)).toEqual([])
  })

  it('lässt das Agent SDK und die Leser der Claude-Dateien nur hinter ClaudeData zu', async () => {
    const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
    const reader =
      "import { watchTranscripts } from '../adapters/claude-data/transcripts'\nexport const x = watchTranscripts\n"
    const port = "import type { claudeData } from '../adapters/claude-data'\nexport type X = typeof claudeData\n"

    expect(await findings(probe.main, sdk)).toEqual([expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)])
    expect(await findings(probe.main, reader)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*nur Typen/),
      expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
    ])
    expect(await findings(probe.main, port)).toEqual([])
    expect(await findings(probe.claudeDataAdapter, sdk)).toEqual([])
  })

  it('lässt das fertige Plattform-Objekt nur im Zusammenbau zu', async () => {
    const code = "import { platform } from '../adapters/platform'\nexport const x = platform\n"
    const type = "import type { platform } from '../adapters/platform'\nexport type X = typeof platform\n"

    expect(await findings(probe.main, code)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*nur Typen/),
      expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
    ])
    expect(await findings(probe.main, type)).toEqual([])
    expect(await findings(probe.app, code)).toEqual([])
  })

  it('verbietet Oberfläche und Preload den Import aus src/main', async () => {
    const target = (from: string): string =>
      `import { isInside } from '${importPath(from, 'src/main/environment/*.ts')}'\nexport const x = isInside\n`
    const code = target(probe.renderer)
    const fromPreload = target(probe.preload)
    const shared = "import { models } from '../shared/new-session'\nexport const x = models\n"

    expect(await findings(probe.renderer, code)).toEqual([
      expect.stringMatching(/^boundaries\/dependencies: Oberfläche und Preload importieren nichts aus src\/main/)
    ])
    expect(await findings(probe.preload, fromPreload)).toEqual([
      expect.stringMatching(/^boundaries\/dependencies: Oberfläche und Preload importieren nichts aus src\/main/)
    ])
    expect(await findings(probe.preload, shared)).toEqual([])
  })

  it.each([
    [probe.shared, 'electron'],
    [probe.shared, 'node-pty'],
    [probe.ports, 'electron'],
    [probe.ports, 'node-pty']
  ])('verbietet %s den Import von %s', async (file, module) => {
    const found = await findings(file, `import * as x from '${module}'\nexport const y = x\n`)
    const boundary = expect.stringMatching(
      new RegExp(`^boundaries/dependencies: shared und ports importieren ${module} nicht`)
    )

    expect(found).toEqual(
      file.startsWith('src/main/') && module === 'electron' ? [boundary, electronImport] : [boundary]
    )
  })

  it.each([probe.shared, probe.ports])('verbietet %s die Node-Module', async (file) => {
    for (const module of ['node:fs', 'node:path']) {
      expect(await findings(file, `import * as x from '${module}'\nexport const y = x\n`)).toEqual([
        expect.stringMatching(/^boundaries\/dependencies: shared und ports importieren keine Node-Module/)
      ])
    }
    expect(await findings(probe.filesAdapter, "import * as x from 'node:fs'\nexport const y = x\n")).toEqual([])
  })

  it.each(['node:fs', 'node:fs/promises', 'fs', 'fs/promises'])(
    'verbietet Board und Einrichtung %s ganz (technik/57, technik/71)',
    async (module) => {
      const files = [probe.workflow, probe.workflow, probe.setup]
      for (const name of ['rename', 'writeFile', 'rm', 'readdir', 'mkdir', 'lstat', 'realpath', 'open', 'constants']) {
        const code = `import { ${name} } from '${module}'\nexport const x = ${name}\n`
        for (const file of files) {
          expect(await findings(file, code)).toEqual([
            expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
          ])
        }
        // Tests und andere Ordner dürfen weiter, und die Grenze zu ClaudeData bleibt.
        expect(await findings(probe.workflowTest, code)).toEqual([])
        expect(await findings(probe.filesAdapter, code)).toEqual([])
      }
      const whole = `import * as fs from '${module}'\nexport const x = fs\n`
      expect(await findings(probe.workflow, whole)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
      ])
      const type = `import type { Dirent } from '${module}'\nexport type X = Dirent\n`
      expect(await findings(probe.setup, type)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
      ])
      const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
      expect(await findings(probe.workflow, sdk)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
      ])
    }
  )

  it('verbietet Board und Einrichtung Importe aus dem Explorer (technik/71)', async () => {
    const imports = [
      [probe.workflow, "import { resolveEntry } from '../explorer/entries'\nexport const x = resolveEntry\n"],
      [probe.workflow, "import { readStart } from '../explorer/preview'\nexport const x = readStart\n"],
      [probe.setup, "import type { EntryPaths } from '../explorer/entries'\nexport type X = EntryPaths\n"]
    ] as const
    for (const [file, code] of imports) {
      expect(await findings(file, code)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*src\/main\/explorer/)
      ])
    }
    const port =
      "import type { environmentFiles } from '../adapters/node-files/text-files'\nexport type X = typeof environmentFiles\n"
    expect(await findings(probe.workflow, port)).toEqual([])
    // Andere Ordner und Tests dürfen.
    expect(
      await findings(
        probe.ipcRoute,
        "import { resolveEntry } from '../../explorer/entries'\nexport const x = resolveEntry\n"
      )
    ).toEqual([])
    expect(
      await findings(
        probe.workflowTest,
        "import { resolveEntry } from '../explorer/entries'\nexport const x = resolveEntry\n"
      )
    ).toEqual([])
  })

  it('lässt den Hauptprozess Adapter nur als Typ importieren (codebase-quality/67)', async () => {
    const value =
      "import { environmentFiles } from '../adapters/node-files/text-files'\nexport const x = environmentFiles\n"
    const type =
      "import type { environmentFiles } from '../adapters/node-files/text-files'\nexport type X = typeof environmentFiles\n"
    const adapterMessage = expect.stringMatching(/^no-restricted-imports: .*nur Typen/)
    expect(await findings(probe.workflow, value)).toEqual([adapterMessage])
    expect(await findings(probe.main, value)).toEqual([adapterMessage])
    expect(await findings(probe.mainRoot, value.replace('../', './'))).toEqual([adapterMessage])
    expect(await findings(probe.workflow, type)).toEqual([])
    // Der Zusammenbau und Tests dürfen.
    expect(await findings(probe.app, value)).toEqual([])
    expect(await findings(probe.workflowTest, value)).toEqual([])
  })

  it('lässt node:fs und node:child_process nur in Adaptern und im Zusammenbau zu (codebase-quality/67)', async () => {
    const nodeMessage = expect.stringMatching(
      /^no-restricted-imports: .*node:fs und node:child_process stehen nur in src\/main\/adapters/
    )
    for (const name of ['node:fs', 'node:fs/promises', 'node:child_process']) {
      const code = `import * as system from '${name}'\nexport const x = system\n`
      expect(await findings(probe.main, code)).toEqual([nodeMessage])
      expect(await findings(probe.mainRoot, code)).toEqual([nodeMessage])
      expect(await findings(probe.workflow, code)).toHaveLength(1)
      expect(await findings(probe.page, code)).toEqual([nodeMessage])
      expect(await findings(probe.filesAdapter, code)).toEqual([])
      expect(await findings(probe.app, code)).toEqual([])
      expect(await findings(probe.mainTest, code)).toEqual([])
    }
  })

  it('lässt ipcMain nur im Zusammenbau und in der IPC-Schicht zu', async () => {
    const named = "import { ipcMain } from 'electron'\nexport const x = ipcMain\n"
    const member = "import * as electron from 'electron'\nexport const x = electron.ipcMain\n"

    for (const file of [probe.windows, probe.main, probe.platformAdapter]) {
      expect(await findings(file, named)).toEqual([
        electronImport,
        expect.stringMatching(/^no-restricted-syntax: ipcMain steht nur/)
      ])
      expect(await findings(file, member)).toEqual([
        electronImport,
        expect.stringMatching(/^no-restricted-syntax: ipcMain steht nur/)
      ])
    }
    expect(await findings(probe.app, named)).toEqual([])
    // Die IPC-Schicht darf ipcMain; electron selbst steht dort nur noch als Ausnahme (technik/65).
    expect(await findings(probe.ipc, named)).toEqual([electronImport])
    // Die Hülle der App reicht ipcMain an den Zusammenbau (technik/123); die übrigen Electron-Adapter nicht.
    expect(await findings(appShellAdapter, named)).toEqual([])
    expect(await findings(probe.electronAdapter, named)).toEqual([
      expect.stringMatching(/^no-restricted-syntax: ipcMain steht nur/)
    ])
  })

  it.each(["app.getPath('userData')", 'app.getVersion()', 'app.isPackaged'])(
    'lässt %s nur im Zusammenbau und in der Hülle der App zu',
    async (expression) => {
      const code = `import { app } from 'electron'\nexport const x = ${expression}\n`

      for (const file of [probe.windows, probe.ipc, probe.main]) {
        expect(await findings(file, code)).toEqual([
          electronImport,
          expect.stringMatching(/^no-restricted-syntax: app\.getPath, app\.getAppPath, app\.getVersion/)
        ])
      }
      expect(await findings(probe.app, code)).toEqual([])
      expect(await findings(appShellAdapter, code)).toEqual([])
      expect(await findings(probe.mainTest, code)).toEqual([])
    }
  )

  describe('src/main/ipc nur aus app/ und ipc/ (technik/133)', () => {
    const boundary = expect.stringMatching(
      /^boundaries\/dependencies: Nur src\/main\/app und src\/main\/ipc importieren aus src\/main\/ipc/
    )
    const importFrom = (from: string): string =>
      `import { createRouter } from '${from}'\nexport const x = createRouter\n`

    it('verbietet dem übrigen Hauptprozess und seinen Tests den Import aus ipc/', async () => {
      const files = [probe.main, probe.page, probe.explorer, probe.unitTest]
      for (const file of files) {
        expect(await findings(file, importFrom(importPath(file, 'src/main/ipc/*.ts')))).toEqual([boundary])
      }
    })

    it('lässt app/ und ipc/ importieren', async () => {
      expect(await findings(probe.app, importFrom(importPath(probe.app, 'src/main/ipc/*.ts')))).toEqual([])
      expect(await findings(probe.ipcRoute, importFrom(importPath(probe.ipcRoute, 'src/main/ipc/*.ts')))).toEqual([])
    })
  })

  describe('electron im Hauptprozess nur in app/ und adapters/electron/ (technik/65)', () => {
    const imports = [
      "import { app } from 'electron'\nexport const x = app\n",
      "import type { WebContents } from 'electron'\nexport type X = WebContents\n",
      "import { app } from 'electron/main'\nexport const x = app\n"
    ]

    it.each([probe.environment, probe.page, probe.workflow, probe.platformAdapter, probe.claudeDataAdapter])(
      'verbietet %s den Import, auch als Typ',
      async (file) => {
        for (const code of imports) {
          expect(await findings(file, code)).toEqual([electronImport])
        }
      }
    )

    it('behält daneben die übrigen Einschränkungen der Ordner', async () => {
      const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
      const platform = "import { platform } from '../adapters/platform'\nexport const x = platform\n"
      const write = "import { writeFile } from 'node:fs/promises'\nexport const x = writeFile\n"

      for (const file of [probe.environment, probe.platformAdapter, probe.workflow]) {
        expect(await findings(file, sdk)).toEqual([expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)])
      }
      expect(await findings(probe.environment, platform)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*nur Typen/),
        expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
      ])
      expect(await findings(probe.claudeDataAdapter, platform)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
      ])
      expect(await findings(probe.workflow, write)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
      ])
    })

    it('erlaubt den Import im Zusammenbau, im Electron-Adapter und in Tests', async () => {
      for (const code of imports) {
        expect(await findings(probe.app, code)).toEqual([])
        expect(await findings(probe.electronAdapter, code)).toEqual([])
        expect(await findings(probe.mainTest, code)).toEqual([])
        expect(await findings('src/main/adapters/platform/probe.test.ts', code)).toEqual([])
      }
    })

    it('lässt die Dateien der Ausnahmeliste so, wie sie sind, aber nicht mit einem Import mehr', async () => {
      const ratchet = eslintWithoutTypes({ applySuppressions: true })
      // Eine Datei der Ausnahmeliste, die es gibt: Sie hält ihren heutigen Import, aber keinen mehr.
      const file = Object.keys(JSON.parse(readFileSync('eslint-suppressions.json', 'utf8')) as object).find((key) =>
        existsSync(key)
      )
      if (file === undefined) throw new Error('Die Ausnahmeliste nennt keine Datei, die es gibt.')
      const today = readFileSync(file, 'utf8')

      expect(await findings(file, today, ratchet)).toEqual([])
      const more = `${today}\nimport type { Rectangle } from 'electron/main'\nexport type R = Rectangle\n`
      expect(await findings(file, more, ratchet)).toContainEqual(electronImport)
      expect(await findings(probe.menu, imports[0]!, ratchet)).toEqual([electronImport])
    })
  })

  it('lässt window.minimap nur im API-Zugang der Oberfläche zu', async () => {
    const code = 'export const x = window.minimap\n'

    expect(await findings(probe.renderer, code)).toEqual([
      expect.stringMatching(/^no-restricted-globals: .*API-Zugang/)
    ])
    expect(await findings(probe.rendererApi, code)).toEqual([])
  })

  describe('Oberfläche ohne Host-APIs', () => {
    const file = probe.renderer

    it.each([
      ['window.open', "window.open('https://example.com/')", /^no-restricted-globals: .*api\.app\.openExternal/],
      ['window.confirm', "window.confirm('Sicher?')", /^no-restricted-globals: .*window\.confirm/],
      ['navigator.clipboard', "navigator.clipboard.writeText('x')", /^no-restricted-properties: .*api\.clipboard/],
      ['process.platform', 'process.platform', /^no-restricted-properties: .*process\.platform steht nur/],
      ['open()', "open('https://example.com/')", /^no-restricted-globals: .*open\(\) ist window\.open/],
      ['confirm()', "confirm('Sicher?')", /^no-restricted-globals: .*confirm\(\) ist window\.confirm/]
    ])('verbietet %s', async (_name, expression, expected) => {
      const found = await findings(file, `export const x = ${expression}\n`)

      expect(found).toContainEqual(expect.stringMatching(expected))
    })

    it('verbietet process.platform auch in einer Datei der Oberfläche, die window.minimap darf', async () => {
      const found = await findings(probe.rendererApi, 'export const x = process.platform\n')

      expect(found).toContainEqual(expect.stringMatching(/^no-restricted-properties: .*process\.platform steht nur/))
      expect(await findings(probe.rendererApi, 'export const x = window.minimap\n')).toEqual([])
    })

    it('verbietet weiter window.minimap außerhalb des API-Zugangs', async () => {
      expect(await findings(file, 'export const x = window.minimap\n')).toEqual([
        expect.stringMatching(/^no-restricted-globals: .*API-Zugang/)
      ])
    })

    it.each(['electron', 'electron/main', 'node:fs', 'node:path'])('verbietet den Import von %s', async (module) => {
      const found = await findings(file, `import * as x from '${module}'\nexport const y = x\n`)

      expect(found).toContainEqual(expect.stringMatching(/^no-restricted-imports: .*Die Oberfläche importiert/))
    })

    it('behält in der Oberfläche die Grenzen zu ClaudeData und Plattform-Objekt', async () => {
      const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
      const platform = "import { platform } from '../../main/adapters/platform'\nexport const x = platform\n"

      expect(await findings(file, sdk)).toContainEqual(expect.stringMatching(/^no-restricted-imports: .*ClaudeData/))
      expect(await findings(file, platform)).toContainEqual(
        expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
      )
    })

    it.each(['process', 'Buffer', 'require', '__dirname', 'global', 'setImmediate'])(
      'kennt das Node-Global %s nicht',
      async (name) => {
        const found = await findings(file, `export const x = typeof ${name}\n`)

        expect(found).toContainEqual(
          expect.stringMatching(new RegExp(`^no-restricted-globals: .*${name} ist ein Node-Global`))
        )
      }
    )

    it('gilt nur für die Oberfläche und nicht für ihre Tests', async () => {
      const code =
        "import { readFileSync } from 'node:fs'\nexport const x = readFileSync\nexport const y = Buffer.from('')\n"

      expect(await findings(probe.rendererTest, code)).toEqual([])
      expect(await findings(probe.filesAdapter, code)).toEqual([])
    })
  })
})
