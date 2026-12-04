import { $, $$, browser, expect } from '@wdio/globals'
import { Key } from 'webdriverio'
import { appendFile, chmod, mkdir, readFile, rm, rmdir, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tryFileSymlink } from '../file-symlink.ts'
import { lastReply, liveFilename, projectName, sessionTitles } from './fixtures.mjs'

const project = join(process.env.MINIMAP_E2E_ROOT, projectName)
const projectCard = () => $(`button*=${projectName}`)
const explorerRow = (name) => $(`[role="treeitem"]*=${name}`)
const sessionHeading = (title) => $(`h2=${title}`)
const backToGrid = () => $('main button.back')
const switchTrigger = () => $('.context-top .switch-trigger')
const switchPanel = () => $('.context-top .switch-panel')
const endedButton = () => $('button*=Beendet (')
const switchFolder = () => $('button=Ordner wechseln')
const openFolder = () => $('button*=Ordner öffnen')
const startTitle = 'Minimap'
const isWindows = process.platform === 'win32'

/**
 * Das Rechtsklick-Menü einer Zeile im Baum. Das Menü steht im Hauptprozess und
 * lässt sich nicht anklicken; darum fängt der Test `popup` ab und liest die
 * Einträge. Danach `restoreMenus` aufrufen.
 */
const insertLabel = 'In Session einfügen'
async function menuOf(row) {
  await browser.electron.execute((electron) => {
    globalThis.minimapPopup ??= electron.Menu.prototype.popup
    electron.Menu.prototype.popup = function () { globalThis.minimapMenu = this }
    globalThis.minimapMenu = undefined
  })
  await row.click({ button: 'right' })
  await browser.waitUntil(() => browser.electron.execute(() => !!globalThis.minimapMenu))
  return browser.electron.execute(() =>
    globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled]))
}
/** Wählt im zuletzt abgefangenen Menü einen Eintrag. */
const chooseInEntryMenu = (label) => browser.electron.execute((_electron, wanted) =>
  globalThis.minimapMenu.items.find((item) => item.label === wanted).click(), label)
const restoreMenus = () => browser.electron.execute((electron) => {
  if (globalThis.minimapPopup) electron.Menu.prototype.popup = globalThis.minimapPopup
})

/**
 * Markiert den Inhalt des ersten Elements zu `selector`, kopiert ihn über die
 * echte Zwischenablage und gibt den Text zurück. Die Zwischenablage ist danach
 * wieder wie vorher.
 */
async function copyContents(selector) {
  const before = await browser.electron.execute((electron) => electron.clipboard.readText())
  try {
    await browser.execute((wanted) => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(wanted))
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.execCommand('copy')
      selection.removeAllRanges()
    }, selector)
    const text = await browser.electron.execute((electron) => electron.clipboard.readText())
    return isWindows ? text.replaceAll('\r\n', '\n') : text
  } finally {
    await browser.electron.execute((electron, text) => electron.clipboard.writeText(text), before)
  }
}

/** Die Titel aller offenen Fenster, aus dem Hauptprozess. */
const windowTitles = () => browser.electron.execute((electron) =>
  electron.BrowserWindow.getAllWindows().map((window) => window.getTitle()).sort()
)

async function expectWindows(...titles) {
  const expected = JSON.stringify(titles.sort())
  let seen
  await browser.waitUntil(async () => {
    seen = JSON.stringify(await windowTitles())
    return seen === expected
  }, { timeoutMsg: `Erwartete Fenster: ${expected}` }).catch((error) => {
    throw new Error(`${error.message}, offen: ${seen}`)
  })
}

/**
 * Zählt, wie oft die App das Fenster nach vorn holt. Ob es danach den Fokus hat,
 * hängt davon ab, welches Programm gerade vorn ist. Die gelieferte Funktion
 * wartet auf den ersten Aufruf.
 */
async function watchFocus(title) {
  await browser.electron.execute((electron, wanted) => {
    const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle() === wanted)
    const focus = window.focus.bind(window)
    globalThis.minimapFocusCalls = 0
    window.focus = () => {
      globalThis.minimapFocusCalls += 1
      focus()
    }
  }, title)
  return () => browser.waitUntil(
    async () => (await browser.electron.execute(() => globalThis.minimapFocusCalls)) > 0,
    { timeoutMsg: `Das Fenster „${title}“ wurde nicht nach vorn geholt.` }
  )
}

/** Wechselt in das Fenster, das nicht zu `known` gehört, und wartet auf `ready`. */
async function switchToNewWindow(known, ready) {
  let handle
  await browser.waitUntil(async () => {
    handle = (await browser.getWindowHandles()).find((candidate) => !known.includes(candidate))
    return !!handle
  }, { timeoutMsg: 'Es wurde kein neues Fenster geöffnet.' })
  await browser.switchToWindow(handle)
  await expect($(ready)).toBeDisplayed()
  return handle
}

const environmentReady = '[aria-label="Sessions je Status"]'

/** File → Startseite. Der Menüeintrag wirkt auch, wenn ein anderes Fenster vorn ist. */
async function showStartPage() {
  const known = await browser.getWindowHandles()
  await browser.electron.execute((electron) => {
    const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
    file.submenu.items.find((item) => item.label === 'Startseite').click()
  })
  return switchToNewWindow(known, 'h1=Startseite')
}

/** Führt `run` mit ersetzter Ordnerauswahl und ersetzten Meldungen aus. */
async function withDialogs(run) {
  const choose = await browser.electron.mock('dialog', 'showOpenDialog')
  const message = await browser.electron.mock('dialog', 'showMessageBox')
  try {
    await choose.mockResolvedValue({ canceled: true, filePaths: [] })
    await message.mockResolvedValue({ response: 0 })
    await run({ choose, message })
  } finally {
    await choose.mockRestore()
    await message.mockRestore()
  }
}

const pick = (choose, path) => choose.mockResolvedValue({ canceled: false, filePaths: [path] })

async function waitForCalls(mock, count) {
  await browser.waitUntil(async () => {
    await mock.update()
    return mock.mock.calls.length >= count
  }, { timeoutMsg: `Erwartet waren ${count} Aufrufe.` })
}

async function capture(name) {
  const directory = process.env.MINIMAP_E2E_SCREENSHOTS
  if (!directory) return
  await browser.sendCommand('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  })
  try {
    await browser.execute(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    })
    await browser.saveScreenshot(join(directory, `${name}.png`))
  } finally {
    await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
  }
}

