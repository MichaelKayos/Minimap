// Die Grenzen aus docs/review/spec.md, Abschnitt 2.1. ESLint prüft den Text
// so, als stünde er in der genannten Datei. Die Regeln für Ordner, die es heute
// gibt, prüfen echte Dateien (`real`). Die für src/main/features/* gelten ab
// Phase 3; dort sind die Dateinamen ausgedacht.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { eslintWithoutTypes } from './ohne-typen'

const eslint = eslintWithoutTypes()

/** Die Befunde, nach Regel sortiert: So bleibt die Reihenfolge fest, wenn eine Zeile zwei Regeln trifft. */
async function findings(filePath: string, code: string, linter = eslint): Promise<string[]> {
  const [result] = await linter.lintText(code, { filePath })
  return (result?.messages ?? []).map((message) => `${message.ruleId}: ${message.message}`).sort()
}

/** `electron` im Hauptprozess außerhalb von app/ und adapters/electron/ (technik/65). */
const electronImport = expect.stringMatching(
  /^no-restricted-imports: .*electron steht im Hauptprozess nur in src\/main\/app/
)

/** Eine Datei, die es gibt: Die Prüfung ginge sonst an einem ausgedachten Pfad vorbei. */
function real(path: string): string {
  if (!existsSync(path)) throw new Error(`${path} gibt es nicht mehr. Der Test braucht eine echte Datei.`)
  return path
}

// Der erste Aufruf lädt Konfiguration und Plugins; unter Last dauert das länger
// als die üblichen 5 Sekunden.
describe('Grenzen zwischen den Schichten', { timeout: 30_000 }, () => {
  it('verbietet electron in einer Funktion', async () => {
    const found = await findings(
      'src/main/features/sessions/probe.ts',
      "import { app } from 'electron'\nexport const x = app\n"
    )

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: .*electron/), electronImport])
  })

  it('verbietet node-pty in einer Funktion', async () => {
    const found = await findings(
      'src/main/features/terminals/probe.ts',
      "import { spawn } from 'node-pty'\nexport const x = spawn\n"
    )

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: .*node-pty/)])
  })

  it('lässt node-pty nur im PTY-Adapter zu, Tests ausgenommen (technik/69)', async () => {
    const code = "import { spawn } from 'node-pty'\nexport const x = spawn\n"
    const type = "import type { IPty } from 'node-pty'\nexport type X = IPty\n"

    for (const file of [
      'src/main/terminal/terminals.ts',
      'src/main/app/compose.ts',
      'src/main/adapters/platform/win32.ts'
    ]) {
      for (const text of [code, type]) {
        expect(await findings(real(file), text)).toEqual([
          expect.stringMatching(/^boundaries\/dependencies: node-pty steht nur in src\/main\/adapters\/node-pty/)
        ])
      }
    }
    for (const file of [
      'src/main/adapters/node-pty/unix.ts',
      'src/main/adapters/node-pty/win32/process.ts',
      'tests/unit/main/adapters/platform/win32.test.ts'
    ]) {
      expect(await findings(real(file), code)).toEqual([])
    }
  })

  it('lässt chokidar nur im Adapter des Ports FileWatcher zu (technik/80)', async () => {
    const code = "import { watch } from 'chokidar'\nexport const x = watch\n"

    for (const file of [
      'src/main/explorer/watch.ts',
      'src/main/workflow/templates.ts',
      'src/main/adapters/claude-data/watch-folder.ts',
      'tests/unit/main/workflow/watch.test.ts'
    ]) {
      expect(await findings(real(file), code)).toEqual([
        expect.stringMatching(/^boundaries\/dependencies: chokidar steht nur in src\/main\/adapters\/chokidar/)
      ])
    }
    expect(await findings(real('src/main/adapters/chokidar/file-watcher.ts'), code)).toEqual([])
  })

  it('utilityProcess steht nur im Windows-Adapter für PTYs (technik/69)', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .filter((file) =>
        /\butilityProcess\b[^\n]*from 'electron'|import \{[^}]*\butilityProcess\b/.test(
          readFileSync(join('src', file), 'utf8')
        )
      )

    expect(files.map((file) => file.split(sep).join('/'))).toEqual(['main/adapters/node-pty/win32/pty.ts'])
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

    expect(calls.sort()).toEqual(['main/adapters/electron/app-shell.ts', 'main/app/quit-flow.ts'])
  })

  it('WebContents, BrowserWindow, BaseWindow und WindowRef stehen nur in der Fensterhülle und den Menüs (technik/75, technik/118)', () => {
    // Die nativen Menüs bleiben vorerst bei Electron; sie bekommen die Seite, nicht das Fenster.
    const shell = [
      'main/windows/windows.ts',
      'main/menu/menu.ts',
      'main/menu/menu-template.ts',
      'main/menu/session-menu.ts',
      'main/explorer/context-menu.ts'
    ]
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
        (file) => !file.startsWith('main/app/') && !file.startsWith('main/adapters/electron/') && !shell.includes(file)
      )
      .filter((file) =>
        /\b(WebContents|BrowserWindow|BaseWindow|WindowRef)\b/.test(code(readFileSync(join('src', file), 'utf8')))
      )

    expect(files).toEqual([])
  })

  it('erlaubt electron außerhalb der Funktionen', async () => {
    const found = await findings(
      'src/main/adapters/electron/probe.ts',
      "import { app } from 'electron'\nexport const x = app\n"
    )

    expect(found).toEqual([])
  })

  it('verbietet shared den Import aus main', async () => {
    const found = await findings(
      'src/shared/probe.ts',
      "import { platformFor } from '../main/adapters/platform'\nexport const x = platformFor\n"
    )

    expect(found).toEqual([expect.stringMatching(/^boundaries\/dependencies: shared importiert nichts/)])
  })

  it('lässt process.platform nur in der Auswahl der Plattform zu', async () => {
    const code = 'export const x = process.platform\n'

    for (const file of [
      'src/main/features/sessions/probe.ts',
      'src/main/app/probe.ts',
      'src/main/adapters/platform/win32.ts'
    ]) {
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

    expect(await findings('src/main/sessions/probe.ts', sdk)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
    ])
    expect(await findings('src/main/sessions/probe.ts', reader)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*nur Typen/),
      expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
    ])
    expect(await findings('src/main/sessions/probe.ts', port)).toEqual([])
    expect(await findings('src/main/adapters/claude-data/probe.ts', sdk)).toEqual([])
  })

  it('lässt das fertige Plattform-Objekt nur im Zusammenbau zu', async () => {
    const code = "import { platform } from '../adapters/platform'\nexport const x = platform\n"
    const type = "import type { platform } from '../adapters/platform'\nexport type X = typeof platform\n"

    expect(await findings('src/main/sessions/probe.ts', code)).toEqual([
      expect.stringMatching(/^no-restricted-imports: .*nur Typen/),
      expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
    ])
    expect(await findings('src/main/sessions/probe.ts', type)).toEqual([])
    expect(await findings('src/main/app/probe.ts', code)).toEqual([])
  })

  it('verbietet Oberfläche und Preload den Import aus src/main', async () => {
    const code = "import { isInside } from '../../../main/environment/folders'\nexport const x = isInside\n"
    const fromPreload = "import { isInside } from '../main/environment/folders'\nexport const x = isInside\n"
    const shared = "import { models } from '../shared/new-session'\nexport const x = models\n"

    expect(await findings(real('src/renderer/src/shell/format.ts'), code)).toEqual([
      expect.stringMatching(/^boundaries\/dependencies: Oberfläche und Preload importieren nichts aus src\/main/)
    ])
    expect(await findings(real('src/preload/index.ts'), fromPreload)).toEqual([
      expect.stringMatching(/^boundaries\/dependencies: Oberfläche und Preload importieren nichts aus src\/main/)
    ])
    expect(await findings(real('src/preload/index.ts'), shared)).toEqual([])
  })

  it.each([
    ['src/shared/session.ts', 'electron'],
    ['src/shared/session.ts', 'node-pty'],
    ['src/main/ports/claude-cli.ts', 'electron'],
    ['src/main/ports/claude-cli.ts', 'node-pty']
  ])('verbietet %s den Import von %s', async (file, module) => {
    const found = await findings(real(file), `import * as x from '${module}'\nexport const y = x\n`)
    const boundary = expect.stringMatching(
      new RegExp(`^boundaries/dependencies: shared und ports importieren ${module} nicht`)
    )

    expect(found).toEqual(
      file.startsWith('src/main/') && module === 'electron' ? [boundary, electronImport] : [boundary]
    )
  })

  it.each(['src/shared/session.ts', 'src/main/ports/host-platform.ts'])(
    'verbietet %s die Node-Module',
    async (file) => {
      for (const module of ['node:fs', 'node:path']) {
        expect(await findings(real(file), `import * as x from '${module}'\nexport const y = x\n`)).toEqual([
          expect.stringMatching(/^boundaries\/dependencies: shared und ports importieren keine Node-Module/)
        ])
      }
      expect(
        await findings(
          real('src/main/adapters/node-files/read.ts'),
          "import * as x from 'node:fs'\nexport const y = x\n"
        )
      ).toEqual([])
    }
  )

  it.each(['node:fs', 'node:fs/promises', 'fs', 'fs/promises'])(
    'verbietet Board und Einrichtung %s ganz (technik/57, technik/71)',
    async (module) => {
      const files = ['src/main/workflow/write-ticket.ts', 'src/main/workflow/read.ts', 'src/main/setup/setup.ts']
      for (const name of ['rename', 'writeFile', 'rm', 'readdir', 'mkdir', 'lstat', 'realpath', 'open', 'constants']) {
        const code = `import { ${name} } from '${module}'\nexport const x = ${name}\n`
        for (const file of files) {
          expect(await findings(real(file), code)).toEqual([
            expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
          ])
        }
        // Tests und andere Ordner dürfen weiter, und die Grenze zu ClaudeData bleibt.
        expect(await findings('src/main/workflow/probe.test.ts', code)).toEqual([])
        expect(await findings(real('src/main/adapters/node-files/read.ts'), code)).toEqual([])
      }
      const whole = `import * as fs from '${module}'\nexport const x = fs\n`
      expect(await findings(real('src/main/workflow/templates.ts'), whole)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
      ])
      const type = `import type { Dirent } from '${module}'\nexport type X = Dirent\n`
      expect(await findings(real('src/main/setup/setup.ts'), type)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
      ])
      const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
      expect(await findings(real('src/main/workflow/write-ticket.ts'), sdk)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)
      ])
    }
  )

  it('verbietet Board und Einrichtung Importe aus dem Explorer (technik/71)', async () => {
    const imports = [
      [
        'src/main/workflow/read.ts',
        "import { resolveEntry } from '../explorer/entries'\nexport const x = resolveEntry\n"
      ],
      ['src/main/workflow/images.ts', "import { readStart } from '../explorer/preview'\nexport const x = readStart\n"],
      ['src/main/setup/setup.ts', "import type { EntryPaths } from '../explorer/entries'\nexport type X = EntryPaths\n"]
    ] as const
    for (const [file, code] of imports) {
      expect(await findings(real(file), code)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*src\/main\/explorer/)
      ])
    }
    const port =
      "import type { environmentFiles } from '../adapters/node-files/text-files'\nexport type X = typeof environmentFiles\n"
    expect(await findings(real('src/main/workflow/read.ts'), port)).toEqual([])
    // Andere Ordner und Tests dürfen.
    expect(
      await findings(
        real('src/main/ipc/routes/workflow.ts'),
        "import { resolveEntry } from '../../explorer/entries'\nexport const x = resolveEntry\n"
      )
    ).toEqual([])
    expect(
      await findings(
        'src/main/workflow/probe.test.ts',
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
    expect(await findings('src/main/workflow/probe.ts', value)).toEqual([adapterMessage])
    expect(await findings('src/main/sessions/probe.ts', value)).toEqual([adapterMessage])
    expect(await findings('src/main/probe.ts', value.replace('../', './'))).toEqual([adapterMessage])
    expect(await findings('src/main/workflow/probe.ts', type)).toEqual([])
    // Der Zusammenbau und Tests dürfen.
    expect(await findings('src/main/app/probe.ts', value)).toEqual([])
    expect(await findings('src/main/workflow/probe.test.ts', value)).toEqual([])
  })

  it('lässt node:fs und node:child_process nur in Adaptern und im Zusammenbau zu (codebase-quality/67)', async () => {
    const nodeMessage = expect.stringMatching(
      /^no-restricted-imports: .*node:fs und node:child_process stehen nur in src\/main\/adapters/
    )
    for (const name of ['node:fs', 'node:fs/promises', 'node:child_process']) {
      const code = `import * as system from '${name}'\nexport const x = system\n`
      expect(await findings('src/main/sessions/probe.ts', code)).toEqual([nodeMessage])
      expect(await findings('src/main/probe.ts', code)).toEqual([nodeMessage])
      expect(await findings('src/main/workflow/probe.ts', code)).toHaveLength(1)
      expect(await findings(real('src/main/page/publish.ts'), code)).toEqual([nodeMessage])
      expect(await findings('src/main/adapters/node-files/probe.ts', code)).toEqual([])
      expect(await findings('src/main/app/probe.ts', code)).toEqual([])
      expect(await findings('src/main/sessions/probe.test.ts', code)).toEqual([])
    }
  })

  it('lässt ipcMain nur im Zusammenbau und in der IPC-Schicht zu', async () => {
    const named = "import { ipcMain } from 'electron'\nexport const x = ipcMain\n"
    const member = "import * as electron from 'electron'\nexport const x = electron.ipcMain\n"

    for (const file of [
      'src/main/windows/windows.ts',
      'src/main/sessions/index.ts',
      'src/main/adapters/platform/win32.ts'
    ]) {
      expect(await findings(real(file), named)).toEqual([
        electronImport,
        expect.stringMatching(/^no-restricted-syntax: ipcMain steht nur/)
      ])
      expect(await findings(real(file), member)).toEqual([
        electronImport,
        expect.stringMatching(/^no-restricted-syntax: ipcMain steht nur/)
      ])
    }
    expect(await findings(real('src/main/app/compose.ts'), named)).toEqual([])
    // Die IPC-Schicht darf ipcMain; electron selbst steht dort nur noch als Ausnahme (technik/65).
    expect(await findings(real('src/main/ipc/router.ts'), named)).toEqual([electronImport])
    // Die Hülle der App reicht ipcMain an den Zusammenbau (technik/123); die übrigen Electron-Adapter nicht.
    expect(await findings(real('src/main/adapters/electron/app-shell.ts'), named)).toEqual([])
    expect(await findings(real('src/main/adapters/electron/shell.ts'), named)).toEqual([
      expect.stringMatching(/^no-restricted-syntax: ipcMain steht nur/)
    ])
  })

  it.each(["app.getPath('userData')", 'app.getVersion()', 'app.isPackaged'])(
    'lässt %s nur im Zusammenbau und in der Hülle der App zu',
    async (expression) => {
      const code = `import { app } from 'electron'\nexport const x = ${expression}\n`

      for (const file of ['src/main/windows/windows.ts', 'src/main/ipc/router.ts', 'src/main/sessions/index.ts']) {
        expect(await findings(real(file), code)).toEqual([
          electronImport,
          expect.stringMatching(/^no-restricted-syntax: app\.getPath, app\.getAppPath, app\.getVersion/)
        ])
      }
      expect(await findings(real('src/main/app/compose.ts'), code)).toEqual([])
      expect(await findings(real('src/main/adapters/electron/app-shell.ts'), code)).toEqual([])
      expect(await findings('src/main/probe.test.ts', code)).toEqual([])
    }
  )

  describe('src/main/ipc nur aus app/ und ipc/ (technik/133)', () => {
    const boundary = expect.stringMatching(
      /^boundaries\/dependencies: Nur src\/main\/app und src\/main\/ipc importieren aus src\/main\/ipc/
    )
    const importFrom = (from: string): string =>
      `import { createRouter } from '${from}'\nexport const x = createRouter\n`

    it('verbietet dem übrigen Hauptprozess und seinen Tests den Import aus ipc/', async () => {
      const files = {
        'src/main/terminal/terminals.ts': '../ipc/router',
        'src/main/page/publish.ts': '../ipc/router',
        'src/main/explorer/watch.ts': '../ipc/router',
        'tests/unit/main/page/publish.test.ts': '../../../../src/main/ipc/router'
      }
      for (const [file, from] of Object.entries(files)) {
        expect(await findings(real(file), importFrom(from))).toEqual([boundary])
      }
    })

    it('lässt app/ und ipc/ importieren', async () => {
      expect(await findings(real('src/main/app/compose.ts'), importFrom('../ipc/router'))).toEqual([])
      expect(await findings(real('src/main/ipc/routes/app.ts'), importFrom('../router'))).toEqual([])
    })
  })

  describe('electron im Hauptprozess nur in app/ und adapters/electron/ (technik/65)', () => {
    const imports = [
      "import { app } from 'electron'\nexport const x = app\n",
      "import type { WebContents } from 'electron'\nexport type X = WebContents\n",
      "import { app } from 'electron/main'\nexport const x = app\n"
    ]

    it.each([
      'src/main/environment/folders.ts',
      'src/main/page/publish.ts',
      'src/main/workflow/write-ticket.ts',
      'src/main/adapters/platform/win32.ts',
      'src/main/adapters/claude-data/history.ts'
    ])('verbietet %s den Import, auch als Typ', async (file) => {
      for (const code of imports) {
        expect(await findings(real(file), code)).toEqual([electronImport])
      }
    })

    it('behält daneben die übrigen Einschränkungen der Ordner', async () => {
      const sdk = "import { listSessions } from '@anthropic-ai/claude-agent-sdk'\nexport const x = listSessions\n"
      const platform = "import { platform } from '../adapters/platform'\nexport const x = platform\n"
      const write = "import { writeFile } from 'node:fs/promises'\nexport const x = writeFile\n"

      for (const file of [
        'src/main/environment/folders.ts',
        'src/main/adapters/platform/win32.ts',
        'src/main/workflow/write-ticket.ts'
      ]) {
        expect(await findings(real(file), sdk)).toEqual([expect.stringMatching(/^no-restricted-imports: .*ClaudeData/)])
      }
      expect(await findings(real('src/main/environment/folders.ts'), platform)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*nur Typen/),
        expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
      ])
      expect(await findings(real('src/main/adapters/claude-data/history.ts'), platform)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*Zusammenbau/)
      ])
      expect(await findings(real('src/main/workflow/write-ticket.ts'), write)).toEqual([
        expect.stringMatching(/^no-restricted-imports: .*environmentFiles/)
      ])
    })

    it('erlaubt den Import im Zusammenbau, im Electron-Adapter und in Tests', async () => {
      for (const code of imports) {
        expect(await findings(real('src/main/app/compose.ts'), code)).toEqual([])
        expect(await findings('src/main/adapters/electron/probe.ts', code)).toEqual([])
        expect(await findings('src/main/probe.test.ts', code)).toEqual([])
        expect(await findings('src/main/adapters/platform/probe.test.ts', code)).toEqual([])
      }
    })

    it('lässt die Dateien der Ausnahmeliste so, wie sie sind, aber nicht mit einem Import mehr', async () => {
      const ratchet = eslintWithoutTypes({ applySuppressions: true })
      const file = real('src/main/windows/windows.ts')
      const today = readFileSync(file, 'utf8')

      expect(await findings(file, today, ratchet)).toEqual([])
      const more = `${today}\nimport type { Rectangle } from 'electron/main'\nexport type R = Rectangle\n`
      expect(await findings(file, more, ratchet)).toContainEqual(electronImport)
      expect(await findings(real('src/main/menu/about.ts'), imports[0]!, ratchet)).toEqual([electronImport])
    })

    it('führt die Dateien, die der Page-Port frei gemacht hat, nicht als Ausnahme', () => {
      const free = [
        'src/main/page/publish.ts',
        'src/main/page/window-scope.ts',
        'src/main/page/window-question.ts',
        'src/main/quit/stop-question.ts',
        'src/main/quit/leave.ts',
        'src/main/explorer/canvas-watch.ts',
        'src/main/explorer/file-search.ts',
        'src/main/explorer/preview-watch.ts',
        'src/main/explorer/watch.ts',
        'src/main/git/branch-watch.ts',
        'src/main/workflow/watch.ts',
        // Besitz nach page.id (technik/74)
        'src/main/terminal/terminals.ts',
        'src/main/terminal/start-terminal.ts',
        'src/main/sessions/resume.ts',
        'src/main/sessions/new-session.ts',
        'src/main/quit/stop-from-window.ts',
        // Fenster-Register und Routen auf Page (technik/75)
        'src/main/ipc/routes/environments.ts',
        'src/main/ipc/routes/new-session.ts',
        'src/main/ipc/routes/sessions.ts',
        'src/main/ipc/routes/terminal.ts',
        'src/main/ipc/routes/window.ts',
        'src/main/quit/quit-question.ts',
        'src/main/sessions/index.ts',
        'src/main/windows/window-notice.ts',
        // Dialog-, Shell- und Zwischenablage-Host (technik/84)
        'src/main/message-box.ts',
        'src/main/environment/open-environment.ts',
        'src/main/explorer/open-entry.ts',
        'src/main/ipc/routes/app.ts',
        'src/main/ipc/routes/clipboard.ts',
        'src/main/ipc/routes/explorer.ts',
        // Hülle der App als Port (technik/123)
        'src/main/app/compose.ts'
      ]

      // Die Liste führt seit codebase-quality/67 auch Dateien wegen Adapter-Importen und node:fs;
      // darum zählt, ob die Datei noch electron importiert.
      const electronFiles = free.filter((file) => existsSync(file) && /from 'electron/.test(readFileSync(file, 'utf8')))

      expect(electronFiles).toEqual([])
    })
  })

  it('lässt window.minimap nur im API-Zugang der Oberfläche zu', async () => {
    const code = 'export const x = window.minimap\n'

    expect(await findings('src/renderer/src/features/sessions/probe.ts', code)).toEqual([
      expect.stringMatching(/^no-restricted-globals: .*API-Zugang/)
    ])
    expect(await findings('src/renderer/src/app/probe.ts', code)).toEqual([])
  })

  describe('Oberfläche ohne Host-APIs', () => {
    const file = real('src/renderer/src/shell/format.ts')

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
      const found = await findings('src/renderer/src/app/probe.ts', 'export const x = process.platform\n')

      expect(found).toContainEqual(expect.stringMatching(/^no-restricted-properties: .*process\.platform steht nur/))
      expect(await findings('src/renderer/src/app/probe.ts', 'export const x = window.minimap\n')).toEqual([])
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

      expect(await findings('src/renderer/src/probe.test.ts', code)).toEqual([])
      expect(await findings('src/main/adapters/node-files/probe.ts', code)).toEqual([])
    })
  })
})