describe('Minimap mit dem Beispielprojekt Nordlicht', () => {
  let startWindow

  before(async () => {
    await expect($('h1=Startseite')).toBeDisplayed()
    startWindow = await browser.getWindowHandle()
  })

  async function findStartWindow() {
    for (const handle of await browser.getWindowHandles()) {
      await browser.switchToWindow(handle)
      if (await $('h1=Startseite').isExisting()) return handle
    }
    throw new Error('Das Fenster mit der Startseite fehlt.')
  }

  // Jeder Fall beginnt mit der Startseite als einzigem Fenster.
  afterEach(async () => {
    if (!(await windowTitles()).includes(startTitle)) await showStartPage()
    // Nach einem Abbruch mitten im Fall kann `startWindow` veraltet sein.
    startWindow = await findStartWindow()
    for (const handle of await browser.getWindowHandles()) {
      if (handle === startWindow) continue
      await browser.switchToWindow(handle)
      await browser.closeWindow()
    }
    await browser.switchToWindow(startWindow)
  })

  after(async () => {
    // ChromeDriver wartet auf das Ende von Electron. Der Node-Inspector muss
    // vorher getrennt sein, sonst kann Electron beim Beenden auf ihn warten.
    const inspectorUrl = await browser.electron.execute(() => process.getBuiltinModule('node:inspector').url())
    if (!inspectorUrl) return
    try {
      await browser.electron.execute(() => {
        setImmediate(() => process.getBuiltinModule('node:inspector').close())
      })
    } catch (error) {
      // Der Inspector kann vor der letzten Antwort oder beim Abgleich der Mocks schließen.
      const disconnected = error.message === 'WebSocket connection has been closed' ||
        error.message === "WebSocket is not connected. Call 'connect()' before using this method"
      if (!disconnected) throw error
    }
    const endpoint = new URL('/json/list', inspectorUrl.replace(/^ws:/, 'http:'))
    await browser.waitUntil(async () => {
      try {
        await (await fetch(endpoint, { signal: AbortSignal.timeout(1000) })).body?.cancel()
        return false
      } catch (error) {
        if (error.cause?.code !== 'ECONNREFUSED') throw error
        return true
      }
    }, { timeoutMsg: 'Der Electron-Main-Inspector hat sich nicht beendet.' })
  })

  /** Die Umgebung ist offen, und die Startseite hat sich geschlossen. */
  async function switchToProjectWindow() {
    const projectWindow = await switchToNewWindow([startWindow], environmentReady)
    await expectWindows(projectName)
    return projectWindow
  }

  async function openProject() {
    await projectCard().click()
    return switchToProjectWindow()
  }

  it('öffnet die Umgebung einmal und zeigt Sessions nach Status', async () => {
    await expect(projectCard()).toHaveText(expect.stringContaining('3 Sessions'))
    if (process.env.MINIMAP_E2E_SCREENSHOTS) {
      // Der temporäre Pfad kann den lokalen Benutzernamen enthalten.
      await browser.execute((name) => {
        const paths = Array.from(document.querySelectorAll('.card .path'))
        const path = paths.find((el) => el.textContent.endsWith(name))
        if (!path) throw new Error('Pfad der Beispielumgebung fehlt.')
        path.textContent = `/Projekte/${name}`
      }, projectName)
      await capture('startseite')
    }

    const projectWindow = await openProject()
    const counts = $('[aria-label="Sessions je Status"]')
    await expect(counts).toHaveText(expect.stringContaining('1 braucht dich'))
    await expect(counts).toHaveText(expect.stringContaining('1 läuft'))
    await expect(counts).not.toHaveText(expect.stringContaining('beendet'))
    await expect(sessionHeading(sessionTitles.active)).toBeDisplayed()
    await expect(sessionHeading(sessionTitles.finished)).not.toBeExisting()
    await expect(endedButton()).toHaveText('Beendet (1)')
    const titles = await $$('main h2').map((heading) => heading.getText())
    expect(titles).toEqual([sessionTitles.review, sessionTitles.active])
    await expect(explorerRow('README.md')).toBeDisplayed()
    await capture('session-raster')

    startWindow = await showStartPage()
    await expectWindows(startTitle, projectName)
    // Die echte IPC-Verarbeitung läuft weiter. Nur der native Finder-Dialog liefert einen Testordner.
    await withDialogs(async ({ choose }) => {
      await pick(choose, project)
      const expectFocused = await watchFocus(projectName)
      await openFolder().click()
      await expectFocused()
      await expectWindows(projectName)
    })
    expect(await browser.getWindowHandles()).toEqual([projectWindow])
  })

  it('hält den Tastaturfokus im schmalen Explorer und führt ihn beim Zurückgehen ins Raster', async () => {
    await openProject()
    await browser.sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 650,
      height: 760,
      deviceScaleFactor: 1,
      mobile: false
    })
    const toggle = () => $('.sidebar-toggle')
    const drawer = () => $('#environment-explorer')
    const preview = () => $('.file-preview [aria-label="Inhalt der Datei"]')
    try {
      await toggle().click()
      await expect(drawer()).toBeFocused()
      await browser.execute(() => document.querySelector('.new-session').focus())
      await expect(drawer()).toBeFocused()

      await $('button[aria-label="Datei suchen"]').click()
      await expect($('dialog.file-search input')).toBeFocused()
      await browser.keys(Key.Escape)
      await expect(toggle()).toHaveAttribute('aria-expanded', 'true')

      await explorerRow('README.md').click()
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()
      await toggle().click()
      await explorerRow('README.md').click()
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()

      await backToGrid().click()
      const archive = () => $('button=Archiv')
      await archive().click()
      await expect($('.archive h1')).toBeFocused()
      await backToGrid().click()
      await expect(archive()).toBeFocused()
    } finally {
      await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
    }
  })

  it('zeigt das Transkript und führt archivierte Sessions im Archiv', async () => {
    await openProject()
    await endedButton().click()
    await $(`button=${sessionTitles.finished}`).click()
    const history = $('[aria-label="Verlauf"]')
    await expect(history).toHaveText(expect.stringContaining(lastReply))
    await expect($(`h1=${sessionTitles.finished}`)).toBeDisplayed()
    // Nachrichten beider Seiten erscheinen als Markdown.
    await expect(history.$('.message.user strong')).toHaveText('zuletzt geöffneten')
    await expect(history.$('.message.assistant h2')).toHaveText('Plan für die Startseite')
    await expect(history.$$('.message.assistant li')).toBeElementsArrayOfSize(2)
    await expect(history.$('.message.assistant pre span[style*="color"]')).toBeDisplayed()
    // Code-Blöcke haben Zeilennummern, je Block ab 1; der Text daneben nicht.
    expect(await browser.execute(() =>
      [...document.querySelectorAll('[aria-label="Verlauf"] .message.assistant pre')].map((pre) => ({
        reset: getComputedStyle(pre.querySelector('code')).counterReset,
        numbers: [...pre.querySelectorAll('.line')]
          .map((line) => getComputedStyle(line, '::before').content)
      }))
    )).toEqual([
      { reset: 'line 0', numbers: ['counter(line)', 'counter(line)'] },
      { reset: 'line 0', numbers: ['counter(line)'] }
    ])
    expect(await browser.execute(() => getComputedStyle(
      document.querySelector('[aria-label="Verlauf"] .message.assistant li'), '::before').content
    )).toBe('none')
    const copied = await copyContents('[aria-label="Verlauf"] .message.assistant pre')
    expect(copied.trimEnd()).toBe('export const recent = []\nexport const pinned = []')
    const external = await browser.electron.mock('shell', 'openExternal')
    try {
      await external.mockResolvedValue()
      const address = await browser.getUrl()
      await history.$('a=Doku').click()
      await browser.waitUntil(async () => {
        await external.update()
        return external.mock.calls.length > 0
      }, { timeoutMsg: 'Der Link ging nicht an den Browser.' })
      expect(external.mock.calls).toEqual([['https://example.invalid/startseite']])
      expect(await browser.getUrl()).toBe(address)
    } finally {
      await external.mockRestore()
    }
    await capture('leseansicht')

    await backToGrid().click()
    await $('button=Archiv').click()
    await expect($('h1=Archiv')).toBeDisplayed()
    await expect($(`li=${sessionTitles.archived}`)).toBeDisplayed()
    await backToGrid().click()
    await expect(sessionHeading(sessionTitles.active)).toBeDisplayed()
  })

  it('lässt die Stelle stehen, wenn darüber Nachrichten als Markdown erscheinen', async () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'),
      `${sessionId}.jsonl`)
    const original = await readFile(transcript, 'utf8')
    const count = 20
    const origin = { sessionId, cwd: project, timestamp: new Date().toISOString() }
    // Als Markdown ist jede Nachricht anders hoch als im Klartext.
    const lines = Array.from({ length: count }, (_, index) => ({
      ...origin,
      type: 'assistant',
      message: {
        role: 'assistant',
        model: 'claude-sonnet-5-5',
        content: [{ type: 'text', text: `## Abschnitt ${index + 1}\n\nText\n\n- eins\n- zwei\n\n` +
          '```ts\nconst wert = 1\n```' }]
      }
    }))
    lines.push({ type: 'custom-title', sessionId, customTitle: sessionTitles.finished })
    const plain = () => browser.execute(() => document.querySelectorAll('.message.plain').length)
    const held = () => browser.execute(() => window.heldRendering.length)
    try {
      await writeFile(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
      await openProject()
      // Die Antworten des Arbeits-Threads warten, bis der Test sie freigibt.
      await browser.execute(() => {
        const Original = window.Worker
        window.originalWorker = Original
        window.heldRendering = []
        window.Worker = class extends Original {
          set onmessage(handler) {
            super.onmessage = (event) => window.heldRendering.push(() => handler.call(this, event))
          }
        }
      })
      await endedButton().click()
      await $(`button=${sessionTitles.finished}`).click()
      await browser.waitUntil(async () => (await plain()) === count && (await held()) === 1)

      // Die neuesten fünf sind dargestellt, die älteren noch Klartext.
      await browser.execute(() => window.heldRendering.shift()())
      await browser.waitUntil(async () => (await plain()) === count - 5 && (await held()) === 1)
      // Gelesen wird die älteste dargestellte, mit Klartext darüber.
      const before = await browser.execute(() => {
        const chat = document.querySelector('[aria-label="Verlauf"]')
        const anchor = document.querySelectorAll('.message')[15]
        chat.scrollTop += anchor.getBoundingClientRect().top - chat.getBoundingClientRect().top - 10
        return { top: anchor.getBoundingClientRect().top,
          fromEnd: chat.scrollHeight - chat.scrollTop - chat.clientHeight }
      })
      // Sonst folgte die Ansicht dem Ende.
      expect(before.fromEnd).toBeGreaterThan(40)

      await browser.waitUntil(async () => {
        await browser.execute(() => window.heldRendering.splice(0).forEach((deliver) => deliver()))
        return (await plain()) === 0
      })
      const after = await browser.execute(() =>
        document.querySelectorAll('.message')[15].getBoundingClientRect().top)
      expect(Math.abs(after - before.top)).toBeLessThan(2)
    } finally {
      await browser.execute(() => {
        window.heldRendering?.splice(0).forEach((deliver) => deliver())
        if (window.originalWorker) window.Worker = window.originalWorker
      })
      await writeFile(transcript, original)
    }
  })

  it('führt beendete Sessions hinter „Beendet“ und bringt eine fortgesetzte ins Raster', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const finishedId = '00000000-0000-4000-8000-000000000003'
    try {
      // Ins Vollbild kommt nur eine Session im Hintergrund.
      const background = { sessionId: '00000000-0000-4000-8000-000000000002', id: 'demo0021',
        kind: 'background', status: 'busy', cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), background]))
      await openProject()
      // Weder im Raster noch im Session-Wechsel der geöffneten Ansicht.
      await expect(sessionHeading(sessionTitles.finished)).not.toBeExisting()
      await expect(endedButton()).toHaveText('Beendet (1)')
      await sessionHeading(sessionTitles.active).click()
      await expect($('header.bar')).toBeDisplayed()
      const switches = $$('nav.switches .switch-shortcut')
      await expect(switches).toBeElementsArrayOfSize(1)
      await expect(switches[0]).toHaveAttribute('title', expect.stringContaining(sessionTitles.review))
      await expect(switchTrigger()).toHaveText(expect.stringContaining('1 braucht dich'))
      await switchTrigger().click()
      const waiting = switchPanel().$('.switch-group.status-needs-you .switch-row')
      await expect(waiting).toHaveText(expect.stringContaining('Sollen angeheftete Projekte zuerst erscheinen?'))
      await expect(waiting).toBeFocused()
      await browser.keys(Key.Enter)
      await expect($(`h1=${sessionTitles.review}`)).toBeDisplayed()
      await expect(switchPanel()).not.toBeDisplayed()
      await backToGrid().click()

      // Die Liste: nur beendete, nicht archivierte.
      await endedButton().click()
      await expect($('h1=Beendet')).toBeDisplayed()
      await expect($(`button=${sessionTitles.finished}`)).toBeDisplayed()
      await expect($(`*=${sessionTitles.archived}`)).not.toBeExisting()

      // Scheitert das Fortsetzen, bleibt der Eintrag samt Meldung.
      await $('button=Fortsetzen').click()
      await expect($('[role="alert"]')).toHaveText(expect.stringContaining('Fortsetzen nicht möglich'))
      await expect($(`button=${sessionTitles.finished}`)).toBeDisplayed()

      // Läuft sie danach, verschwindet sie aus der Liste und steht im Raster.
      const agent = { sessionId: finishedId, id: 'fortgesetzt', kind: 'background', status: 'idle',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), background, agent]))
      await expect($('p=Keine beendeten Sessions.')).toBeDisplayed()
      await backToGrid().click()
      await expect(sessionHeading(sessionTitles.finished)).toBeDisplayed()
      await expect(endedButton()).toHaveText('Beendet (0)')
      await expect(endedButton()).toBeDisabled()
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('aktualisiert den Explorer und öffnet den Dialog für eine neue Session', async () => {
    await openProject()
    await explorerRow('docs').click()
    await expect(explorerRow('Konzept.md')).toBeDisplayed()

    const file = join(project, 'docs', liveFilename)
    try {
      await writeFile(file, '# Eine neue Datei im Beispielprojekt\n')
      await expect(explorerRow(liveFilename)).toBeDisplayed()
    } finally {
      await rm(file, { force: true })
    }
    await expect(explorerRow(liveFilename)).not.toBeDisplayed()
    await $('button[aria-label="Alle zuklappen"]').click()
    await expect(explorerRow('Konzept.md')).not.toBeDisplayed()

    await browser.action('key').down(Key.Alt).perform(true)
    try {
      await $('button*=Neue Session').click()
    } finally {
      await browser.action('key').up(Key.Alt).perform()
    }
    const form = $('dialog[open]')
    await expect(form.$('h1')).toHaveText('Neue Session')
    await expect(form.$('button*=Starten')).toBeEnabled()
    await capture('neue-session')
    await browser.keys(Key.Escape)
    await expect(form).not.toBeDisplayed()
  })

  it('zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel', async () => {
    const gitDir = join(project, '.git')
    const branch = () => $('.statusbar .branch')
    await openProject()
    await expect(branch()).not.toBeExisting()
    try {
      await mkdir(gitDir)
      await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/codex/anzeige\n')
      await expect(branch()).toHaveText('codex/anzeige')
      await expect(branch()).toHaveAttribute('title', 'Branch: codex/anzeige')

      await writeFile(join(gitDir, 'HEAD'), 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678\n')
      await expect(branch()).toHaveText('a1b2c3d')
    } finally {
      await rm(gitDir, { recursive: true, force: true })
    }
    await expect(branch()).not.toBeExisting()
  })

  it('zeigt einen konkreten Befehl für die fehlende Workspace-Bestätigung', async () => {
    await openProject()
    await $('button*=Neue Session').click()
    await expect($('h2=Ordner in Claude Code bestätigen')).toBeDisplayed()

    const command = process.platform === 'win32'
      ? `Set-Location -LiteralPath '${project.replaceAll("'", "''")}'; if ($?) { claude }`
      : `cd -- '${project.replaceAll("'", "'\\''")}' && claude`
    await expect($('pre code')).toHaveText(command)
    // Die Testsession schreibt dabei nichts in die Zwischenablage des Nutzers.
    await browser.execute(() => {
      navigator.clipboard.writeText = async (text) => { document.body.dataset.copiedCommand = text }
    })
    await $('button=Befehl kopieren').click()
    await expect($('[role="status"]')).toHaveText('Befehl kopiert.')
    await expect($('body')).toHaveAttribute('data-copied-command', command)
    await expect($('button=Erneut versuchen')).toBeDisplayed()
  })

  const preview = () => $('[aria-label="Inhalt der Datei"]')
  const coloredCode = () => preview().$('.code span[style*="color"]')

  async function expectGrid() {
    await expect(preview()).not.toBeExisting()
    await expect(sessionHeading(sessionTitles.active)).toBeDisplayed()
  }

  it('zeigt Markdown und Code in der Vorschau und führt zurück ins Raster', async () => {
    await openProject()
    await explorerRow('README.md').click()
    await expect($('h1=README.md')).toBeDisplayed()
    await expect(preview().$('article h1')).toHaveText('Nordlicht')
    await $('button=Quelltext').click()
    await expect(preview()).toHaveText(expect.stringContaining('# Nordlicht'))
    await expect(coloredCode()).toBeDisplayed()
    await $('button=Gerendert').click()
    await expect(preview().$('article h1')).toHaveText('Nordlicht')
    await browser.keys(Key.Escape)
    await expectGrid()

    await explorerRow('src').click()
    await explorerRow('navigation.ts').click()
    await expect($('header .path')).toHaveText('src/navigation.ts')
    await expect(coloredCode()).toBeDisplayed()
    await expect(preview().$('.code')).toHaveText('export const views = ["Start", "Projekt"]')
    await backToGrid().click()
    await expectGrid()
  })

  it('nutzt für Markdown die ganze Breite, auch schmal und mit Front Matter', async () => {
    const file = join(project, 'breit.md')
    const long = 'Ein langer Absatz, der ohne Lesebreite über die ganze Vorschau laufen soll. '.repeat(8)
    await writeFile(file, ['---', 'titel: Breite', '---', '', '# Überschrift', '', long, '',
      '- Punkt eins', '- Punkt zwei', '', '| A | B |', '| - | - |', '| 1 | 2 |', '',
      '```ts', 'const x = 1', '```', ''].join('\n'))
    /** Breiten von Artikel, Inhaltsbereich und den Blöcken darin. */
    const widths = () => browser.execute(() => {
      const body = document.querySelector('[aria-label="Inhalt der Datei"]')
      const article = body.querySelector('article')
      const width = (selector) => Math.round(article.querySelector(selector).getBoundingClientRect().width)
      const style = getComputedStyle(article)
      const inner = article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return {
        fills: article.getBoundingClientRect().width >= body.clientWidth - 2,
        inner: Math.round(inner),
        heading: width('h1'),
        paragraph: width('p'),
        list: width('ul'),
        code: width('pre')
      }
    })
    const expectFullWidth = async () => {
      const seen = await widths()
      expect(seen.fills).toBe(true)
      for (const key of ['heading', 'paragraph', 'list', 'code']) {
        expect(Math.abs(seen[key] - seen.inner)).toBeLessThanOrEqual(2)
      }
    }
    try {
      await openProject()
      await explorerRow('breit.md').click()
      await expect(preview().$('article h1')).toHaveText('Überschrift')
      // Das Front Matter steht nicht als Fließtext im Artikel.
      await expect(preview().$('article')).not.toHaveText(expect.stringContaining('titel: Breite\n# '))
      await expectFullWidth()

      await browser.sendCommand('Emulation.setDeviceMetricsOverride', {
        width: 650, height: 760, deviceScaleFactor: 1, mobile: false
      })
      await browser.waitUntil(async () => (await widths()).inner < 600)
      await expectFullWidth()
    } finally {
      await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
      await rm(file, { force: true })
    }
  })

  const copyWholePreview = () => copyContents('[aria-label="Inhalt der Datei"]')

  it('nummeriert die Zeilen in Code und Text, aber nicht in gerendertem Markdown', async () => {
    const plain = join(project, 'zeilen.txt')
    const code = join(project, 'lang.ts')
    const markdown = join(project, 'block.md')
    const longLine = `export const lang = "${'x'.repeat(400)}"`
    await writeFile(plain, 'eins\n\ndrei\n')
    await writeFile(markdown, '# Block\n\n```ts\nconst a = 1\nconst b = 2\n```\n')
    await writeFile(code, ['// Kopf', longLine, ...Array.from({ length: 10 }, (_, i) => `const z${i} = ${i}`)].join('\n'))
    const gutter = () => preview().$('.gutter')
    try {
      await openProject()

      await explorerRow('zeilen.txt').click()
      await expect(gutter()).toHaveText('1\n2\n3')
      await expect(preview().$('.code')).toHaveText('eins\n\ndrei')
      expect((await copyWholePreview()).trim()).toBe('eins\n\ndrei')

      await explorerRow('lang.ts').click()
      await expect(coloredCode()).toBeDisplayed()
      await expect(gutter()).toHaveText(Array.from({ length: 12 }, (_, i) => i + 1).join('\n'))
      // Die letzte Nummer steht auf der Höhe der letzten Zeile.
      expect(await browser.execute(() => {
        const gutterText = document.querySelector('.gutter').firstChild
        const range = document.createRange()
        range.setStart(gutterText, gutterText.length - 2)
        range.setEnd(gutterText, gutterText.length)
        const lines = document.querySelectorAll('.code .line')
        const code = document.createTreeWalker(lines[11], NodeFilter.SHOW_TEXT).nextNode()
        const codeRange = document.createRange()
        codeRange.setStart(code, 0)
        codeRange.setEnd(code, 1)
        return Math.abs(range.getBoundingClientRect().top - codeRange.getBoundingClientRect().top)
      })).toBeLessThan(1)
      const copied = await copyWholePreview()
      expect(copied).not.toMatch(/^\s*\d/m)
      expect(copied).toContain(longLine)
      // Waagerecht gescrollt, bleibt die Spalte am linken Rand.
      const leftBefore = (await gutter().getLocation()).x
      await browser.execute(() => {
        document.querySelector('[aria-label="Inhalt der Datei"]').scrollLeft = 300
      })
      expect(await browser.execute(() =>
        document.querySelector('[aria-label="Inhalt der Datei"]').scrollLeft)).toBeGreaterThan(0)
      expect((await gutter().getLocation()).x).toBe(leftBefore)

      await explorerRow('block.md').click()
      await expect(preview().$('article pre span[style*="color"]')).toBeDisplayed()
      await expect(gutter()).not.toBeExisting()
      // Auch Code-Blöcke im gerenderten Markdown bleiben ohne Nummern.
      expect(await browser.execute(() => getComputedStyle(
        document.querySelector('[aria-label="Inhalt der Datei"] article .line'), '::before').content
      )).toBe('none')
      // Der Text füllt die Breite der Vorschau bis auf den Innenrand, ohne Lesebreite.
      expect(await browser.execute(() => {
        const body = document.querySelector('[aria-label="Inhalt der Datei"]')
        const article = body.querySelector('article')
        return { fits: article.getBoundingClientRect().width >= body.clientWidth - 2, max: getComputedStyle(article).maxWidth }
      })).toEqual({ fits: true, max: 'none' })

      await explorerRow('README.md').click()
      await expect(preview().$('article h1')).toHaveText('Nordlicht')
      await expect(gutter()).not.toBeExisting()
      await $('button=Quelltext').click()
      await expect(gutter()).toHaveText('1\n2\n3')
    } finally {
      await Promise.all([plain, code, markdown].map((file) => rm(file, { force: true })))
    }
  })

  it('führt aus Markdown und SVG nichts aus und bleibt in der App', async () => {
    const markdown = join(project, 'Fremd.md')
    const svg = join(project, 'fremd.svg')
    const script = 'window.top.fremd = true'
    await writeFile(markdown, [
      `<script>${script}</script>`,
      `<img src="x" onerror="${script}">`,
      '![Bild aus dem Netz](https://example.invalid/pixel.png)',
      '[Netzlink](https://example.invalid/seite)',
      '[Dateilink](README.md)'
    ].join('\n\n'))
    await writeFile(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30" onload="${script}"><script>${script}</script><image href="https://example.invalid/pixel.png"/><rect width="40" height="30" fill="red"/></svg>`)
    const external = await browser.electron.mock('shell', 'openExternal')
    try {
      await external.mockResolvedValue()
      const windowHandle = await openProject()
      const address = await browser.getUrl()

      await explorerRow('Fremd.md').click()
      await expect(preview().$('article')).toHaveText(expect.stringContaining('<script>'))
      await expect(preview().$('article img')).not.toBeExisting()
      await preview().$('a=Dateilink').click()
      await preview().$('a=Netzlink').click()
      await browser.waitUntil(async () => {
        await external.update()
        return external.mock.calls.length > 0
      }, { timeoutMsg: 'Der Netzlink ging nicht an den Browser.' })
      expect(external.mock.calls).toEqual([['https://example.invalid/seite']])

      // Auch ein Versuch der Seite selbst führt nicht weg.
      await browser.execute(() => { window.location.href = 'woanders.html' })
      // Dass nichts geschieht, lässt sich nur abwarten.
      await browser.pause(500)
      expect(await browser.getUrl()).toBe(address)
      // Das Fenster bleibt dabei verbunden: Die Vorschau lädt weiter neu.
      await writeFile(markdown, 'Danach noch verbunden')
      await expect(preview().$('article')).toHaveText('Danach noch verbunden')

      // Ein Selektor, der auf `.svg` endet, gälte als Bilddatei.
      await $('[role="treeitem"][title="fremd.svg"]').click()
      const image = preview().$('img')
      await expect(image).toBeDisplayed()
      await browser.waitUntil(async () => (await image.getProperty('naturalWidth')) === 40)
      expect(await browser.execute(() => window.fremd)).toBe(null)
      expect(await browser.execute(() => performance.getEntriesByType('resource')
        .filter((entry) => entry.name.startsWith('http')).length)).toBe(0)
      expect(await browser.getWindowHandles()).toEqual([windowHandle])
    } finally {
      await external.mockRestore()
      await Promise.all([rm(markdown, { force: true }), rm(svg, { force: true })])
    }
  })

  it('lädt die Vorschau neu und öffnet anderes im Standardprogramm', async () => {
    const note = join(project, 'Notiz.txt')
    const binary = join(project, 'daten.pdf')
    const large = join(project, 'gross.log')
    const outside = join(project, 'draussen.txt')
    await writeFile(note, 'erste Fassung')
    await writeFile(binary, '%PDF-1.7')
    await writeFile(large, 'Zeile aus dem Protokoll\n'.repeat(60_000))
    const hasOutsideLink = await tryFileSymlink(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), outside)
    // Es startet kein Programm.
    const openPath = await browser.electron.mock('shell', 'openPath')
    try {
      await openPath.mockResolvedValue('')
      await openProject()
      await explorerRow('Notiz.txt').click()
      await expect(preview().$('.code')).toHaveText('erste Fassung')
      await writeFile(note, 'zweite Fassung')
      await expect(preview().$('.code')).toHaveText('zweite Fassung')
      await rm(note)
      await expect(preview()).toHaveText(expect.stringContaining('gibt es nicht'))

      await explorerRow('daten.pdf').click()
      await expect(preview()).toHaveText(expect.stringContaining('Keine Vorschau'))
      await $('button=Im Standardprogramm öffnen').click()
      await browser.waitUntil(async () => {
        await openPath.update()
        return openPath.mock.calls.length === 1
      })
      expect(openPath.mock.calls).toEqual([[binary]])

      await explorerRow('gross.log').click()
      await expect($('p*=nur der Anfang')).toBeDisplayed()
      await expect($('button=Im Standardprogramm öffnen')).toBeDisplayed()

      if (hasOutsideLink) {
        await explorerRow('draussen.txt').click()
        await expect(preview()).toHaveText(expect.stringContaining('außerhalb der Umgebung'))
        await expect($('button=Im Standardprogramm öffnen')).not.toBeExisting()
      }
      await browser.keys(Key.Escape)
      await expectGrid()
    } finally {
      await openPath.mockRestore()
      await Promise.all([note, binary, large, outside].map((file) => rm(file, { force: true })))
    }
  })

  describe('Datei bearbeiten', () => {
    const editor = (scope = '.file-preview') => $(`${scope} [aria-label="Text der Datei"]`)
    const mark = (scope = '.file-preview') => $(`${scope} .dirty`)
    const dialog = () => $('dialog.ask-dialog')
    const choose = async (label) => {
      await expect(dialog()).toBeDisplayed()
      await dialog().$(`button=${label}`).click()
      await expect(dialog()).not.toExist()
    }
    const notice = () => $('.file-preview .banner[role="alert"]')
    const read = (file) => readFile(file, 'utf8')
    const isRoot = process.getuid?.() === 0
    const colored = () => preview().$('.code span[style*="color"]')

    /** Ein Eintrag im File-Menü, so wie das Kürzel ihn auslöst. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInFileMenu = (label) => browser.electron.execute((electron, wanted, title) => {
      const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
      const item = file.submenu.items.find((entry) => entry.label === wanted)
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle() === title)
      item.click(undefined, window)
      return [item.accelerator, item.checked]
    }, label, projectName)
    const save = () => chooseInFileMenu('Speichern')

    /** Stellt die Schreibmarke ans Ende des Textfelds, das dabei den Fokus bekommt, und tippt. */
    async function typeAtEnd(keys, scope = '.file-preview') {
      await browser.execute((selector) => {
        const field = document.querySelector(`${selector} [aria-label="Text der Datei"]`)
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      }, scope)
      await browser.keys(keys)
    }

    /** Beginnt, `row` zu ziehen, und bleibt über dem Rand stehen. */
    async function dragToEdge(row, side) {
      const content = await browser.execute(() => {
        const { x, width } = document.querySelector('.content').getBoundingClientRect()
        return { x: Math.round(x), width: Math.round(width) }
      })
      const x = side === 'left' ? content.x + 20 : content.x + content.width - 20
      await browser.action('pointer')
        .move({ origin: row })
        .down()
        .move({ origin: 'pointer', x: 12, y: 0 })
        .move({ origin: 'viewport', x, y: 300 })
        .pause(100)
        .perform(true)
    }

    const waitForFile = (file, expected) => browser.waitUntil(
      async () => (await read(file)) === expected,
      { timeoutMsg: `Die Datei ${file} hat nicht den erwarteten Inhalt.` }
    )

    const created = []
    async function make(name, content) {
      const file = join(project, name)
      created.push(file)
      await writeFile(file, content)
      return file
    }
    afterEach(async () => {
      await Promise.all(created.splice(0).map((file) => rm(file, { force: true })))
    })

    /** Verlässt die Vorschau und verwirft dabei alles, was noch offen ist. */
    async function leaveDiscarding() {
      await browser.keys(Key.Escape)
      await expect(dialog()).toBeDisplayed()
      await dialog().$('button=Verwerfen').click()
    }

    describe('Bearbeiten und Speichern', () => {
      it('ändert Text direkt in der Vorschau, zeigt ein * und speichert mit Cmd+S', async () => {
        const file = await make('bearbeiten.ts', 'const a = 1\nconst b = 2\n')
        await openProject()
        await explorerRow('bearbeiten.ts').click()
        await expect(editor()).toBeDisplayed()
        await expect(colored()).toBeDisplayed()
        await expect(mark()).not.toExist()

        await typeAtEnd('// neu')
        await expect(mark()).toHaveText('*')
        // Farben und Zeilennummern bleiben beim Tippen.
        await expect(preview().$('.gutter')).toHaveText('1\n2\n3')
        await expect(preview().$('.layer')).toHaveText(expect.stringContaining('// neu'))
        await expect(colored()).toBeDisplayed()
        expect(await read(file)).toBe('const a = 1\nconst b = 2\n')

        const [accelerator] = await save()
        expect(accelerator).toMatch(/\+S$/)
        await expect(mark()).not.toExist()
        expect(await read(file)).toBe('const a = 1\nconst b = 2\n// neu')

        // Von Hand rückgängig gemacht, verschwindet das * ebenfalls.
        await typeAtEnd('x')
        await expect(mark()).toBeDisplayed()
        await browser.keys(Key.Backspace)
        await expect(mark()).not.toExist()
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('hält die Schreibmarke beim Tippen im sichtbaren Teil und die Nummern auf Höhe der Zeilen', async () => {
        const lines = Array.from({ length: 80 }, (_, index) => `const z${index} = ${index}`)
        await make('lang-bearbeiten.ts', `${lines.join('\n')}\n`)
        await openProject()
        await explorerRow('lang-bearbeiten.ts').click()
        await expect(editor()).toBeDisplayed()
        await typeAtEnd(['const ende = 1', Key.Enter, 'const noch = 2'])
        await browser.waitUntil(() => browser.execute(() => {
          const body = document.querySelector('[aria-label="Inhalt der Datei"]')
          return body.scrollTop > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 30
        }), { timeoutMsg: 'Die Schreibmarke ist nicht ins Bild gerückt.' })
        // Textfeld und Darstellung gleich groß: Die letzte Nummer steht neben der letzten Zeile.
        await expect(preview().$('.gutter')).toHaveText(expect.stringContaining('82'))
        const sizes = await browser.execute(() => ({
          field: document.querySelector('.file-preview textarea').scrollHeight,
          layer: document.querySelector('.file-preview .layer').getBoundingClientRect().height
        }))
        expect(Math.abs(sizes.field - sizes.layer)).toBeLessThanOrEqual(2)
        await leaveDiscarding()
        await expectGrid()
      })

      it('lässt Markdown gerendert nur lesen und im Quelltext bearbeiten, ohne Änderungen beim Umschalten zu verlieren', async () => {
        const file = await make('bearbeiten.md', '# Titel\n\nText\n')
        await openProject()
        await explorerRow('bearbeiten.md').click()
        await expect(preview().$('article h1')).toHaveText('Titel')
        await expect(editor()).not.toExist()

        await $('button=Quelltext').click()
        await expect(editor()).toBeDisplayed()
        await typeAtEnd('mehr')
        await expect(mark()).toBeDisplayed()

        await $('button=Gerendert').click()
        await expect(editor()).not.toExist()
        await expect(preview().$('article')).toHaveText(expect.stringContaining('mehr'))
        await expect(mark()).toBeDisplayed()
        await $('button=Quelltext').click()
        await expect(editor()).toHaveValue('# Titel\n\nText\nmehr')

        await save()
        await expect(mark()).not.toExist()
        expect(await read(file)).toBe('# Titel\n\nText\nmehr')
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('bearbeitet nur, was die Vorschau als Text erkennt', async () => {
        await make('gross.log', 'Zeile aus dem Protokoll\n'.repeat(60_000))
        await make('daten.pdf', '%PDF-1.7')
        await openProject()
        await explorerRow('gross.log').click()
        await expect($('p*=nur der Anfang')).toHaveText(expect.stringContaining('nicht bearbeiten'))
        await expect(editor()).not.toExist()
        await explorerRow('daten.pdf').click()
        await expect(preview()).toHaveText(expect.stringContaining('Keine Vorschau'))
        await expect(editor()).not.toExist()
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('behält BOM, Zeilenenden und den fehlenden abschließenden Zeilenumbruch', async () => {
        const file = await make('windows.txt', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('eins\r\nzwei')]))
        await openProject()
        await explorerRow('windows.txt').click()
        await expect(editor()).toHaveValue('eins\nzwei')
        await typeAtEnd(['!', Key.Enter, 'drei'])
        await save()
        await expect(mark()).not.toExist()
        const bytes = await readFile(file)
        expect(bytes.toString('hex')).toBe(Buffer.from('﻿eins\r\nzwei!\r\ndrei').toString('hex'))
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('meldet ein gescheitertes Speichern und behält * und Text', async function () {
        if (isWindows || isRoot) return this.skip()
        const file = await make('geschuetzt.txt', 'alt')
        await chmod(file, 0o444)
        await openProject()
        await explorerRow('geschuetzt.txt').click()
        await typeAtEnd(' neu')
        await save()
        await expect(notice()).toHaveText(expect.stringContaining('Das Speichern ist fehlgeschlagen'))
        await expect(mark()).toBeDisplayed()
        await expect(editor()).toHaveValue('alt neu')
        expect(await read(file)).toBe('alt')

        await chmod(file, 0o644)
        await save()
        await expect(mark()).not.toExist()
        await expect(notice()).not.toExist()
        expect(await read(file)).toBe('alt neu')
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('schreibt nur in die aktive Hälfte', async () => {
        const left = await make('links.txt', 'links')
        const right = await make('rechts.txt', 'rechts')
        await openProject()
        await explorerRow('links.txt').click()
        await expect(editor()).toBeDisplayed()
        await dragToEdge($('[role="treeitem"][title="rechts.txt"]'), 'right')
        await browser.releaseActions()
        await expect($$('.file-preview')).toBeElementsArrayOfSize(2)

        await typeAtEnd(' L', '.file-preview.at-left')
        await typeAtEnd(' R', '.file-preview.at-right')
        await expect(mark('.file-preview.at-left')).toBeDisplayed()
        await expect(mark('.file-preview.at-right')).toBeDisplayed()
        // Die rechte Hälfte ist aktiv.
        await save()
        await expect(mark('.file-preview.at-right')).not.toExist()
        expect(await read(right)).toBe('rechts R')
        expect(await read(left)).toBe('links')
        await expect(mark('.file-preview.at-left')).toBeDisplayed()

        await typeAtEnd('!', '.file-preview.at-left')
        await save()
        await expect(mark('.file-preview.at-left')).not.toExist()
        expect(await read(left)).toBe('links L!')
        await browser.keys(Key.Escape)
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('macht Eingaben rückgängig, stellt sie wieder her und kopiert ohne Zeilennummern', async () => {
        await make('system.txt', 'eins\nzwei')
        await openProject()
        await explorerRow('system.txt').click()
        await typeAtEnd(' drei')
        await expect(editor()).toHaveValue('eins\nzwei drei')
        // Der Browser fasst die Eingabe in Schritten zusammen.
        await browser.execute(() => { for (let i = 0; i < 6; i++) document.execCommand('undo') })
        await expect(editor()).toHaveValue('eins\nzwei')
        await expect(mark()).not.toExist()
        await browser.execute(() => { for (let i = 0; i < 6; i++) document.execCommand('redo') })
        await expect(editor()).toHaveValue('eins\nzwei drei')
        await expect(mark()).toBeDisplayed()

        const before = await browser.electron.execute((electron) => electron.clipboard.readText())
        try {
          await browser.execute(() => {
            const field = document.querySelector('.file-preview textarea')
            field.focus()
            field.select()
            document.execCommand('copy')
          })
          const copied = await browser.electron.execute((electron) => electron.clipboard.readText())
          expect(copied.replaceAll('\r\n', '\n')).toBe('eins\nzwei drei')
        } finally {
          await browser.electron.execute((electron, text) => electron.clipboard.writeText(text), before)
        }
        await leaveDiscarding()
        await expectGrid()
      })
    })

    describe('Ungespeicherte Änderungen nicht verlieren', () => {
      it('fragt bei Esc und lässt mit „Abbrechen“ alles, wie es war', async () => {
        const file = await make('rueckfrage.txt', 'eins')
        await openProject()
        await explorerRow('rueckfrage.txt').click()
        await typeAtEnd(' zwei')
        await browser.keys(Key.Escape)
        await expect(dialog()).toBeDisplayed()
        await expect(dialog()).toHaveText(expect.stringContaining('ungespeicherte Änderungen'))
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('eins zwei')
        await expect(mark()).toBeDisplayed()

        // Esc im Dialog bricht ab.
        await browser.keys(Key.Escape)
        await expect(dialog()).toBeDisplayed()
        await browser.keys(Key.Escape)
        await expect(dialog()).not.toExist()
        await expect(editor()).toHaveValue('eins zwei')

        // „Verwerfen“ verlässt die Datei, ohne zu schreiben.
        await browser.keys(Key.Escape)
        await choose('Verwerfen')
        await expectGrid()
        expect(await read(file)).toBe('eins')

        // „Speichern“ schreibt und verlässt sie.
        await explorerRow('rueckfrage.txt').click()
        await expect(editor()).toHaveValue('eins')
        await typeAtEnd('!')
        await backToGrid().click()
        await choose('Speichern')
        await expectGrid()
        expect(await read(file)).toBe('eins!')
      })

      it('fragt auch bei einer anderen Datei, und ohne Änderungen nie', async () => {
        await make('a.txt', 'a')
        await make('b.txt', 'b')
        await openProject()
        await explorerRow('a.txt').click()
        await explorerRow('b.txt').click()
        await expect(editor()).toHaveValue('b')
        await expect(dialog()).not.toExist()

        await typeAtEnd('!')
        await explorerRow('a.txt').click()
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('b!')
        await explorerRow('a.txt').click()
        await choose('Verwerfen')
        await expect(editor()).toHaveValue('a')
        await browser.keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toExist()
      })

      it('fragt bei Cmd+P und beim Session-Wechsel in der Leiste', async () => {
        await make('p1.txt', 'eins')
        await make('p2.txt', 'zwei')
        await openProject()
        await explorerRow('p1.txt').click()
        await expect(editor()).toHaveValue('eins')
        await typeAtEnd('!')

        // Cmd+P: Die Datei aus der Suche öffnet sich erst nach der Rückfrage.
        const search = () => $('dialog.file-search')
        const findFile = async () => {
          await browser.electron.execute((electron, title) => {
            const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
            const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle() === title)
            file.submenu.items.find(({ label }) => label === 'Datei suchen …').click(undefined, window)
          }, projectName)
          await search().$('input').setValue('p2.txt')
          await expect(search().$('[role="option"][aria-selected="true"]')).toHaveText(
            expect.stringContaining('p2.txt'))
          await browser.keys(Key.Enter)
        }
        await findFile()
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('eins!')
        await findFile()
        await choose('Verwerfen')
        await expect(editor()).toHaveValue('zwei')

        // Session-Wechsel in der Leiste über der Vorschau.
        await typeAtEnd('?')
        const shortcut = () => $(`nav.switches .switch-shortcut[title*="${sessionTitles.review}"]`)
        await shortcut().click()
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('zwei?')
        await shortcut().click()
        await choose('Verwerfen')
        await expect($(`h1=${sessionTitles.review}`)).toBeDisplayed()
        await expect(dialog()).not.toExist()
      })

      it('fragt beim Schließen der Hälfte und bei „Neue Session“', async () => {
        await make('c.txt', 'c')
        await make('d.txt', 'd')
        await openProject()
        await explorerRow('c.txt').click()
        await dragToEdge($('[role="treeitem"][title="d.txt"]'), 'right')
        await browser.releaseActions()
        await expect($$('.file-preview')).toBeElementsArrayOfSize(2)
        await typeAtEnd('!', '.file-preview.at-right')

        await $('.file-preview.at-right button[aria-label="Diese Hälfte schließen"]').click()
        await choose('Abbrechen')
        await expect($$('.file-preview')).toBeElementsArrayOfSize(2)

        // Cmd+N verlässt den Hauptbereich ebenso.
        await browser.electron.execute((electron, title) => {
          const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
          const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle() === title)
          file.submenu.items.find(({ label }) => label === 'Neue Session').click(undefined, window)
        }, projectName)
        await choose('Abbrechen')
        await expect($$('.file-preview')).toBeElementsArrayOfSize(2)

        await $('.file-preview.at-right button[aria-label="Diese Hälfte schließen"]').click()
        await choose('Verwerfen')
        await expect($$('.file-preview')).toBeElementsArrayOfSize(1)
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('fragt beim Wechseln der Umgebung, bevor das alte Fenster sich schließt', async () => {
        const folder = join(process.env.MINIMAP_E2E_ROOT, 'andere-umgebung')
        await mkdir(folder, { recursive: true })
        const file = await make('wechsel.txt', 'wechsel')
        const first = await openProject()
        await explorerRow('wechsel.txt').click()
        await typeAtEnd('!')
        await withDialogs(async ({ choose }) => {
          await pick(choose, folder)
          await switchFolder().click()
          // Das neue Fenster ist da, das alte fragt.
          await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 2)
          await browser.switchToWindow(first)
          await expect(dialog()).toBeDisplayed()
          await dialog().$('button=Abbrechen').click()
          await expect(dialog()).not.toExist()
          await expectWindows(projectName, 'andere-umgebung')
          await expect(editor()).toHaveValue('wechsel!')

          await switchFolder().click()
          await expect(dialog()).toBeDisplayed()
          await dialog().$('button=Verwerfen').click()
          await expectWindows('andere-umgebung')
        })
        expect(await read(file)).toBe('wechsel')
        await rm(folder, { recursive: true, force: true })
      })

      it('fragt beim Schließen des Fensters und beim Beenden der App', async () => {
        const file = await make('fenster.txt', 'fenster')
        await openProject()
        await explorerRow('fenster.txt').click()
        await typeAtEnd('!')
        const closeWindow = () => browser.electron.execute((electron, title) => {
          electron.BrowserWindow.getAllWindows().find((w) => w.getTitle() === title).close()
        }, projectName)

        await closeWindow()
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(editor()).toHaveValue('fenster!')

        // Cmd+Q: Die App bleibt offen.
        await browser.electron.execute((electron) => electron.app.quit())
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(mark()).toBeDisplayed()

        // Unter Windows endet die App mit dem letzten Fenster.
        if (isWindows) return leaveDiscarding()
        await closeWindow()
        await expect(dialog()).toBeDisplayed()
        // Das Fenster schließt sich mit der Antwort.
        await dialog().$('button=Verwerfen').click()
        await expectWindows()
        expect(await read(file)).toBe('fenster')
      })
    })

    describe('Änderung von außen', () => {
      it('lädt ohne * still nach', async () => {
        const file = await make('still.txt', 'erste Fassung')
        await openProject()
        await explorerRow('still.txt').click()
        await expect(editor()).toHaveValue('erste Fassung')
        await writeFile(file, 'zweite Fassung')
        await expect(editor()).toHaveValue('zweite Fassung')
        await expect(notice()).not.toExist()
        await expect(mark()).not.toExist()
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('behält beim stillen Nachladen Auswahl und Scrollstand', async () => {
        const text = (marker) => Array.from({ length: 120 }, (_, n) => `Zeile ${n} ${marker}`).join('\n')
        const file = await make('stand.txt', text('a'))
        await openProject()
        await explorerRow('stand.txt').click()
        await expect(editor()).toHaveValue(text('a'))
        const state = () => browser.execute(() => {
          const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
          const scroller = document.querySelector('.file-preview [aria-label="Inhalt der Datei"]')
          return { start: field.selectionStart, end: field.selectionEnd, top: scroller.scrollTop }
        })
        await browser.execute(() => {
          const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
          const scroller = document.querySelector('.file-preview [aria-label="Inhalt der Datei"]')
          field.focus()
          field.setSelectionRange(20, 25)
          scroller.scrollTop = 600
        })
        const before = await state()
        expect(before).toEqual({ start: 20, end: 25, top: expect.any(Number) })
        expect(before.top).toBeGreaterThan(0)

        await writeFile(file, text('b'))
        await expect(editor()).toHaveValue(text('b'))
        expect(await state()).toEqual(before)
        await expect(mark()).not.toExist()

        // Wird der Text kürzer, bleibt die Auswahl innerhalb.
        await writeFile(file, 'kurz')
        await expect(editor()).toHaveValue('kurz')
        const after = await state()
        expect([after.start, after.end]).toEqual([4, 4])
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('lässt mit * die Wahl: „Meine Fassung behalten“ oder „Neu laden“', async () => {
        const file = await make('hinweis.txt', 'alt')
        await openProject()
        await explorerRow('hinweis.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'von außen')
        await expect(notice()).toHaveText(expect.stringContaining('Die Datei wurde außerhalb geändert.'))
        await expect(editor()).toHaveValue('alt meine')

        await notice().$('button=Meine Fassung behalten').click()
        await expect(notice()).not.toExist()
        await expect(editor()).toHaveValue('alt meine')
        await expect(mark()).toBeDisplayed()
        // Die Wahl war eine Zustimmung: Speichern fragt nicht noch einmal.
        await save()
        await expect(mark()).not.toExist()
        expect(await read(file)).toBe('alt meine')

        await typeAtEnd('!')
        await writeFile(file, 'noch einmal von außen')
        await expect(notice()).toBeDisplayed()
        await notice().$('button=Neu laden').click()
        await expect(editor()).toHaveValue('noch einmal von außen')
        await expect(mark()).not.toExist()
        await expect(notice()).not.toExist()
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('fragt beim Speichern nach, wenn sich die Datei geändert hat', async () => {
        const file = await make('konflikt.txt', 'alt')
        await openProject()
        await explorerRow('konflikt.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'von außen')
        await expect(notice()).toBeDisplayed()

        await save()
        await expect(dialog()).toBeDisplayed()
        await expect(dialog()).toHaveText(expect.stringContaining('außerhalb geändert'))
        await choose('Abbrechen')
        expect(await read(file)).toBe('von außen')
        await expect(mark()).toBeDisplayed()

        await save()
        await choose('Überschreiben')
        await expect(mark()).not.toExist()
        await expect(notice()).not.toExist()
        expect(await read(file)).toBe('alt meine')
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('löst durch die eigene Speicherung keinen Hinweis aus', async () => {
        const file = await make('eigen.txt', 'alt')
        await openProject()
        await explorerRow('eigen.txt').click()
        await typeAtEnd(' neu')
        await save()
        await expect(mark()).not.toExist()
        // Der Wächter sieht zweimal je Sekunde nach.
        await browser.pause(1600)
        await expect(notice()).not.toExist()
        await expect(editor()).toHaveValue('alt neu')
        expect(await read(file)).toBe('alt neu')
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('behält den Text, wenn die Datei verschwindet, und legt sie beim Speichern neu an', async () => {
        const file = await make('weg.txt', 'alt')
        await openProject()
        await explorerRow('weg.txt').click()
        await typeAtEnd(' meine')
        await rm(file)
        await expect(notice()).toHaveText(expect.stringContaining('gelöscht oder umbenannt'))
        await expect(editor()).toHaveValue('alt meine')

        await save()
        await expect(mark()).not.toExist()
        await expect(notice()).not.toExist()
        expect(await read(file)).toBe('alt meine')
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('verliert die Änderungen nicht, wenn die Datei zu groß wird', async () => {
        const file = await make('wachsend.txt', 'alt')
        await openProject()
        await explorerRow('wachsend.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'Zeile aus dem Protokoll\n'.repeat(60_000))
        await expect(notice()).toHaveText(expect.stringContaining('kein bearbeitbarer Text mehr'))
        await expect(editor()).toHaveValue('alt meine')
        await leaveDiscarding()
        await expectGrid()
      })
    })

    describe('Automatisch speichern', () => {
      const settings = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')
      const toggle = () => chooseInFileMenu('Automatisch speichern')

      before(async () => {
        const [, checked] = await toggle()
        expect(checked).toBe(true)
      })
      after(async () => {
        const [, checked] = await toggle()
        expect(checked).toBe(false)
      })

      it('merkt sich den Schalter in den Einstellungen der App', async () => {
        await browser.waitUntil(async () => {
          try {
            return JSON.parse(await read(settings)).autoSave === true
          } catch {
            return false
          }
        })
      })

      it('speichert kurz nach der letzten Eingabe, und Cmd+S speichert weiter sofort', async () => {
        const file = await make('auto.txt', 'alt')
        await openProject()
        await explorerRow('auto.txt').click()
        await typeAtEnd(' neu')
        await expect(mark()).toBeDisplayed()
        // Während getippt wird, ändert sich die Datei nicht.
        expect(await read(file)).toBe('alt')
        await waitForFile(file, 'alt neu')
        await expect(mark()).not.toExist()
        await expect(notice()).not.toExist()

        await typeAtEnd('!')
        await save()
        await expect(mark()).not.toExist()
        expect(await read(file)).toBe('alt neu!')
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('speichert beim Verlassen sofort und fragt nicht', async () => {
        const file = await make('verlassen.txt', 'alt')
        await openProject()
        await explorerRow('verlassen.txt').click()
        await typeAtEnd(' neu')
        await browser.keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toExist()
        expect(await read(file)).toBe('alt neu')
      })

      it('pausiert bei einer Änderung von außen, bis im Hinweis gewählt wurde', async () => {
        const file = await make('pause.txt', 'alt')
        await openProject()
        await explorerRow('pause.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'von außen')
        await expect(notice()).toBeDisplayed()
        await browser.pause(2200)
        expect(await read(file)).toBe('von außen')
        await expect(mark()).toBeDisplayed()

        await notice().$('button=Meine Fassung behalten').click()
        await waitForFile(file, 'alt meine')
        await expect(mark()).not.toExist()
        await browser.keys(Key.Escape)
        await expectGrid()
      })

      it('meldet ein gescheitertes Speichern und fragt dann beim Verlassen doch nach', async function () {
        if (isWindows || isRoot) return this.skip()
        const file = await make('auto-geschuetzt.txt', 'alt')
        await chmod(file, 0o444)
        await openProject()
        await explorerRow('auto-geschuetzt.txt').click()
        await typeAtEnd(' neu')
        await expect(notice()).toHaveText(expect.stringContaining('Das Speichern ist fehlgeschlagen'))
        await expect(mark()).toBeDisplayed()

        await browser.keys(Key.Escape)
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('alt neu')
        await chmod(file, 0o644)
        await browser.keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toExist()
        expect(await read(file)).toBe('alt neu')
      })
    })
  })

  describe('Datei aufs Terminal ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const spaced = 'Meine Notiz (alt).md'
    // Windows lässt Steuerzeichen im Dateinamen schon beim Anlegen nicht zu.
    const hostile = isWindows ? undefined : 'boese\rrm -rf x.md'
    const hostileFolder = isWindows ? undefined : 'boeser\rordner'
    const outside = 'nach-draussen.json'
    const fileRow = (name) => $(`[role="treeitem"][title="${name}"]`)
    const terminal = () => $('.pane:not(.preview)')
    const tile = () => $('article.has-live')
    let agents
    let hasOutsideLink

    /** Die beendete Session läuft für diesen Fall im Hintergrund. */
    async function runInBackground(attachId) {
      const agent = {
        sessionId: '00000000-0000-4000-8000-000000000003',
        id: attachId,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
    }

    // Dass nichts geschieht, lässt sich nur abwarten.
    const settle = () => browser.pause(500)

    /** Sobald es die Datei gibt, läuft das nachgebaute `attach`. */
    const attachStarted = (attachId) =>
      browser.waitUntil(() => received(attachId).then(() => true, () => false))

    /** Ohne Abfangen von `dragover` ließe der Browser das Loslassen nicht zu. */
    const acceptsDrag = () => browser.execute(() => {
      const dataTransfer = new DataTransfer()
      dataTransfer.setData('application/x-minimap-file', 'x')
      const over = new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true })
      document.querySelector('.pane:not(.preview) .host').dispatchEvent(over)
      return over.defaultPrevented
    })

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, spaced), 'alt')
      if (hostile) await writeFile(join(project, hostile), 'böse')
      if (hostileFolder) await mkdir(join(project, hostileFolder))
      hasOutsideLink = await tryFileSymlink(agentsFile, join(project, outside))
    })

    after(async () => {
      await writeFile(agentsFile, agents)
      await Promise.all([spaced, hostile, outside].filter(Boolean)
        .map((name) => rm(join(project, name), { force: true })))
      // Der Ordner ist leer: `rmdir` löscht nur so einen.
      if (hostileFolder) await rmdir(join(project, hostileFolder))
    })

    it('fügt den Pfad ins Terminal im Vollbild ein, ohne abzuschicken', async () => {
      await runInBackground('demo0003')
      await openProject()
      await expect(tile()).toBeDisplayed()
      await attachStarted('demo0003')

      // Auf die Kachel im Raster: nichts.
      await fileRow('README.md').dragAndDrop(tile())
      await settle()
      expect(await received('demo0003')).toBe('')

      await tile().click()
      await expect(terminal()).toBeDisplayed()
      expect(await acceptsDrag()).toBe(true)
      await fileRow('README.md').dragAndDrop(terminal())
      const first = '\x1b[200~@README.md \x1b[201~'
      await browser.waitUntil(async () => (await received('demo0003')).includes('README'))
      expect(await received('demo0003')).toBe(first)
      // Danach lässt sich gleich weitertippen.
      expect(await browser.execute(() => document.activeElement.className))
        .toBe('xterm-helper-textarea')

      await fileRow(spaced).dragAndDrop(terminal())
      await browser.waitUntil(async () => (await received('demo0003')).includes('Notiz'))
      const both = `${first}\x1b[200~@"${spaced}" \x1b[201~`
      expect(await received('demo0003')).toBe(both)

      // Ein Ordner lässt sich ziehen und fügt seinen Pfad ein, wie eine Datei.
      await expect(fileRow('docs')).toHaveAttribute('draggable', 'true')
      await fileRow('docs').dragAndDrop(terminal())
      const withFolder = `${both}\x1b[200~@docs \x1b[201~`
      await browser.waitUntil(async () => (await received('demo0003')) === withFolder)

      // Verweise nach außen und gefährliche Namen lassen sich nicht ziehen.
      if (hasOutsideLink) await expect(explorerRow(outside)).toHaveAttribute('draggable', 'false')
      if (hostile) {
        const evil = explorerRow('rm -rf x.md')
        await expect(evil).toHaveAttribute('draggable', 'false')
        await evil.dragAndDrop(terminal())
      }
      if (hostileFolder) {
        await expect($(`[role="treeitem"][title^="boeser"]`)).toHaveAttribute('draggable', 'false')
      }

      // Fremdes beim Loslassen: Text, der etwas abschicken würde, ein
      // nachgemachter Zug aus dem Baum und eine Adresse.
      await browser.execute(() => {
        for (const data of [
          { 'text/plain': 'echo fremd\r' },
          { 'application/x-minimap-file': 'echo fremd\r' },
          { 'text/uri-list': 'file:///etc/hosts' }
        ]) {
          const dataTransfer = new DataTransfer()
          for (const [type, value] of Object.entries(data)) dataTransfer.setData(type, value)
          for (const type of ['dragover', 'drop']) {
            for (const target of ['.pane:not(.preview) .xterm-screen', '.explorer']) {
              document.querySelector(target)
                .dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }))
            }
          }
        }
      })
      await settle()
      expect(await received('demo0003')).toBe(withFolder)

      // Ein Ordner am Rand: keine Randzone, keine Teilung.
      const content = await browser.execute(() => {
        const rect = document.querySelector('.content').getBoundingClientRect()
        return { x: rect.x, width: rect.width }
      })
      await browser.action('pointer')
        .move({ origin: fileRow('docs') })
        .down()
        .move({ origin: 'pointer', x: 12, y: 0 })
        .move({ origin: 'viewport', x: content.x + content.width - 20, y: 300 })
        .pause(300)
        .perform(true)
      await expect($('[data-zone="right"]')).not.toExist()
      await browser.releaseActions()
      await settle()
      await expect($$('.file-preview')).toBeElementsArrayOfSize(0)
      expect(await received('demo0003')).toBe(withFolder)
    })

    it('fügt über „In Session einfügen“ im Rechtsklick-Menü ein', async () => {
      await runInBackground('menue003')
      await openProject()
      await expect(tile()).toBeDisplayed()
      await attachStarted('menue003')
      try {
        // Im Raster gibt es kein Terminal, das Eintrag und Menü bleiben sonst.
        const grid = await menuOf(fileRow('README.md'))
        expect(grid).toContainEqual([insertLabel, false])
        expect(grid.map(([label]) => label)).toContain('Pfad kopieren')

        await tile().click()
        await expect(terminal()).toBeDisplayed()
        await browser.waitUntil(async () =>
          (await menuOf(fileRow('README.md'))).some(([l, enabled]) => l === insertLabel && enabled))
        await chooseInEntryMenu(insertLabel)
        const first = '\x1b[200~@README.md \x1b[201~'
        await browser.waitUntil(async () => (await received('menue003')) === first)
        // Danach lässt sich gleich weitertippen.
        expect(await browser.execute(() => document.activeElement.className))
          .toBe('xterm-helper-textarea')

        // Ein Ordner geht wie beim Ziehen mit seinem Pfad.
        expect(await menuOf(fileRow('docs'))).toContainEqual([insertLabel, true])
        await chooseInEntryMenu(insertLabel)
        const both = `${first}\x1b[200~@docs \x1b[201~`
        await browser.waitUntil(async () => (await received('menue003')) === both)

        // Verweise nach außen und gefährliche Namen: wie beim Ziehen gesperrt.
        if (hasOutsideLink) {
          expect(await menuOf(explorerRow(outside))).toContainEqual([insertLabel, false])
        }
        if (hostile) {
          expect(await menuOf(explorerRow('rm -rf x.md'))).toContainEqual([insertLabel, false])
        }

        // Eine Datei-Vorschau im Vollbild nimmt nichts an.
        await fileRow('README.md').click()
        await expect($('.file-preview')).toBeDisplayed()
        expect(await menuOf(fileRow(spaced))).toContainEqual([insertLabel, false])
        await settle()
        expect(await received('menue003')).toBe(both)
      } finally {
        await restoreMenus()
      }
    })

    it('fügt über das Menü nichts ein, wenn das Terminal beim Wählen nicht mehr bedienbar ist', async () => {
      await runInBackground('kaputt05')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeDisplayed()
      await attachStarted('kaputt05')
      try {
        await browser.waitUntil(async () =>
          (await menuOf(fileRow('README.md'))).some(([l, enabled]) => l === insertLabel && enabled))
        // Das Menü bleibt offen, währenddessen endet attach.
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-kaputt05'))
        await browser.waitUntil(async () => !(await acceptsDrag()))
        await chooseInEntryMenu(insertLabel)
        await settle()
        // Es entstand keine Eingabe mehr: nichts wurde eingefügt.
        let exists = true
        await received('kaputt05').catch(() => { exists = false })
        expect(exists).toBe(false)
      } finally {
        await restoreMenus()
      }
    })

    it('nimmt nach einem gescheiterten attach keine Datei an', async () => {
      await runInBackground('kaputt03')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeDisplayed()
      await attachStarted('kaputt03')
      // Solange es läuft, nimmt das Terminal Dateien an.
      await browser.waitUntil(acceptsDrag)
      await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-kaputt03'))
      await browser.waitUntil(async () => !(await acceptsDrag()), {
        timeoutMsg: 'Nach dem Ende von attach nimmt das Terminal noch Dateien an.'
      })
    })
  })

  describe('Datei neben das Vollbild ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const second = 'zweite-notiz.md'
    const fileRow = (name) => $(`[role="treeitem"][title="${name}"]`)
    const terminalHost = () => $('.pane:not(.preview) .host')
    const tile = () => $('article.has-live')
    const closeButtons = () => $$('button[aria-label="Diese Hälfte schließen"]')
    const zone = (side) => $(`[data-zone="${side}"]`)
    const previews = () => $$('.file-preview')
    let agents

    async function runInBackground(attachId) {
      const agent = {
        sessionId: '00000000-0000-4000-8000-000000000003',
        id: attachId,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
    }

    const attachStarted = (attachId) =>
      browser.waitUntil(() => received(attachId).then(() => true, () => false))

    /** Breite und Lage des Hauptbereichs, damit „halbiert“ messbar ist. */
    const rects = () => browser.execute(() => {
      const box = (element) => {
        const rect = element?.getBoundingClientRect()
        return rect && { x: Math.round(rect.x), width: Math.round(rect.width) }
      }
      return {
        content: box(document.querySelector('.content')),
        session: box(document.querySelector('.fullscreen:not(.hidden)')),
        previews: [...document.querySelectorAll('.file-preview')].map(box),
        terminal: box(document.querySelector('.pane:not(.preview) .host'))
      }
    })

    /** Die Hälfte liegt links oder rechts und ist halb so breit wie der Hauptbereich. */
    const isHalf = (box, content, side) =>
      Math.abs(box.width * 2 - content.width) <= 2 &&
      Math.abs(box.x - (side === 'left' ? content.x : content.x + content.width / 2)) <= 2

    /** Beginnt, `row` zu ziehen, und bleibt über dem Rand stehen. Loslassen kommt später. */
    async function dragToEdge(row, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 20 : content.x + content.width - 20
      await browser.action('pointer')
        .move({ origin: row })
        .down()
        .move({ origin: 'pointer', x: 12, y: 0 })
        .move({ origin: 'viewport', x, y: 300 })
        .pause(100)
        .perform(true)
    }

    const release = () => browser.releaseActions()

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, second), 'zweite')
    })

    after(async () => {
      await writeFile(agentsFile, agents)
      await rm(join(project, second), { force: true })
    })

    it('fügt über das Menü nur in die aktive Hälfte ein', async () => {
      await runInBackground('geteilt4')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeDisplayed()
      await attachStarted('geteilt4')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(previews()).toBeElementsArrayOfSize(1)
      try {
        // Aktiv ist die Datei in der zweiten Hälfte: kein Terminal, ausgegraut.
        expect(await menuOf(fileRow(second))).toContainEqual(['In Session einfügen', false])
        // Ein Klick in die Session macht sie aktiv.
        await terminalHost().click()
        await browser.waitUntil(async () =>
          (await menuOf(fileRow(second))).some(([l, enabled]) => l === 'In Session einfügen' && enabled))
        await chooseInEntryMenu('In Session einfügen')
        await browser.waitUntil(async () => (await received('geteilt4')).includes(second))
        expect(await received('geteilt4')).toBe(`\x1b[200~@${second} \x1b[201~`)
      } finally {
        await restoreMenus()
      }
    })

    it('teilt beim Ziehen an den Rand und stellt das Vollbild bei Abbruch wieder her', async () => {
      await runInBackground('geteilt3')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeDisplayed()
      await attachStarted('geteilt3')
      // Ohne Ziehen gibt es keine Randzonen.
      await expect(zone('right')).not.toExist()
      const before = await rects()
      expect(before.session.width).toBe(before.content.width)

      await dragToEdge(fileRow('README.md'), 'right')
      // Schon beim Ziehen: Die Session ist halb und links, die freie Hälfte rechts das Ziel.
      await expect(zone('right')).toBeDisplayed()
      const now = await rects()
      expect(isHalf(now.session, now.content, 'left')).toBe(true)
      expect(await zone('right').getText()).toContain('Hier öffnen')
      expect(await previews()).toHaveLength(0)

      // Zone verlassen: wieder Vollbild.
      await browser.action('pointer')
        .move({ origin: 'viewport', x: before.content.x + before.content.width / 4, y: 300 })
        .perform(true)
      await browser.waitUntil(async () => (await rects()).session.width === before.content.width)
      // Auf die linke Seite: halbiert nach rechts.
      await browser.action('pointer')
        .move({ origin: 'viewport', x: before.content.x + 20, y: 300 })
        .perform(true)
      await browser.waitUntil(async () => {
        const { session, content } = await rects()
        return isHalf(session, content, 'right')
      })
      // Abbruch: außerhalb loslassen, im Baum, der nichts annimmt.
      await browser.action('pointer').move({ origin: await $('.explorer') }).perform(true)
      await release()
      await browser.waitUntil(async () => (await rects()).session.width === before.content.width)
      await expect(zone('left')).not.toExist()
      expect(await previews()).toHaveLength(0)
      // Auch die Eingabe des Terminals ist unberührt.
      expect(await received('geteilt3')).toBe('')
    })

    it('öffnet die Datei beim Loslassen, hält genau eine Hälfte aktiv und schreibt nur dorthin', async () => {
      await runInBackground('geteilt4')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeDisplayed()
      await attachStarted('geteilt4')

      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect($('.file-preview')).toBeDisplayed()
      const split = await rects()
      expect(isHalf(split.session, split.content, 'left')).toBe(true)
      expect(isHalf(split.previews[0], split.content, 'right')).toBe(true)
      // Das Terminal hat seine Größe an die Hälfte angepasst.
      expect(split.terminal.width).toBeLessThan(split.content.width / 2)
      // Jede Hälfte hat ein ✕. Die Datei ist aktiv, nicht die Session.
      expect(await closeButtons()).toHaveLength(2)
      await expect($('.file-preview.current')).toExist()
      await expect($('.fullscreen.current')).not.toExist()
      // Der Pfad wurde nicht ins Terminal eingefügt.
      expect(await received('geteilt4')).toBe('')

      // Ist schon geteilt, bewirkt das Ziehen an den Rand nichts.
      await dragToEdge(fileRow(second), 'left')
      await expect(zone('left')).not.toExist()
      await release()
      expect(await previews()).toHaveLength(1)

      // Tastatur nur an die aktive Hälfte: erst die Datei, dann die Session.
      await browser.keys('abc')
      await browser.pause(300)
      expect(await received('geteilt4')).toBe('')
      await terminalHost().click()
      await expect($('.fullscreen.current')).toExist()
      await browser.keys('x')
      await browser.waitUntil(async () => (await received('geteilt4')).includes('x'))
      expect(await received('geteilt4')).not.toContain('abc')

      // Ein Klick im Baum ersetzt nur die aktive Hälfte, hier die Session: Datei + Datei.
      await fileRow(second).click()
      await browser.waitUntil(async () => (await previews()).length === 2)
      await expect($('.fullscreen:not(.hidden)')).not.toExist()
    })

    it('schließt eine Hälfte mit ✕, und die andere wird wieder Vollbild', async () => {
      await runInBackground('geteilt5')
      await openProject()
      await tile().click()
      await attachStarted('geteilt5')

      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect($('.file-preview')).toBeDisplayed()
      // ✕ der Datei: Die Session ist wieder Vollbild, auch das Terminal ist wieder voll.
      await (await closeButtons())[1].click()
      await browser.waitUntil(async () => (await rects()).previews.length === 0)
      let now = await rects()
      expect(now.session.width).toBe(now.content.width)
      expect(await closeButtons()).toHaveLength(0)

      // ✕ der Session: Die Datei wird Vollbild, die Session bleibt angehängt.
      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect($('.file-preview')).toBeDisplayed()
      await (await closeButtons())[0].click()
      await browser.waitUntil(async () => (await rects()).previews.length === 1)
      now = await rects()
      expect(now.previews[0].width).toBe(now.content.width)
      await backToGrid().click()
      await expect(tile()).toBeDisplayed()
    })

    it('verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt', async () => {
      await runInBackground('geteilt6')
      await openProject()
      await tile().click()
      await attachStarted('geteilt6')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect($('.file-preview')).toBeDisplayed()

      await backToGrid().click()
      await expect(tile()).toBeDisplayed()
      expect(await previews()).toHaveLength(0)
      // Dieselbe Session öffnet sich wieder im Vollbild, ohne Teilung.
      await tile().click()
      await expect(terminalHost()).toBeDisplayed()
      const now = await rects()
      expect(now.session.width).toBe(now.content.width)
      expect(await previews()).toHaveLength(0)
    })

    it('verschiebt den Teiler bis höchstens 15 % und beginnt jede Teilung bei 50/50', async () => {
      const divider = () => $('[role="separator"]')
      /** Zieht den Teiler zu `share` der Breite des Hauptbereichs und lässt los. */
      async function dragDivider(share) {
        const { content } = await rects()
        await browser.action('pointer')
          .move({ origin: divider() })
          .down()
          .move({ origin: 'pointer', x: -10, y: 0 })
          .move({ origin: 'viewport', x: Math.round(content.x + content.width * share), y: 300 })
          .up()
          .perform()
      }
      /** Die Breite im Verhältnis zum Hauptbereich, auf ein Prozent genau. */
      const share = (box, content) => Math.round((box.width / content.width) * 100)

      await runInBackground('geteilt7')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeDisplayed()
      await attachStarted('geteilt7')
      // Ohne Teilung gibt es keinen Teiler.
      await expect(divider()).not.toExist()
      await dragToEdge(fileRow('README.md'), 'right')
      // Auch nicht, solange die freie Hälfte erst das Ziel ist.
      await expect(divider()).not.toExist()
      await release()
      await expect($('.file-preview')).toBeDisplayed()
      await expect(divider()).toBeDisplayed()

      // Teiler auf 30 %: Die Session links schmaler, die Datei rechts breiter.
      await dragDivider(0.3)
      await browser.waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 30
      })
      let now = await rects()
      expect(share(now.previews[0], now.content)).toBe(70)
      expect(Math.abs(now.previews[0].x - (now.content.x + now.content.width * 0.3))).toBeLessThanOrEqual(2)
      // Das Terminal passt seine Größe an.
      await browser.waitUntil(async () => {
        const { terminal, session } = await rects()
        return terminal.width < session.width && terminal.width > session.width - 20
      })
      // Der Teiler macht keine Hälfte aktiv, und nichts kam in der Session an.
      await expect($('.file-preview.current')).toExist()
      await expect($('.fullscreen.current')).not.toExist()
      expect(await received('geteilt7')).toBe('')
      // Hat die Session die Tastatur, behält sie sie nach dem Ziehen am Teiler.
      await terminalHost().click()
      await expect($('.fullscreen.current')).toExist()
      await dragDivider(0.4)
      await browser.waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 40
      })
      // Eine Taste, die auf QWERTY und QWERTZ gleich liegt.
      await browser.keys('w')
      await browser.waitUntil(async () => (await received('geteilt7')).includes('w'), {
        timeoutMsg: 'Nach dem Ziehen am Teiler kam die Eingabe nicht in der Session an.'
      })

      // Über die Grenze hinaus: Der Teiler bleibt bei 15 % stehen, auf beiden Seiten.
      await dragDivider(0.02)
      await browser.waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 15
      })
      expect(share((await rects()).previews[0], now.content)).toBe(85)
      await dragDivider(0.99)
      await browser.waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 85
      })
      expect(share((await rects()).previews[0], now.content)).toBe(15)

      // Tastatursteuerung behält den Fokus am Teiler, auch neben einem Terminal.
      await browser.execute(() => document.querySelector('[role="separator"]').focus())
      await browser.keys(Key.Home)
      await expect(divider()).toHaveAttribute('aria-valuenow', '15')
      await browser.keys(Key.ArrowRight)
      await expect(divider()).toHaveAttribute('aria-valuenow', '18')
      await expect(divider()).toBeFocused()

      // Eine neue Teilung beginnt wieder bei 50/50.
      await (await closeButtons())[1].click()
      await expect(divider()).not.toExist()
      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect($('.file-preview')).toBeDisplayed()
      now = await rects()
      expect(isHalf(now.session, now.content, 'right')).toBe(true)
      expect(isHalf(now.previews[0], now.content, 'left')).toBe(true)
    })

    it('teilt auch Datei + Datei', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect($('.file-preview')).toBeDisplayed()
      await dragToEdge(fileRow(second), 'right')
      await release()
      await browser.waitUntil(async () => (await previews()).length === 2)
      const now = await rects()
      expect(isHalf(now.previews[0], now.content, 'left')).toBe(true)
      expect(isHalf(now.previews[1], now.content, 'right')).toBe(true)
      expect(await closeButtons()).toHaveLength(2)
    })
  })

  describe('Session aus dem Raster-Popup daneben ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const tileOf = (title) => $(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const card = (number) => $(`[data-session="${idOf(number)}"]`)
    const popup = () => $('[role="dialog"][aria-label="Session daneben öffnen"]')
    const pickerButtons = () => $$('button.split-session')
    const first = () => $('.fullscreen:not(.second-half):not(.hidden)')
    const secondHalf = () => $('.second-half')
    const zone = (side) => $(`[data-zone="${side}"]`)
    const fileRow = (name) => $(`[role="treeitem"][title="${name}"]`)
    let agents

    /** Die Sessions 1 und 3 laufen im Hintergrund, 2 bleibt in einem fremden Terminal. */
    async function runInBackground() {
      const background = (number, id) => ({
        sessionId: idOf(number),
        id,
        kind: 'background',
        status: 'idle',
        cwd: project,
        startedAt: Date.now()
      })
      const others = JSON.parse(agents).filter(
        ({ sessionId }) => sessionId !== idOf(1) && sessionId !== idOf(3)
      )
      await writeFile(
        agentsFile,
        JSON.stringify([...others, background(1, 'popup01'), background(3, 'popup03')])
      )
    }

    const attachStarted = (attachId) =>
      browser.waitUntil(() => received(attachId).then(() => true, () => false))

    const rects = () => browser.execute(() => {
      const box = (element) => {
        const rect = element?.getBoundingClientRect()
        return rect && { x: Math.round(rect.x), width: Math.round(rect.width) }
      }
      return {
        content: box(document.querySelector('.content')),
        first: box(document.querySelector('.fullscreen:not(.second-half):not(.hidden)')),
        second: box(document.querySelector('.second-half')),
        reading: box(document.querySelector('.reading')),
        preview: box(document.querySelector('.file-preview'))
      }
    })

    const isHalf = (box, content, side) =>
      Math.abs(box.width * 2 - content.width) <= 2 &&
      Math.abs(box.x - (side === 'left' ? content.x : content.x + content.width / 2)) <= 2

    /** Beginnt, die Kachel zu ziehen, und bleibt über dem Rand stehen. */
    async function dragCardToEdge(number, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 20 : content.x + content.width - 20
      await browser.action('pointer')
        .move({ origin: card(number) })
        .down()
        .move({ origin: 'pointer', x: 12, y: 0 })
        .move({ origin: 'viewport', x, y: 300 })
        .pause(100)
        .perform(true)
    }

    const release = () => browser.releaseActions()

    async function openFirst() {
      await runInBackground()
      await openProject()
      await tileOf(sessionTitles.finished).click()
      await expect($('.pane:not(.preview) .host')).toBeDisplayed()
      await attachStarted('popup03')
    }

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    after(async () => {
      await writeFile(agentsFile, agents)
    })

    it('öffnet das Popup über den Knopf; Esc und Klick daneben schließen es', async () => {
      await openFirst()
      await pickerButtons()[0].click()
      await expect(popup()).toBeDisplayed()
      await browser.keys(Key.Escape)
      await expect(popup()).not.toExist()
      // Esc ging nicht an die Session.
      expect(await received('popup03')).toBe('')

      await pickerButtons()[0].click()
      await expect(popup()).toBeDisplayed()
      await browser.execute(() => document.querySelector('.backdrop').click())
      await expect(popup()).not.toExist()
    })

    it('graut die offene Session aus und lässt sie nicht ziehen', async () => {
      await openFirst()
      await pickerButtons()[0].click()
      await expect(card(3)).toHaveAttribute('aria-disabled', 'true')
      await expect(card(3)).toHaveAttribute('draggable', 'false')
      await expect(card(1)).toHaveAttribute('aria-disabled', 'false')

      await dragCardToEdge(3, 'right')
      await expect(zone('right')).not.toExist()
      const now = await rects()
      expect(now.first.width).toBe(now.content.width)
      await release()
      await expect(secondHalf()).not.toExist()
      await browser.keys(Key.Escape)
    })

    it('teilt zwei Sessions und aktiviert über den Session-Wechsel die andere Hälfte', async () => {
      await openFirst()
      await pickerButtons()[0].click()
      await dragCardToEdge(1, 'right')
      // Das Popup ist weg, die offene Ansicht schon halbiert und die freie Hälfte das Ziel.
      await expect(popup()).not.toBeDisplayed()
      await expect(zone('right')).toBeDisplayed()
      const hovering = await rects()
      expect(isHalf(hovering.first, hovering.content, 'left')).toBe(true)
      await release()

      await expect(secondHalf()).toBeDisplayed()
      await expect(popup()).not.toExist()
      await attachStarted('popup01')
      const split = await rects()
      expect(isHalf(split.first, split.content, 'left')).toBe(true)
      expect(isHalf(split.second, split.content, 'right')).toBe(true)
      // Der Knopf ist in beiden Kopfzeilen ausgegraut.
      const buttons = await pickerButtons()
      expect(buttons).toHaveLength(2)
      for (const button of buttons) await expect(button).toBeDisabled()

      // Die neue Hälfte ist aktiv.
      await expect($('.second-half.current')).toExist()
      await browser.keys('x')
      await browser.waitUntil(async () => (await received('popup01')).includes('x'))
      expect(await received('popup03')).toBe('')
      // Die bereits daneben geöffnete Session bleibt in ihrer Hälfte.
      await switchTrigger().click()
      const otherHalf = switchPanel().$('button*=Nebenan geöffnet')
      await expect(otherHalf).toHaveText(expect.stringContaining(sessionTitles.finished))
      await otherHalf.click()
      await expect($('.fullscreen.current:not(.second-half)')).toExist()
      await expect(secondHalf()).toBeDisplayed()
      await expect(switchPanel()).not.toBeDisplayed()
      expect(await rects()).toEqual(split)
      await browser.keys('k')
      await browser.waitUntil(async () => (await received('popup03')).includes('k'))
      expect(await received('popup01')).not.toContain('k')

      // ✕ der zweiten Hälfte: Die erste ist wieder Vollbild, die andere bleibt angehängt.
      await $$('button[aria-label="Diese Hälfte schließen"]')[1].click()
      await expect(secondHalf()).not.toExist()
      const whole = await rects()
      expect(whole.first.width).toBe(whole.content.width)
      await backToGrid().click()
      await expect(tileOf(sessionTitles.review).$('.live')).toExist()
    })

    it('teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht', async () => {
      await runInBackground()
      await openProject()
      await fileRow('README.md').click()
      await expect($('.file-preview')).toBeDisplayed()
      await pickerButtons()[0].click()
      await dragCardToEdge(3, 'left')
      await release()
      await expect(secondHalf()).toBeDisplayed()
      await attachStarted('popup03')
      let now = await rects()
      expect(isHalf(now.preview, now.content, 'right')).toBe(true)
      expect(isHalf(now.second, now.content, 'left')).toBe(true)
      await backToGrid().click()

      // Session 2 läuft in einem fremden Terminal: Leseansicht.
      await tileOf(sessionTitles.finished).click()
      await expect($('.pane:not(.preview) .host')).toBeDisplayed()
      await pickerButtons()[0].click()
      await dragCardToEdge(2, 'right')
      await release()
      await expect($('.reading')).toBeDisplayed()
      now = await rects()
      expect(isHalf(now.reading, now.content, 'right')).toBe(true)
      expect(isHalf(now.first, now.content, 'left')).toBe(true)
    })
  })

  describe('Herkunft', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const transcriptOf = (number) =>
      join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${idOf(number)}.jsonl`)
    const tileOf = (title) => $(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const originals = new Map()

    /** Schreibt den `entrypoint` in jede Nachricht des Transkripts, wie Claude Code es tut. */
    async function startedFrom(number, entrypoint) {
      const lines = originals.get(number).trimEnd().split('\n').map((line) => {
        const entry = JSON.parse(line)
        return entry.type === 'user' || entry.type === 'assistant' ? { ...entry, entrypoint } : entry
      })
      await writeFile(transcriptOf(number), `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
    }

    before(async () => {
      for (const number of [1, 2, 3]) originals.set(number, await readFile(transcriptOf(number), 'utf8'))
      originals.set('agents', await readFile(agentsFile, 'utf8'))
    })

    afterEach(async () => {
      for (const number of [1, 2, 3]) await writeFile(transcriptOf(number), originals.get(number))
      await writeFile(agentsFile, originals.get('agents'))
    })

    it('zeigt „–“ und „Herkunft unbekannt.“, wenn das Transkript keine Herkunft nennt', async () => {
      await openProject()
      const location = tileOf(sessionTitles.review).$('.location')
      await expect(location).toHaveText('–')
      await expect(location).toHaveAttribute('title', 'Herkunft unbekannt.')
    })

    it('zeigt die Herkunft in Kachel, Kopfzeile, Session-Auswahl und Umschalter', async () => {
      await startedFrom(1, 'claude-desktop')
      await startedFrom(2, 'claude-vscode')
      await startedFrom(3, 'cli')
      // Session 3 läuft im Hintergrund: Nur so öffnet sie sich im Vollbild.
      const background = { sessionId: idOf(3), id: 'origin03', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(originals.get('agents')), background]))
      await openProject()

      // Kachel: Wort, Symbol und Tooltip.
      const tile = (title) => tileOf(title).$('.location')
      await expect(tile(sessionTitles.review)).toHaveText('App')
      await expect(tile(sessionTitles.review)).toHaveAttribute('title',
        'Herkunft: in der Claude-Desktop-App gestartet.')
      await expect(tile(sessionTitles.active)).toHaveText('VS Code')
      await expect(tile(sessionTitles.active)).toHaveAttribute('title',
        'Herkunft: in der VS-Code-Erweiterung gestartet.')
      await expect(tile(sessionTitles.finished)).toHaveText('CLI · Hintergrund')
      await expect(tile(sessionTitles.finished)).toHaveAttribute('title',
        'Herkunft: im Terminal gestartet. Läuft im Hintergrund.')
      const icons = await browser.execute((titles) => titles.map((title) => {
        const card = [...document.querySelectorAll('article')]
          .find((article) => article.querySelector('h2')?.textContent.trim() === title)
        return card?.querySelector('.location svg path')?.getAttribute('d')
      }), [sessionTitles.review, sessionTitles.active, sessionTitles.finished])
      expect(new Set(icons).size).toBe(3)
      expect(icons.every(Boolean)).toBe(true)

      // Kopfzeile im Vollbild.
      await tileOf(sessionTitles.finished).click()
      const facts = $('header.bar .facts')
      await expect(facts).toBeDisplayed()
      const origin = facts.$('span[title^="Herkunft"]')
      await expect(origin).toHaveText('CLI · Hintergrund')
      await expect(origin).toHaveAttribute('title', 'Herkunft: im Terminal gestartet. Läuft im Hintergrund.')

      // Umschalter: neben dem Modell. Die wartende Session zeigt dort ihre letzte Nachricht.
      await switchTrigger().click()
      const activeRow = switchPanel().$(`.switch-row[data-session-id="${idOf(2)}"] .row-detail`)
      await expect(activeRow).toHaveText('VS Code · claude-sonnet-5-5')
      await browser.keys(Key.Escape)
      await expect(switchPanel()).not.toBeDisplayed()

      // Session-Auswahl für die zweite Hälfte.
      await $$('button.split-session')[0].click()
      const popup = $('[role="dialog"][aria-label="Session daneben öffnen"]')
      await expect(popup).toBeDisplayed()
      const factsOf = (number) => popup.$(`[data-session="${idOf(number)}"] .facts`)
      await expect(factsOf(1)).toHaveText(expect.stringContaining('App'))
      await expect(factsOf(2)).toHaveText(expect.stringContaining('VS Code'))
      await browser.keys(Key.Escape)
      await expect(popup).not.toBeDisplayed()
    })
  })

  describe('Subagents', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const projectFolder = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
    const folder = join(projectFolder, sessionId, 'subagents')
    const transcript = join(projectFolder, `${sessionId}.jsonl`)
    const hostile = '<img src=x onerror="document.title=1">'
    const tile = () => $(`//article[.//h2[normalize-space(.)="${sessionTitles.finished}"]]`)
    const tileList = () => tile().$('.subagents')
    const fullscreenRow = () => $('.subagents.row')
    const header = () => $('header.bar')
    let agents
    let original

    const writeMeta = (id, meta) =>
      writeFile(join(folder, `agent-${id}.meta.json`), JSON.stringify(meta))

    /** Jede Zeile als „Name | Status | Farbe | Schrift“. */
    const lines = (selector) => browser.execute((wanted) =>
      Array.from(document.querySelectorAll(`${wanted} li`), (li) => {
        const state = li.querySelector('.state')
        const { color, fontStyle } = getComputedStyle(state)
        return [li.querySelector('.name').textContent, state.textContent.trim(), color, fontStyle]
          .join(' | ')
      }), selector)

    const waitForText = (element, text) =>
      expect(element()).toHaveText(expect.stringContaining(text))

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
      original = await readFile(transcript, 'utf8')
    })

    after(async () => {
      await writeFile(agentsFile, agents)
      await writeFile(transcript, original)
      await rm(join(projectFolder, sessionId), { recursive: true, force: true })
    })

    it('zeigt Name und Status in Kachel und Vollbild, live', async () => {
      // Beendete Sessions haben keine Kachel: Die Session läuft im Hintergrund.
      const running = { sessionId, id: 'demo0031', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      await expect(tileList()).toHaveText('keine Subagents')

      await mkdir(folder, { recursive: true })
      await writeMeta('a1', { agentType: 'Explore', description: 'Dateien suchen' })
      await writeMeta('a2', { agentType: 'general-purpose', name: hostile, finished: true })
      // Ohne „finished“ gilt der Subagent als laufend, solange das Transkript kein Ende nennt.
      await waitForText(tileList, 'läuft')
      expect(await lines('article .subagents')).toEqual([
        'Explore · Dateien suchen | läuft | rgb(162, 191, 255) | normal',
        `${hostile} | fertig | rgb(131, 214, 175) | normal`
      ])
      await expect(tile().$('img')).not.toBeExisting()

      // Gegenprobe: Das Eltern-Transkript nennt das Ende, meta.json nicht.
      await appendFile(transcript, `${JSON.stringify({
        type: 'queue-operation',
        operation: 'enqueue',
        timestamp: new Date().toISOString(),
        content: '<task-notification>\n<task-id>a1</task-id>\n<status>killed</status>\n' +
          '<summary>x</summary>\n</task-notification>'
      })}\n`)
      await browser.waitUntil(async () => !(await tileList().getText()).includes('läuft'))
    })

    it('verändert mit vielen Subagents weder Terminal noch seine Größe', async () => {
      await rm(folder, { recursive: true, force: true })
      await mkdir(folder, { recursive: true })
      await writeFile(transcript, original)
      const agent = { sessionId, id: 'demo0032', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
      await openProject()
      await expect(tile().$('.live .xterm-screen')).toBeExisting()
      await expect(tileList()).toHaveText('keine Subagents')

      /** Das Terminal der Kachel: seine Größe und ob es noch dasselbe Element ist. */
      const terminalState = () => browser.execute(() => {
        const host = document.querySelector('.pane .host')
        const screen = host.querySelector('.xterm-screen')
        const same = !!screen.minimapSeen
        screen.minimapSeen = true
        return { host: [host.offsetWidth, host.offsetHeight],
          screen: [screen.offsetWidth, screen.offsetHeight], same }
      })
      const liveHeight = () => browser.execute(() =>
        document.querySelector('article.has-live .live').offsetHeight)
      await browser.pause(500)
      const before = await terminalState()
      const roomBefore = await liveHeight()

      await Promise.all(Array.from({ length: 30 }, (_, n) => writeMeta(`b${n}`,
        { agentType: 'general-purpose', description: `Aufgabe ${n} ${'lang '.repeat(40)}`,
          ...(n === 29 ? {} : { finished: true }) })))
      await browser.waitUntil(async () => (await lines('article.has-live')).length === 30)
      // Die laufenden stehen oben.
      expect((await lines('article.has-live'))[0]).toContain('| läuft | rgb(162, 191, 255)')
      expect(await terminalState()).toEqual({ ...before, same: true })
      // Die Liste ist begrenzt, dem Terminal bleibt Platz.
      expect(roomBefore - await liveHeight()).toBeLessThanOrEqual(48)
      expect(await liveHeight()).toBeGreaterThan(80)
      const overflow = await browser.execute(() => {
        const card = document.querySelector('article.has-live')
        // Die Fußzeile mit Herkunft und Subagents. Ohne bekannte Herkunft fehlt `.location`.
        const footer = card.querySelector('.tile-meta').getBoundingClientRect()
        return footer.bottom - card.getBoundingClientRect().bottom
      })
      expect(overflow).toBeLessThanOrEqual(0)

      await tile().$('.live').click()
      await expect(fullscreenRow()).toBeDisplayed()
      await waitForText(header, '30 Subagents')
      expect(await lines('.subagents.row')).toHaveLength(30)
      expect(await terminalState()).toEqual({ ...before, same: true })
      const layout = await browser.execute(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        const row = box('.subagents.row')
        const pane = box('.pane:not(.preview)')
        const host = box('.pane:not(.preview) .host')
        return { rowHeight: row.height, underHeader: row.top - box('header.bar').bottom,
          terminalBelow: pane.top >= row.bottom, terminalFits: host.bottom <= pane.bottom }
      })
      expect(layout).toEqual(
        { rowHeight: 28, underHeader: 0, terminalBelow: true, terminalFits: true })

      await rm(folder, { recursive: true, force: true })
      await expect(fullscreenRow()).toHaveText('keine Subagents')
      await expect(header()).not.toHaveText(expect.stringContaining('Subagent'))
      expect(await terminalState()).toEqual({ ...before, same: true })
    })
  })

  describe('Datei suchen', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const search = () => $('dialog.file-search')
    const field = () => search().$('input')
    const hits = () => search().$$('[role="option"]')
    const firstHit = () => search().$('[role="option"][aria-selected="true"]')

    /** „Datei suchen“ im Menü. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInMenu = () => browser.electron.execute((electron, title) => {
      const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
      const item = file.submenu.items.find(({ label }) => label === 'Datei suchen …')
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle() === title)
      item.click(undefined, window)
      return item.accelerator
    }, projectName)

    /** Die markierte Zeile des Baums, wenn sie ganz im sichtbaren Teil liegt. */
    const markedRowInView = () => browser.execute(() => {
      const row = document.querySelector('[role="treeitem"][aria-selected="true"]')
      if (!row) return undefined
      const view = row.closest('[role="tree"]').parentElement.parentElement.getBoundingClientRect()
      const { top, bottom } = row.getBoundingClientRect()
      return top >= view.top && bottom <= view.bottom ? row.title : undefined
    })

    const waitForMarkedRow = (path) =>
      browser.waitUntil(async () => (await markedRowInView()) === path, {
        timeoutMsg: `„${path}“ ist im Baum nicht markiert zu sehen.`
      })

    // Die Dateien bleiben liegen. Der Testordner verschwindet nach dem Lauf.
    before(async () => {
      for (const folder of ['viele/unter', 'node_modules/paket', '.git']) {
        await mkdir(join(project, folder), { recursive: true })
      }
      await Promise.all([
        ...Array.from({ length: 150 }, (_, n) =>
          writeFile(join(project, 'viele', `eintrag-${n}.txt`), '')),
        writeFile(join(project, 'viele', 'zuletzt-ziel.txt'), 'Ziel'),
        writeFile(join(project, 'viele', 'unter', 'README.md'), '# Unten'),
        writeFile(join(project, 'node_modules', 'paket', 'tief-im-paket.js'), ''),
        writeFile(join(project, '.git', 'HEAD'), 'ref')
      ])
    })

    it('öffnet mit der Lupe, zeigt bei Enter die Datei und scrollt im Baum zu ihr', async () => {
      await openProject()
      await $('button[aria-label="Datei suchen"]').click()
      await expect(field()).toBeFocused()
      await field().setValue('zulziel')
      await expect(firstHit()).toHaveText('zuletzt-ziel.txt')
      await browser.keys(Key.Enter)
      await expect(search()).not.toBeExisting()
      await expect($('header .path')).toHaveText('viele/zuletzt-ziel.txt')
      await waitForMarkedRow('viele/zuletzt-ziel.txt')
    })

    it('graut einen versteckten Ordner und die Einträge darin aus', async () => {
      await openProject()
      await expect(explorerRow('.git')).toBeDisplayed()
      await explorerRow('.git').click()
      await expect(explorerRow('HEAD')).toBeDisplayed()
      expect(await browser.execute(() => {
        const row = (path) => document.querySelector(`[role="treeitem"][title="${path}"]`)
        const color = (element) => getComputedStyle(element).color
        const folder = row('.git')
        const file = row('.git/HEAD')
        const ordinaryFile = row('README.md')
        return {
          folder: color(folder) === color(file),
          file: color(file) !== color(ordinaryFile),
          glyph: color(file.querySelector('.file-glyph')) === color(file)
        }
      })).toEqual({ folder: true, file: true, glyph: true })
      await expect($('[role="tree"]')).toBeFocused()
      await browser.keys(Key.ArrowRight)
      await browser.keys(Key.Enter)
      await expect($('header .path')).toHaveText('.git/HEAD')
      await $('button[aria-label="Alle zuklappen"]').click()
      await expect(explorerRow('HEAD')).not.toBeExisting()
    })

    it('findet auch in .git und node_modules und zeigt den Pfad nur bei gleichen Namen', async () => {
      await openProject()
      expect(await chooseInMenu()).toBe(isWindows ? 'Ctrl+P' : 'Cmd+P')
      await field().setValue('tiefimpaket')
      await expect(firstHit()).toHaveText('tief-im-paket.js')
      await field().setValue('HEAD')
      await expect(firstHit()).toHaveText('HEAD')
      await field().setValue('readme')
      await expect(hits()).toBeElementsArrayOfSize(2)
      const texts = []
      for (const hit of await hits()) texts.push((await hit.getText()).replace(/\s+/g, ' '))
      expect(texts).toEqual(['README.md ./', 'README.md viele/unter'])
      // Pfeil und Enter wählen den zweiten Treffer.
      await browser.keys(Key.ArrowDown)
      await browser.keys(Key.Enter)
      await expect($('header .path')).toHaveText('viele/unter/README.md')
      await waitForMarkedRow('viele/unter/README.md')
      // Der Inhalt der Dateien zählt nicht.
      await chooseInMenu()
      await field().setValue('Beispielprojekt')
      await expect(search()).toHaveText(expect.stringContaining('Keine Datei passt.'))
    })

    it('schließt mit Esc nur die Suche', async () => {
      await openProject()
      await explorerRow('README.md').click()
      await expect($('h1=README.md')).toBeDisplayed()
      await chooseInMenu()
      await expect(field()).toBeFocused()
      // Auch ein Klick auf den Hinweis nimmt dem Feld nicht den Fokus.
      await search().$('.search-footer').click()
      await expect(field()).toBeFocused()
      await browser.keys(Key.Escape)
      await expect(search()).not.toBeExisting()
      await expect($('h1=README.md')).toBeDisplayed()
      await browser.keys(Key.Escape)
      await expect($('h1=README.md')).not.toBeExisting()
    })

    it('öffnet sich nicht über einem Dialog', async () => {
      await openProject()
      await browser.action('key').down(Key.Alt).perform(true)
      try {
        await $('button*=Neue Session').click()
      } finally {
        await browser.action('key').up(Key.Alt).perform()
      }
      await expect($('dialog[open] h1')).toHaveText('Neue Session')
      await chooseInMenu()
      // Dass nichts geschieht, lässt sich nur abwarten.
      await browser.pause(500)
      await expect(search()).not.toBeExisting()
      await browser.keys(Key.Escape)
    })

    it('hält die Markierung in der Trefferliste sichtbar', async () => {
      const selectedInView = () => browser.execute(() => {
        const view = document.querySelector('dialog.file-search .results').getBoundingClientRect()
        const { top, bottom } = document
          .querySelector('dialog.file-search [aria-selected="true"]').getBoundingClientRect()
        return top >= view.top - 1 && bottom <= view.bottom + 1
      })
      await openProject()
      await chooseInMenu()
      await field().setValue('eintrag')
      await expect(firstHit()).toHaveText('eintrag-0.txt')
      // Einmal nach oben ist der letzte Treffer.
      await browser.keys(Key.ArrowUp)
      await browser.waitUntil(selectedInView)
      // Eine neue Eingabe markiert wieder den ersten.
      await browser.keys('.')
      await expect(firstHit()).toHaveText('eintrag-0.txt')
      await browser.waitUntil(selectedInView)
      await browser.keys(Key.Escape)
    })

    it('liegt über dem Terminal, das Esc erst nach dem Schließen wieder bekommt', async () => {
      const agents = await readFile(agentsFile, 'utf8')
      const received = () => readFile(join(root, 'eingabe-demo0035'), 'utf8')
      const focusedClass = () => browser.execute(() => document.activeElement.className)
      try {
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), {
          sessionId: '00000000-0000-4000-8000-000000000003',
          id: 'demo0035',
          kind: 'background',
          status: 'idle',
          cwd: project,
          startedAt: Date.now()
        }]))
        await openProject()
        await expect($('article.has-live')).toBeDisplayed()
        await browser.waitUntil(() => received().then(() => true, () => false))
        await $('article.has-live').click()
        await browser.waitUntil(async () => (await focusedClass()) === 'xterm-helper-textarea')

        await chooseInMenu()
        await expect(field()).toBeFocused()
        await browser.keys('nav')
        await expect(firstHit()).toHaveText('navigation.ts')
        await browser.keys(Key.Escape)
        await expect(search()).not.toBeExisting()
        await browser.waitUntil(async () => (await focusedClass()) === 'xterm-helper-textarea')
        await browser.pause(300)
        expect(await received()).toBe('')

        await browser.keys(Key.Escape)
        await browser.waitUntil(async () => (await received()) !== '')
        expect(await received()).toBe('\x1b')
        await expect($('.pane:not(.preview)')).toBeDisplayed()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })
  })

  describe('Umbenennen', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'),
      `${sessionId}.jsonl`)
    const tileOf = (title) => $(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const pencilOf = (title) => tileOf(title).$('.rename')
    const nameField = () => $('.rename-dialog input')
    const received = () => readFile(join(root, 'eingabe-umbenennen'), 'utf8')
    let agents
    let history

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
      history = await readFile(transcript, 'utf8')
    })

    afterEach(async () => {
      await writeFile(agentsFile, agents)
      await writeFile(transcript, history)
    })

    async function enterName(name) {
      await expect(nameField()).toBeFocused()
      // Der alte Titel ist markiert. Tippen ersetzt ihn.
      await browser.keys(name)
      await browser.keys(Key.Enter)
      await expect($('.rename-dialog')).not.toExist()
    }

    it('sperrt ✎ bei einer Session im Terminal mit Hinweis', async () => {
      await openProject()
      const pencil = pencilOf(sessionTitles.review)
      await expect(pencil).toHaveAttribute('title', 'Im Terminal /rename tippen.')
      await expect(pencil).toHaveAttribute('aria-disabled', 'true')
      await pencil.click()
      // Dass nichts geschieht, lässt sich nur abwarten.
      await browser.pause(500)
      // Weder der Dialog noch die Session darunter geht auf.
      await expect($('.rename-dialog')).not.toExist()
      await expect($(environmentReady)).toBeDisplayed()
    })

    it('zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎', async () => {
      await openProject()
      // Das native Menü lässt sich nicht bedienen: Der Hauptprozess merkt es sich.
      await browser.electron.execute((electron) => {
        globalThis.minimapPopup ??= electron.Menu.prototype.popup
        electron.Menu.prototype.popup = function () { globalThis.minimapMenu = this }
      })
      const menuOf = async (title) => {
        await browser.electron.execute(() => { globalThis.minimapMenu = undefined })
        await tileOf(title).click({ button: 'right' })
        await browser.waitUntil(() => browser.electron.execute(() => !!globalThis.minimapMenu))
        return browser.electron.execute(() =>
          globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled]))
      }
      try {
        expect(await menuOf(sessionTitles.review))
          .toContainEqual(['Umbenennen: Im Terminal /rename tippen.', false])
      } finally {
        await browser.electron.execute((electron) => {
          electron.Menu.prototype.popup = globalThis.minimapPopup
        })
      }
    })

    it('schreibt den Titel einer beendeten Session über das Agent SDK', async () => {
      await openProject()
      // Sie steht in der Liste „Beendet“. Erst die Abfrage sagt, dass sie nirgends läuft.
      await endedButton().click()
      const pencil = $(`//li[.//button[text()="${sessionTitles.finished}"]]//button[contains(@class, "rename")]`)
      await expect(pencil).toHaveAttribute('aria-disabled', 'false')
      await pencil.click()
      await expect(nameField()).toHaveValue(sessionTitles.finished)
      await enterName('Startseite fertig')
      await expect($('button=Startseite fertig')).toBeDisplayed()
      expect(await readFile(transcript, 'utf8'))
        .toContain('"customTitle":"Startseite fertig"')
    })

    it('tippt /rename in das Terminal der App, aus Kopfzeile und Kachel', async () => {
      const label = 'Startseite entwerfen'
      await writeFile(join(root, 'eingabeumbenennen.json'),
        JSON.stringify([join(root, 'eingabe-umbenennen'), transcript, agentsFile, label]))
      const agent = { sessionId, id: 'eingabeumbenennen', name: label, kind: 'background',
        status: 'idle', cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
      await openProject()
      await tileOf(sessionTitles.finished).$('.live').click()
      const pencil = $('header .rename')
      // *frei* gilt erst nach fünf Sekunden.
      await expect(pencil).toHaveAttribute('aria-disabled', 'false', { wait: 15_000 })
      await pencil.click()
      await enterName('Aus der Kopfzeile')
      await expect($('h1=Aus der Kopfzeile')).toBeDisplayed()
      expect(await received()).toBe('/rename Aus der Kopfzeile\r')

      await backToGrid().click()
      await expect(pencilOf('Aus der Kopfzeile'))
        .toHaveAttribute('aria-disabled', 'false', { wait: 15_000 })
      await pencilOf('Aus der Kopfzeile').click()
      await enterName('Aus der Kachel')
      await expect(sessionHeading('Aus der Kachel')).toBeDisplayed()
      expect(await received())
        .toBe('/rename Aus der Kopfzeile\r/rename Aus der Kachel\r')
    })
  })

  describe('Ordner öffnen und wechseln', () => {
    const otherName = 'Suedlicht'
    const other = join(process.env.MINIMAP_E2E_ROOT, otherName)
    const missing = join(process.env.MINIMAP_E2E_ROOT, 'gibt-es-nicht')
    const cannotOpen = 'Dieser Ordner lässt sich nicht öffnen.'

    before(() => mkdir(other, { recursive: true }))

    /** Je Meldung ihr Text und ob sie an einem Fenster hängt. */
    const messages = (mock) => mock.mock.calls.map((call) =>
      ({ message: call.at(-1).message, overWindow: call.length === 2 })
    )

    // Dass nichts geschieht, lässt sich nur abwarten. Bis dahin ist die Wahl
    // auch verarbeitet, und der nächste Klick öffnet die Auswahl wieder.
    const settle = () => browser.pause(500)

    it('öffnet nach der Ordnerwahl die Umgebung und schließt die Startseite', async () => {
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, project)
        await openFolder().click()
        await switchToProjectWindow()
        await message.update()
        expect(message.mock.calls).toEqual([])
      })
    })

    it('lässt die Startseite bei Abbruch und Fehler offen', async () => {
      await withDialogs(async ({ choose, message }) => {
        await openFolder().click()
        await waitForCalls(choose, 1)
        await settle()
        await expectWindows(startTitle)

        await pick(choose, missing)
        await openFolder().click()
        await waitForCalls(message, 1)
        expect(messages(message)).toEqual([{ message: cannotOpen, overWindow: true }])
        await expectWindows(startTitle)
        await expect($('h1=Startseite')).toBeDisplayed()
      })
    })

    it('wechselt den Ordner ohne Rückfrage und schließt das alte Fenster', async () => {
      const first = await openProject()
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        await switchToNewWindow([first, startWindow], environmentReady)
        await expectWindows(otherName)
        await message.update()
        expect(message.mock.calls).toEqual([])
      })
    })

    it('behält das Fenster bei Abbruch, Fehler und demselben Ordner', async () => {
      const first = await openProject()
      await withDialogs(async ({ choose, message }) => {
        await switchFolder().click()
        await waitForCalls(choose, 1)
        await settle()
        expect(await browser.getWindowHandles()).toEqual([first])

        await pick(choose, project)
        await switchFolder().click()
        await waitForCalls(choose, 2)
        await settle()
        expect(await browser.getWindowHandles()).toEqual([first])
        await message.update()
        expect(message.mock.calls).toEqual([])

        await pick(choose, missing)
        await switchFolder().click()
        await waitForCalls(message, 1)
        expect(messages(message)).toEqual([{ message: cannotOpen, overWindow: true }])
        expect(await browser.getWindowHandles()).toEqual([first])
        await expectWindows(projectName)
      })
    })

    it('holt eine offene Umgebung nach vorn und schließt das Herkunftsfenster', async () => {
      const first = await openProject()
      startWindow = await showStartPage()
      await withDialogs(async ({ choose }) => {
        await pick(choose, other)
        await openFolder().click()
        // Über die Startseite bleibt die erste Umgebung offen.
        await switchToNewWindow([first, startWindow], environmentReady)
        await expectWindows(projectName, otherName)

        await pick(choose, project)
        const expectFocused = await watchFocus(projectName)
        await switchFolder().click()
        await expectFocused()
        await expectWindows(projectName)
      })
      await browser.switchToWindow(first)
      expect(await browser.getWindowHandles()).toEqual([first])
    })

    it('öffnet auch bei schnellen Doppelklicks nur ein Fenster', async () => {
      await browser.execute((path) => {
        void window.minimap.openEnvironment(path)
        void window.minimap.openEnvironment(path)
      }, project)
      const first = await switchToProjectWindow()

      await withDialogs(async ({ choose }) => {
        // Die Auswahl bleibt kurz offen, wie beim echten Dialog.
        await choose.mockImplementation(async () => {
          await new Promise((done) => setTimeout(done, 500))
          return { canceled: true, filePaths: [] }
        })
        await browser.execute(() => {
          void window.minimap.chooseEnvironment()
          void window.minimap.chooseEnvironment()
        })
        // Länger als der Dialog offen ist: Ein zweiter wäre bis dahin gezählt.
        await browser.pause(1000)
        await choose.update()
        expect(choose.mock.calls.length).toBe(1)
        // Danach geht die Auswahl wieder auf.
        await switchFolder().click()
        await waitForCalls(choose, 2)
      })
      expect(await browser.getWindowHandles()).toEqual([first])
    })

    it('zeigt unter macOS die Startseite nach der letzten Umgebung erst auf Verlangen', async function () {
      if (process.platform !== 'darwin') this.skip()
      await openProject()
      await browser.electron.execute((electron) => {
        for (const window of electron.BrowserWindow.getAllWindows()) window.close()
      })
      await expectWindows()
      // Dass nichts geschieht, lässt sich nur abwarten.
      await browser.pause(500)
      await expectWindows()
      // So meldet macOS den Klick auf das Symbol im Dock.
      await browser.electron.execute((electron) => electron.app.emit('activate'))
      await expectWindows(startTitle)
      startWindow = await switchToNewWindow([], 'h1=Startseite')
    })
  })
})
