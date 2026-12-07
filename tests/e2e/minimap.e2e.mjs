import { $, $$, browser, expect } from '@wdio/globals'
import { Key } from 'webdriverio'
import { access, appendFile, chmod, mkdir, readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { tryFileSymlink } from '../file-symlink.ts'
import { canvasPlan, lastReply, liveFilename, projectName, sessionTitles } from './fixtures.mjs'

/** Ein einfarbiges PNG für Bilder an Bugs (workflow-board/42). */
function solidPng(width, height, [r, g, b]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (bytes) => {
    let c = 0xffffffff
    for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const sum = Buffer.alloc(4)
    sum.writeUInt32BE(crc(body))
    return Buffer.concat([length, body, sum])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, () => [r, g, b]).flat())])
  const pixels = deflateSync(Buffer.concat(Array.from({ length: height }, () => row)))
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', pixels), chunk('IEND', Buffer.alloc(0))])
}

const project = join(process.env.MINIMAP_E2E_ROOT, projectName)
const projectCard = () => $(`button*=${projectName}`)
const explorerRow = (name) => $(`[role="treeitem"]*=${name}`)
const sessionHeading = (title) => $(`h2=${title}`)
const backToGrid = () => $('main button.back')
/** Lage und Größe von Kopfzeile und Terminal-Rahmen der Session im Vollbild. */
const rectsOfSession = () => browser.execute(() =>
  ['.fullscreen:not(.hidden) .bar', '.fullscreen:not(.hidden) .terminal-frame'].map((selector) => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
    return { selector, x, y, width, height }
  }))
const switchTrigger = () => $('.context-top .switch-trigger')
/** Der Live-Bereich des Fensters (T17). Versteckt, deshalb über textContent. */
const liveText = () => browser.execute(() => document.querySelector('#live-region')?.textContent ?? '')
const expectLive = (text) => browser.waitUntil(async () => (await liveText()) === text,
  { timeoutMsg: `Live-Bereich sagt nicht „${text}“` })
/** Wie oft ein Text in allen Live-Bereichen der Seite steht. */
const timesAnnounced = (text) => browser.execute((wanted) =>
  [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live]')]
    .reduce((count, region) => count + ((region.textContent ?? '').split(wanted).length - 1), 0), text)
/** Ein Eintrag der Listen „Beendet“ und „Archiv“; sein Knopf trägt Name, Datum und letzte Nachricht. */
const listEntry = (title) => $(`//li[.//span[contains(@class, "name") and normalize-space(.)="${title}"]]`)
const switchPanel = () => $('.context-top .switch-panel')
const endedButton = () => $('button*=Beendet (')
const switchFolder = () => $('button=Ordner wechseln')
const openFolder = () => $('button*=Ordner öffnen')
const startTitle = 'Minimap'
const isWindows = process.platform === 'win32'
const isMac = process.platform === 'darwin'
/** „Im Finder zeigen“ heißt je System anders. */
const showInFolder = isWindows ? 'Im Datei-Explorer zeigen' : isMac ? 'Im Finder zeigen' : 'Im Dateimanager zeigen'

/**
 * Sperrt das Schreiben eines Tickets und gibt das Entsperren zurück. Minimap ersetzt
 * die Datei über eine temporäre Datei im selben Ordner. Unter Linux und macOS
 * verhindert das ein schreibgeschützter Ordner; unter Windows greift `chmod` an
 * Ordnern nicht, dort scheitert das Ersetzen an der schreibgeschützten Datei.
 */
async function lockTicket(file) {
  const target = isWindows ? file : dirname(file)
  await chmod(target, isWindows ? 0o444 : 0o555)
  return () => chmod(target, isWindows ? 0o666 : 0o755)
}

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

/**
 * Die offenen Fenster, aus dem Hauptprozess: Startseite „Minimap“, sonst der
 * Name der Umgebung, ohne „(2) “ davor und „ – Minimap“ dahinter.
 */
const windowTitles = () => browser.electron.execute((electron) =>
  electron.BrowserWindow.getAllWindows().map((window) => window.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '')).sort()
)
/** Der ganze Titel des Fensters dieser Umgebung. */
const fullTitle = (name) => browser.electron.execute((electron, wanted) =>
  electron.BrowserWindow.getAllWindows().map((window) => window.getTitle())
    .find((title) => title.replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === wanted), name)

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
    const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === wanted)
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

// Die Zähler fehlen ohne Sessions (Feinschliff 10). „Beendet (n)“ steht, sobald die Liste geladen ist.
const environmentReady = 'button*=Beendet ('

/** Datei → Startseite. Der Menüeintrag wirkt auch, wenn ein anderes Fenster vorn ist. */
async function showStartPage() {
  const known = await browser.getWindowHandles()
  await browser.electron.execute((electron) => {
    const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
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

const diagnosticsReady = (action) => browser.electron.execute((electron, id) =>
  electron.Menu.getApplicationMenu().getMenuItemById(id).enabled, action)

async function recordDiagnostics() {
  const directory = await browser.electron.execute((electron) => {
    electron.Menu.getApplicationMenu().getMenuItemById('diagnostics-start').click()
    return electron.app.getPath('userData')
  })
  await browser.waitUntil(() => diagnosticsReady('diagnostics-stop'))
  return directory
}

async function saveDiagnostics(directory) {
  await browser.electron.execute((electron) => electron.Menu.getApplicationMenu().getMenuItemById('diagnostics-stop').click())
  await browser.waitUntil(() => diagnosticsReady('diagnostics-start'))
  const root = join(directory, 'diagnostics')
  const folders = (await readdir(root, { withFileTypes: true })).filter((item) => item.isDirectory())
  const trace = join(root, folders.map((item) => item.name).sort().at(-1))
  const events = (await readFile(join(trace, 'operations.jsonl'), 'utf8')).trim().split('\n').map(line => JSON.parse(line))
  return { trace, events }
}

/** Bilder für ein Ticket unter `.scratch`, nur mit MINIMAP_E2E_ASSETS. */
async function assetShot(name) {
  const directory = process.env.MINIMAP_E2E_ASSETS
  if (!directory) return
  await mkdir(directory, { recursive: true })
  await capture(name, directory)
}

async function capture(name, directory = process.env.MINIMAP_E2E_SCREENSHOTS) {
  if (!directory) return
  await browser.sendCommand('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  })
  // Im Bild ein neutraler Pfad statt des Testordners unter %TEMP% mit dem Namen des Nutzers (Nachlauf 02).
  const shownPath = await browser.execute(() => {
    const path = document.querySelector('.statusbar span')
    if (!path) return null
    const real = path.textContent
    path.textContent = navigator.userAgent.includes('Windows') ? 'C:\\Projekte\\Nordlicht' : '/Projekte/Nordlicht'
    return real
  })
  try {
    await browser.execute(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    })
    await browser.saveScreenshot(join(directory, `${name}.png`))
  } finally {
    await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
    if (shownPath !== null) {
      await browser.execute((real) => {
        const path = document.querySelector('.statusbar span')
        if (path) path.textContent = real
      }, shownPath)
    }
  }
}

// Der erste Fall des Laufs: Das Testprofil beginnt ohne `claude` (fixtures.mjs).
// Später ginge es nicht mehr, denn eine gelungene Prüfung gilt bis zum Ende der App.
describe('Erster Start ohne claude', () => {
  it('zeigt den Befehl zum Kopieren, nennt PowerShell unter Windows und prüft erneut', async () => {
    const flag = join(process.env.MINIMAP_E2E_ROOT, 'claude-fehlt')
    try {
      await expect($('h1=Minimap kann noch nicht starten')).toBeDisplayed()
      // Unter Windows gehört der Befehl in PowerShell (U18).
      const shell = isWindows ? 'in PowerShell' : 'im Terminal'
      await expect($('.hint')).toHaveText(expect.stringContaining(`Installieren mit diesem Befehl ${shell}:`))
      await expect($('.hint')).toHaveText(expect.stringContaining(isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'))
      await expect($('.hint').$('a=Hilfe zur Installation')).toHaveAttribute('href', 'https://code.claude.com/docs/en/setup')
      await browser.electron.execute((electron) => electron.clipboard.writeText(''))
      await $('.hint').$('button=Kopieren').click()
      await expect($('.hint').$('button=Kopiert')).toBeDisplayed()
      await browser.waitUntil(async () =>
        (await browser.electron.execute((electron) => electron.clipboard.readText())) ===
          (isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'),
      { timeoutMsg: 'Der Befehl kam nicht in die Zwischenablage.' })
      await assetShot('claude-fehlt')
    } finally {
      await rm(flag, { force: true })
    }
    await $('button=Erneut prüfen').click()
    await expect($('h1=Startseite')).toBeDisplayed()
  })
})

describe('Minimap mit dem Beispielprojekt Nordlicht', () => {
  let startWindow
  /** Die Liste der Sessions, wie die Vorlage sie anlegt. */
  let seededAgents

  before(async () => {
    seededAgents = await readFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), 'utf8')
    // Lief der Fall „Erster Start ohne claude“ nicht, etwa mit `it.only`, steht noch dessen Seite da.
    await rm(join(process.env.MINIMAP_E2E_ROOT, 'claude-fehlt'), { force: true })
    const retry = $('button=Erneut prüfen')
    if (await retry.isExisting()) await retry.click()
    await expect($('h1=Startseite')).toBeDisplayed()
    startWindow = await browser.getWindowHandle()
  })

  async function findStartWindow() {
    for (const handle of await browser.getWindowHandles()) {
      await browser.switchToWindow(handle)
      if (await $('h1=Startseite').isExisting().catch(() => false)) return handle
    }
    throw new Error('Das Fenster mit der Startseite fehlt.')
  }

  // Jeder Fall beginnt mit der Startseite als einzigem Fenster und den Sessions der Vorlage.
  afterEach(async () => {
    // Bricht Mocha einen Fall wegen der Zeit ab, läuft dessen `finally` nicht mehr rechtzeitig:
    // Seine Sessions blieben sonst in der Liste, und die Fälle danach griffen deren Kacheln.
    await writeFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), seededAgents)
    if (!(await windowTitles()).includes(startTitle)) await showStartPage()
    // Nach einem Abbruch mitten im Fall kann `startWindow` veraltet sein.
    startWindow = await findStartWindow()
    let stuck = false
    for (const handle of await browser.getWindowHandles()) {
      if (handle === startWindow) continue
      try {
        await browser.switchToWindow(handle)
        await browser.closeWindow()
      } catch {
        // Ein Fenster, dessen Oberfläche abstürzte, kann der Treiber nicht mehr bedienen (Feinschliff 19).
        stuck = true
      }
    }
    if (stuck) {
      await browser.electron.execute((electron, start) => electron.BrowserWindow.getAllWindows()
        .filter((window) => window.getTitle() !== start).forEach((window) => window.close()), startTitle)
      await expectWindows(startTitle)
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
        error.message === 'Cannot find context with specified id' ||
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
    // Erster Start: Logo und zwei Sätze, was Minimap tut und was als Nächstes (L8, U4).
    await expect($('.start .logo')).toBeDisplayed()
    await expect($('.start .intro')).toHaveText(
      'Minimap zeigt alle Sessions von Claude Code in einem Ordner. Öffne einen Ordner, um zu beginnen.')
    await assetShot('startseite')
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
    const tree = () => $('#environment-explorer [role="tree"]')
    const preview = () => $('.file-preview [aria-label="Inhalt der Datei"]')
    try {
      await toggle().click()
      // Der Fokus steht gleich im Baum: Pfeiltasten und Tippen wirken sofort (dateien/23).
      await expect(tree()).toBeFocused()
      await browser.execute(() => document.querySelector('.new-session').focus())
      // Der Rest des Fensters ist `inert`: Der Fokus bleibt im Baum.
      await expect(tree()).toBeFocused()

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
      const archive = () => $('button*=Archiv (')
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
    // Je Eintrag Datum und eine Zeile der letzten Nachricht (Feinschliff 16, U13).
    const entry = listEntry(sessionTitles.finished)
    await expect(entry.$('time')).toHaveText(expect.stringMatching(/\d/))
    await expect(entry.$('.last-message')).toHaveText(lastReply)
    await entry.$('button.title').click()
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
    // Mit Zahl; ein Eintrag öffnet die Leseansicht (U13).
    await $('button=Archiv (1)').click()
    await expect($('h1=Archiv')).toBeDisplayed()
    await listEntry(sessionTitles.archived).$('button.title').click()
    await expect($(`h1=${sessionTitles.archived}`)).toBeDisplayed()
    await expect($('[aria-label="Verlauf"]')).toHaveText(expect.stringContaining('Die Skizze hält die Ansichten'))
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
      await listEntry(sessionTitles.finished).$('button.title').click()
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
      // Die wartende Session steht schon als Chip daneben: Die Zahl am Knopf wiederholt sie nicht (app-rahmen/21, F24).
      await expect(switchTrigger()).not.toHaveText(expect.stringContaining('braucht dich'))
      await expect(switchTrigger()).toHaveAttribute('aria-label', expect.stringContaining('1 braucht dich'))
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
      await expect(listEntry(sessionTitles.finished)).toBeDisplayed()
      await expect($(`*=${sessionTitles.archived}`)).not.toBeExisting()

      // Scheitert das Fortsetzen, bleibt der Eintrag samt Meldung.
      await $('button=Fortsetzen').click()
      await expect($('[role="alert"]')).toHaveText(expect.stringContaining('Fortsetzen nicht möglich'))
      await expect(listEntry(sessionTitles.finished)).toBeDisplayed()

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

  it('springt im Baum per Tippen, hat „Ordner wechseln“ unten und den Hinweis aufs Ziehen bis zum ersten Ziehen (dateien/23)', async () => {
    // Der Hinweis gilt, bis zum ersten Mal etwas aus dem Baum gezogen wurde: für den Fall frisch.
    await browser.execute(() => localStorage.removeItem('minimap.explorer.drag-hint-seen'))
    await openProject()
    const footer = () => $('#environment-explorer .explorer-footer')
    const hint = () => footer().$('.drag-hint')
    await expect(footer().$('button.switch-folder')).toHaveText('Ordner wechseln')
    await expect(hint()).toHaveText('Dateien in eine offene Session oder ein Ticket ziehen.')
    // Von oben nach unten: Suche, Wurzel, Baum, dann die Fußleiste mit „Ordner wechseln“.
    const order = await browser.execute(() => {
      const top = (selector) => document.querySelector(selector).getBoundingClientRect().top
      return [top('#environment-explorer .search-trigger'), top('#environment-explorer .environment-name'),
        top('#environment-explorer [role="tree"]'), top('#environment-explorer .explorer-footer')]
    })
    expect([...order].sort((a, b) => a - b)).toEqual(order)

    // Tippen springt zum ersten Eintrag mit diesem Anfang; nach einer Pause beginnt ein neues Wort.
    const cursor = () => browser.execute(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const expectCursor = (path) => browser.waitUntil(async () => (await cursor()) === path,
      { timeoutMsg: `Der Cursor steht nicht auf ${path}.` })
    await browser.execute(() => document.querySelector('#environment-explorer [role="tree"]').focus())
    await browser.keys('p')
    await expectCursor('plan.canvas')
    await browser.pause(800)
    await browser.keys(['r', 'e'])
    await expectCursor('README.md')
    await browser.pause(800)
    await browser.keys('s')
    await expectCursor('src')
    // Bild auf und ab: eine Seite weiter, hier bis an den Rand des kurzen Baums.
    const [firstRow, lastRow] = await browser.execute(() => {
      const rows = [...document.querySelectorAll('#environment-explorer [role="treeitem"]')].map((row) => row.title.split('\n')[0])
      return [rows[0], rows.at(-1)]
    })
    await browser.keys(Key.PageUp)
    await expectCursor(firstRow)
    await browser.keys(Key.PageDown)
    await expectCursor(lastRow)

    // Das erste Ziehen aus dem Baum: Der Hinweis geht und bleibt weg.
    await explorerRow('README.md').dragAndDrop($('.new-session'))
    await expect(hint()).not.toBeExisting()
    expect(await browser.execute(() => localStorage.getItem('minimap.explorer.drag-hint-seen'))).not.toBeNull()
    await expect(footer().$('button.switch-folder')).toBeDisplayed()
  })

  it('löscht über „Löschen …“ im Menü und eine Mehrfachauswahl mit Entf in den Papierkorb (dateien/24)', async () => {
    const names = ['loeschen-1.md', 'loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md', 'loeschen-5.txt']
    for (const name of names) await writeFile(join(project, name), `# ${name}\n`)
    const row = (name) => $(`#environment-explorer [role="treeitem"][title="${name}"]`)
    const dialog = () => $('dialog.ask-dialog')
    const exists = (name) => access(join(project, name)).then(() => true, () => false)
    const cursor = () => browser.execute(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const selectedRows = () => browser.execute(() =>
      [...document.querySelectorAll('#environment-explorer [role="treeitem"][aria-selected="true"]')].map((item) => item.title.split('\n')[0]))
    /** Klick mit gedrückter Taste, wie ihn das System schickt. */
    const clickWith = async (key, element) => {
      const target = await element
      await browser.actions([
        browser.action('key').down(key).pause(10).pause(10).pause(10).up(key),
        browser.action('pointer').pause(10).move({ origin: target }).down().up().pause(10)
      ])
    }
    const deleteKeys = isMac ? [Key.Command, Key.Backspace] : [Key.Delete]
    try {
      await openProject()
      await expect(row('loeschen-4.md')).toBeDisplayed()

      // Ein Eintrag über das Menü: Rückfrage nennt ihn und den Papierkorb.
      const items = await menuOf(row('loeschen-1.md'))
      expect(items).toContainEqual(['Löschen …', true])
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeDisplayed()
      await expect(dialog().$('h1')).toHaveText('„loeschen-1.md“ in den Papierkorb verschieben?')
      await expect(dialog().$('#ask-detail')).toHaveText(expect.stringContaining('Papierkorb'))
      // Esc löscht nichts.
      await browser.keys(Key.Escape)
      await expect(dialog()).not.toExist()
      expect(await exists('loeschen-1.md')).toBe(true)

      await menuOf(row('loeschen-1.md'))
      await chooseInEntryMenu('Löschen …')
      await dialog().$('button=Löschen').click()
      await expect(row('loeschen-1.md')).not.toExist()
      expect(await exists('loeschen-1.md')).toBe(false)
      await browser.waitUntil(async () => (await cursor()) === 'loeschen-2.md',
        { timeoutMsg: 'Der Fokus ging nicht auf den nächsten Eintrag.' })

      // Zwei per Mehrfachauswahl: Die erste ist offen, die Rückfrage nennt sie, ihre Vorschau schließt.
      await row('loeschen-2.md').click()
      await expect($('.file-preview')).toBeDisplayed()
      // Umschalt-Klick wählt einen Bereich, Esc hebt die Auswahl auf.
      await clickWith(Key.Shift, row('loeschen-4.md'))
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md'])
      await browser.keys(Key.Escape)
      await browser.waitUntil(async () => (await selectedRows()).join() === 'loeschen-2.md')
      await row('loeschen-2.md').click()
      // Umschalt+Pfeil erweitert per Tastatur, Strg/Cmd-Klick schaltet einzelne um.
      await browser.keys([Key.Shift, Key.ArrowDown])
      await browser.waitUntil(async () =>
        (await selectedRows()).join() === 'loeschen-2.md,loeschen-3.md', { timeoutMsg: 'Umschalt+Pfeil wählte nicht.' })
      const toggleKey = isMac ? Key.Command : Key.Ctrl
      await clickWith(toggleKey, row('loeschen-4.md'))
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md'])
      await clickWith(toggleKey, row('loeschen-4.md'))
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md'])
      await browser.keys(deleteKeys)
      await expect(dialog()).toBeDisplayed()
      await expect(dialog().$('h1')).toHaveText('2 Einträge in den Papierkorb verschieben?')
      await expect(dialog().$('#ask-detail')).toHaveText(expect.stringContaining('Offen in Minimap'))
      await dialog().$('button=Löschen').click()
      await expect(row('loeschen-2.md')).not.toExist()
      await expect(row('loeschen-3.md')).not.toExist()
      expect(await exists('loeschen-2.md')).toBe(false)
      expect(await exists('loeschen-3.md')).toBe(false)
      await expect($('.file-preview')).not.toExist()
      expect(await exists('loeschen-4.md')).toBe(true)
      expect(await selectedRows()).not.toContain('loeschen-4.md')
      await browser.waitUntil(async () => (await cursor()) === 'loeschen-4.md')

      // Ungespeicherte Änderungen: eigener Knopf, und die Rückfrage sagt, dass sie verloren gehen.
      await row('loeschen-5.txt').click()
      await expect($('.file-preview [aria-label="Text der Datei"]')).toBeDisplayed()
      await browser.execute(() => {
        const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await browser.keys('ungespeichert')
      await expect($('.file-preview .dirty')).toBeDisplayed()
      await menuOf(row('loeschen-5.txt'))
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeDisplayed()
      await expect(dialog().$('#ask-detail')).toHaveText(expect.stringContaining('Ungespeicherte Änderungen gehen verloren: loeschen-5.txt'))
      // Vorgewählt ist hier „Abbrechen“: Enter löscht nicht gleich.
      await expect(dialog().$('button=Abbrechen')).toBeFocused()
      await dialog().$('button=Trotzdem löschen').click()
      await expect(dialog()).not.toExist()
      await expect(row('loeschen-5.txt')).not.toExist()
      await expect($('.file-preview')).not.toExist()
      expect(await exists('loeschen-5.txt')).toBe(false)
    } finally {
      for (const name of names) await rm(join(project, name), { force: true })
      await restoreMenus()
    }
  })

  it('löscht einen aufgeklappten Ordner mit offener Datei, fragt ohne Papierkorb eigens und warnt vor .minimap (dateien/24)', async () => {
    const folder = join(project, 'loesch-ordner')
    const single = join(project, 'ohne-papierkorb.txt')
    const settings = join(project, '.minimap')
    const board = join(project, 'loesch.canvas')
    await writeFile(board, canvasPlan)
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'datei.txt'), 'offen\n')
    await writeFile(single, 'bleibt?\n')
    await mkdir(settings, { recursive: true })
    await writeFile(join(settings, 'test.json'), '{}\n')
    const row = (path) => $(`#environment-explorer [role="treeitem"][title^="${path}"]`)
    const dialog = () => $('dialog.ask-dialog')
    const exists = (path) => access(path).then(() => true, () => false)
    const deleteVia = async (path) => {
      await menuOf(row(path))
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeDisplayed()
    }
    let trash
    try {
      await openProject()
      // Ein aufgeklappter Ordner, eine Datei darin offen: eine Rückfrage, die sie nennt, keine zweite.
      await row('loesch-ordner').click()
      await row('loesch-ordner/datei.txt').click()
      await expect($('.file-preview')).toBeDisplayed()
      await deleteVia('loesch-ordner')
      await expect(dialog().$('h1')).toHaveText('„loesch-ordner“ in den Papierkorb verschieben?')
      await expect(dialog().$('#ask-detail')).toHaveText(expect.stringContaining('loesch-ordner/datei.txt'))
      await dialog().$('button=Löschen').click()
      await expect(row('loesch-ordner')).not.toExist()
      await expect(dialog()).not.toExist()
      await expect($('.file-preview')).not.toExist()
      expect(await exists(folder)).toBe(false)

      // Eine Canvas mit offenem Textfeld hat Ungeschriebenes: „Trotzdem löschen“, und sie schreibt sich nicht neu.
      await row('loesch.canvas').click()
      await expect($('.canvas-view .vue-flow__pane')).toBeDisplayed()
      const free = await browser.execute(() => {
        const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
        const cx = pane.x + pane.width / 2
        const cy = pane.y + pane.height / 2
        for (const [dx, dy] of [[0, 150], [0, -150], [250, 100], [-250, 100], [250, -100], [-250, -100]]) {
          if (document.elementFromPoint(cx + dx, cy + dy)?.classList.contains('vue-flow__pane')) return { x: dx, y: dy }
        }
        return null
      })
      expect(free).not.toBeNull()
      await $('.vue-flow__pane').doubleClick(free)
      await expect($('.canvas-view textarea')).toBeFocused()
      await browser.keys('Noch nicht geschrieben')
      await deleteVia('loesch.canvas')
      await expect(dialog().$('#ask-detail')).toHaveText(expect.stringContaining('Ungespeicherte Änderungen gehen verloren: loesch.canvas'))
      await dialog().$('button=Trotzdem löschen').click()
      await expect(row('loesch.canvas')).not.toExist()
      await expect($('.canvas-view')).not.toExist()
      await browser.pause(1000)
      expect(await exists(board)).toBe(false)

      // Ohne Papierkorb: zweite Rückfrage, „Abbrechen“ vorgewählt; ohne Ja bleibt die Datei.
      trash = await browser.electron.mock('shell', 'trashItem')
      await trash.mockRejectedValue(new Error('Operation was aborted'))
      await deleteVia('ohne-papierkorb.txt')
      await dialog().$('button=Löschen').click()
      await expect(dialog().$('h1')).toHaveText('Kein Papierkorb verfügbar. Endgültig löschen?')
      await expect(dialog().$('button=Abbrechen')).toBeFocused()
      await dialog().$('button=Abbrechen').click()
      await expect(dialog()).not.toExist()
      expect(await exists(single)).toBe(true)
      await deleteVia('ohne-papierkorb.txt')
      await dialog().$('button=Löschen').click()
      await dialog().$('button=Endgültig löschen').click()
      await expect(row('ohne-papierkorb.txt')).not.toExist()
      expect(await exists(single)).toBe(false)

      // Andere Fehler: ein Hinweis, der den Eintrag und den Grund nennt; nichts wird endgültig gelöscht.
      await trash.mockRejectedValue(new Error('EACCES: permission denied'))
      await deleteVia('.minimap')
      // Heikle Ordner an der Wurzel: eigene Warnung, „Abbrechen“ vorgewählt.
      await expect(dialog().$('#ask-warning')).toHaveText(expect.stringContaining('„.minimap“'))
      await expect(dialog().$('button=Abbrechen')).toBeFocused()
      await dialog().$('button=Löschen').click()
      const notice = $('.window-notice')
      await expect(notice).toHaveText(expect.stringContaining('Ein Eintrag ließ sich nicht löschen.'))
      await expect(notice.$('.notice-detail')).toHaveText('.minimap: EACCES: permission denied')
      await expect(dialog()).not.toExist()
      expect(await exists(join(settings, 'test.json'))).toBe(true)
    } finally {
      await trash?.mockRestore()
      await restoreMenus()
      await rm(folder, { recursive: true, force: true })
      await rm(single, { force: true })
      await rm(board, { force: true })
      await rm(settings, { recursive: true, force: true })
    }
  })

  it('führt mit Pfeiltasten von Kachel zu Kachel und zeigt das Model kurz (sessions/40)', async () => {
    await openProject()
    const targets = () => browser.execute(() =>
      [...document.querySelectorAll('.new-session, .raster > article:not(.filtered-out) .open-session')].length)
    const focusedIndex = () => browser.execute(() =>
      [...document.querySelectorAll('.new-session, .raster > article:not(.filtered-out) .open-session')].indexOf(document.activeElement))
    const expectFocus = (index) => browser.waitUntil(async () => (await focusedIndex()) === index,
      { timeoutMsg: `Der Fokus steht nicht auf Ziel ${index}.` })
    const count = await targets()
    expect(count).toBeGreaterThanOrEqual(3)
    await browser.execute(() => document.querySelector('.new-session').focus())
    await browser.keys(Key.ArrowRight)
    await expectFocus(1)
    await browser.keys(Key.ArrowRight)
    await expectFocus(2)
    await browser.keys(Key.ArrowLeft)
    await expectFocus(1)
    await browser.keys(Key.End)
    await expectFocus(count - 1)
    await browser.keys(Key.Home)
    await expectFocus(0)
    // Mit Umschalt geschieht nichts.
    await browser.action('key').down(Key.Shift).down(Key.ArrowRight).up(Key.ArrowRight).up(Key.Shift).perform()
    await browser.pause(200)
    await expectFocus(0)

    // Model ohne „claude-“, ganz im Tooltip; der Zähler „braucht dich“ nennt das Kürzel zur nächsten wartenden Session.
    const model = $(`//article[.//h2[normalize-space(.)="${sessionTitles.review}"]]`).$('.model')
    await expect(model).toHaveText('sonnet-5-5')
    await expect(model).toHaveAttribute('title', 'claude-sonnet-5-5')
    await expect($('button.count-filter*=braucht dich')).toHaveAttribute('title', expect.stringMatching(/(Cmd|Ctrl)\+Shift\+A/))
  })

  describe('Workflow-Board (workflow-board/09)', () => {
    const scratch = join(project, '.scratch')
    // Die geteilte Workflow-Konfiguration liegt in `.minimap/`, unabhängig vom Basisordner.
    const minimapDir = join(project, '.minimap')
    const ticket = (name) => join(scratch, 'alpha', 'issues', name)
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const card = (number) => $(`//article[contains(@class, "card")][.//span[@class="ticket-id" and normalize-space(.)="#${number}"]]`)
    const details = () => $('aside.ticket-details')
    /**
     * Wechselt per Tastatur zu einem Ticket. Ein Klick träfe bei schmalem Fenster
     * (CI) die offenen Details, die über dem Board liegen.
     */
    const openCard = async (number) => {
      const title = await card(number).$('.card-title')
      await browser.execute((element) => element.focus(), title)
      await browser.keys(Key.Enter)
    }
    /**
     * In einem schmalen Fenster (Windows in CI) liegen offene Ticket-Details
     * über dem Board: vor Klicks ins Board erst schließen.
     */
    const closeDetails = async () => {
      const close = $('aside.ticket-details button[aria-label="Details ausblenden (Esc)"]')
      if (await close.isExisting()) {
        await close.click()
        await expect($('aside.ticket-details')).not.toBeExisting()
      }
    }
    /** Zurück zur Feature-Übersicht. */
    const backToFeatures = async () => {
      await closeDetails()
      await $('.board-page button.back').click()
    }
    const waitForFile = (path, check, timeoutMsg) =>
      browser.waitUntil(async () => check(await readFile(path, 'utf8').catch(() => '')), { timeoutMsg })
    /** Esc; mit Eingaben fragt der Dialog erst nach. */
    const dismiss = async () => {
      await browser.keys(Key.Escape)
      await browser.pause(200)
      const discard = $('//dialog[@open]//button[normalize-space(.)="Verwerfen"]')
      if (await discard.isExisting()) await discard.click()
      await expect($('dialog[open]')).not.toBeExisting()
    }

    beforeEach(async () => {
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      await mkdir(join(scratch, 'alpha', 'issues'), { recursive: true })
      // Alte Tracker-Dateien ohne Frontmatter, wie im Repo.
      // Die Beschreibung eines Features steht nur im Frontmatter.
      await writeFile(join(scratch, 'alpha', 'spec.md'), '---\ndescription: "Erstes Feature."\n---\n# Alpha\n')
      await writeFile(ticket('01-eins.md'), '# 01: Eins\n\n**What to build:** Grundlage.\n\n**Status:** resolved\n\n- [x] fertig\n')
      await writeFile(ticket('02-zwei.md'),
        '# 02: Zwei\n\n**What to build:** Baut auf Eins auf.\n\n**Blocked by:** 01\n\n' +
        '**Status:** ready-for-agent — mit Kommentar\n\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n')
      // Ein langer Titel mit einem langen Wort für die Prüfung im schmalen Fenster.
      await writeFile(ticket('03-drei.md'), '# 03: Drei mit einem langen Titel und der ' +
        'Donaudampfschifffahrtsgesellschaftskapitänsmützenhalterungsvorschrift\n\n' +
        // Eine lange Beschreibung: In der Liste darf sie die Tabelle nicht verbreitern (workflow-board/46).
        `**What to build:** ${'Eine Beschreibung, die über viele Zeilen ginge, wenn sie nicht umbräche. '.repeat(6)}\n\n` +
        '**Blocked by:** 09\n\n**Status:** needs-info\n')
    })

    after(async () => {
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      await rm(join(project, 'docs', 'features'), { recursive: true, force: true })
    })

    it('liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen', async () => {
      await openProject()
      await $('button*=Features').click()
      const row = $('button.feature-row*=Alpha')
      await expect(row).toHaveText(expect.stringContaining('.scratch/alpha/'))
      await expect(row).toHaveText(expect.stringContaining('Erstes Feature.'))
      await expect(row).toHaveText(expect.stringContaining('2 offen'))
      await expect(row).toHaveText(expect.stringContaining('1 blockiert'))
      await expect(row).toHaveText(expect.stringContaining('1 geschlossen'))
      await capture('workflow-features')
      await row.click()

      await expect($('h1=Alpha')).toBeDisplayed()
      await expect($('section.column*=Bereit').$('.ticket-id=#02')).toBeDisplayed()
      // Die Nummer des Blockers ist ein eigenes Element (ein Knopf, wenn es das Ticket gibt).
      await expect(card('03').$('.state.blocked')).toHaveText(expect.stringMatching(/^Blockiert ·\s+#09$/))
      await $('input[type="search"]').setValue('zwei')
      await expect($('.result-count')).toHaveText('1 von 3 Tickets')
      // Leeren per Tastatur: `clearValue` löst kein `input` aus.
      await $('input[type="search"]').click()
      await browser.keys([Key.End, Key.Backspace, Key.Backspace, Key.Backspace, Key.Backspace])
      await expect($('.result-count')).toHaveText('3 von 3 Tickets')
      const toggleTop = () => browser.execute(() => Math.round(document.querySelector('.filters .toggle').getBoundingClientRect().top))
      const top = await toggleTop()
      await $('label*=Nur offene').click()
      await expect(card('01')).not.toBeExisting()
      // Ohne Geschlossene keine geschlossene Spalte; der Zähler sagt, was fehlt.
      await expect($('section.column*=Geschlossen')).not.toBeExisting()
      await expect($('.result-count')).toHaveText('2 von 3 Tickets · 1 geschlossen ausgeblendet')
      // Der Schalter bleibt, wo er war, auch wenn der Zähler länger wird.
      expect(await toggleTop()).toBe(top)
      // Gemerkt in den Einstellungen des Nutzers und in jedem Board gleich.
      const settingsFile = join(await browser.electron.execute((electron) => electron.app.getPath('userData')), 'settings.json')
      await waitForFile(settingsFile, (text) => text.includes('"workflowOpenOnly"') && JSON.parse(text).workflowOpenOnly === true,
        '„Nur offene“ fehlt in settings.json')
      await mkdir(join(scratch, 'gamma', 'issues'), { recursive: true })
      await writeFile(join(scratch, 'gamma', 'spec.md'), '---\ndescription: "Zweites Feature."\n---\n# Gamma\n')
      // Ohne Tickets zeigt ein Board keine Filter: Gamma bekommt eins.
      await writeFile(join(scratch, 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** ready-for-agent\n')
      await backToFeatures()
      await $('button.feature-row*=Gamma').click()
      await expect($('h1=Gamma')).toBeDisplayed()
      await expect($('label*=Nur offene').$('input')).toBeSelected()
      await backToFeatures()
      await $('button.feature-row*=Alpha').click()
      await expect($('.result-count')).toHaveText('2 von 3 Tickets · 1 geschlossen ausgeblendet')
      // Dasselbe per Tastatur: Tab von der Suche zum Filter, Leertaste schaltet.
      await $('input[type="search"]').click()
      await browser.keys(Key.Tab)
      await expect($('label*=Nur offene').$('input')).toBeFocused()
      await browser.keys(Key.Space)
      await expect(card('01')).toBeExisting()
      await expect($('section.column*=Geschlossen')).toBeExisting()
      await expect($('.result-count')).toHaveText('3 von 3 Tickets')
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowOpenOnly === false, '„Nur offene“ bleibt in settings.json an')

      // Liste: dieselben Tickets in der Reihenfolge der Spalten, mit Suche und Filter; gemerkt wie „Nur offene“.
      await $('.layout').$('button*=Liste').click()
      await expect($('.columns')).not.toBeExisting()
      // Verschiebbare Zeilen tragen die Spalte als Auswahl, geschlossene und archivierte als Text.
      const listed = () => browser.execute(() => [...document.querySelectorAll('.ticket-list tbody tr')]
        .map((row) => {
          const select = row.querySelector('select.column-select')
          const name = select ? select.selectedOptions[0].textContent : row.querySelector('.column-name').textContent
          return `${row.querySelector('.ticket-id').textContent} ${name.trim()}`
        }))
      await browser.waitUntil(async () => (await listed()).length === 3, { timeoutMsg: 'Die Liste zeigt nicht alle Tickets.' })
      expect(await listed()).toEqual(['#03 Klären', '#02 Bereit', '#01 Geschlossen'])
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowLayout === 'list', 'Die Liste fehlt in settings.json')
      await $('label*=Nur offene').click()
      await browser.waitUntil(async () => (await listed()).length === 2, { timeoutMsg: '„Nur offene“ wirkt nicht auf die Liste.' })
      await $('label*=Nur offene').click()
      await $('.ticket-list').$('button*=Zwei').click()
      await expect(details().$('h2')).toHaveText('#02 Zwei')
      await expect($('.ticket-list tr.selected .ticket-id')).toHaveText('#02')
      // Neben den Details ist die Liste schmal: Sie bricht in zwei Zeilen je Ticket um
      // und rollt nicht seitlich (1200 × 800 emuliert wie unten).
      await browser.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
      try {
        await browser.waitUntil(() => browser.execute(() => window.innerWidth === 1200), { timeoutMsg: 'Das Fenster wird nicht 1200 breit.' })
        await browser.pause(300)
        const listWidth = await browser.execute(() => {
          const wrap = document.querySelector('.list-wrap')
          return { scroll: wrap.scrollWidth, client: wrap.clientWidth, head: getComputedStyle(document.querySelector('.ticket-list thead')).position }
        })
        expect(listWidth.scroll).toBeLessThanOrEqual(listWidth.client)
        expect(listWidth.head).toBe('absolute')
        // Ohne Details die Tabelle: auch sie bleibt in ihrem Platz.
        await closeDetails()
        await browser.pause(300)
        const tableWidth = await browser.execute(() => {
          const wrap = document.querySelector('.list-wrap')
          return { scroll: wrap.scrollWidth, client: wrap.clientWidth, head: getComputedStyle(document.querySelector('.ticket-list thead')).position }
        })
        expect(tableWidth.scroll).toBeLessThanOrEqual(tableWidth.client)
        expect(tableWidth.head).not.toBe('absolute')
        await $('.ticket-list').$('button*=Zwei').click()
        await expect(details().$('h2')).toHaveText('#02 Zwei')
      } finally {
        await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
      }
      await closeDetails()
      await $('.layout').$('button*=Board').click()
      await expect($('.columns')).toBeDisplayed()
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowLayout === 'board', 'Das Board fehlt in settings.json')

      await card('02').$('.card-title').click()
      await expect(details().$('h2')).toHaveText('#02 Zwei')
      // Ein anderes Ticket per Tastatur: Der Fokus steht danach auf dessen Überschrift (workflow-board/25).
      await browser.execute(() => document.querySelector('.card-title[data-path$="03-drei.md"]').focus())
      await browser.keys(Key.Enter)
      await expect(details().$('h2')).toHaveText(expect.stringContaining('#03 Drei'))
      await browser.waitUntil(() => browser.execute(() => document.activeElement === document.querySelector('aside.ticket-details h2')),
        { timeoutMsg: 'Der Fokus steht nicht auf der Überschrift des neuen Tickets.' })
      await openCard('02')
      await expect(details()).toHaveText(expect.stringContaining('mit Kommentar'))
      await capture('workflow-ticket')
      const [width, height] = await browser.electron.execute((electron) => electron.BrowserWindow.getAllWindows()
        .find((window) => window.getTitle().includes('Nordlicht')).getSize())
      const resize = (w, h) => browser.electron.execute((electron, w, h) => electron.BrowserWindow.getAllWindows()
        .find((window) => window.getTitle().includes('Nordlicht'))?.setSize(w, h), w, h)
      try {
        // 1200 × 800 mit offenem Ticket: „Neue Session“ und „Neues Ticket“ bleiben in einer Zeile (workflow-board/28).
        // Die Bildschirme der CI-Runner sind kleiner als 1200 × 800: die Größe emulieren, nicht das Fenster ändern.
        await browser.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
        let actions
        try {
          await browser.waitUntil(() => browser.execute(() => window.innerWidth === 1200 && window.innerHeight === 800),
            { timeoutMsg: 'Das Fenster wird nicht 1200 × 800.' })
          await browser.pause(300)
          actions = await browser.execute(() => {
            const top = (selector) => Math.round(document.querySelector(selector).getBoundingClientRect().top)
            return {
              height: document.querySelector('.board-page .actions').getBoundingClientRect().height,
              session: top('.board-page .actions .new-session'),
              ticket: top('.board-page .actions .new-split .main')
            }
          })
        } finally {
          await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
        }
        expect(actions.height).toBeLessThanOrEqual(36)
        expect(actions.ticket).toBe(actions.session)

        // Schmales Fenster: Board und Ticket laufen nicht seitlich über.
        await resize(640, height)
        await browser.waitUntil(() => browser.execute(() => window.innerWidth <= 640), { timeoutMsg: 'Das Fenster wird nicht schmal.' })
        const overflow = await browser.execute(() => [document.documentElement, document.querySelector('.workflow')]
          .some((element) => element.scrollWidth > element.clientWidth))
        expect(overflow).toBe(false)
        await expect(details()).toBeDisplayed()
        // Die Liste ebenso: Sie rollt in sich, die Seite läuft nicht über.
        await closeDetails()
        await $('.layout').$('button*=Liste').click()
        await expect($('.ticket-list')).toBeDisplayed()
        const listOverflow = await browser.execute(() => [document.documentElement, document.querySelector('.workflow')]
          .some((element) => element.scrollWidth > element.clientWidth))
        expect(listOverflow).toBe(false)
        await $('.layout').$('button*=Board').click()
        await card('02').$('.card-title').click()
        await expect(details()).toBeDisplayed()
      } finally {
        await resize(width, height)
      }
      // Schreibfehler: Die Datei bleibt, wie sie ist, und das Ticket nennt den Grund.
      {
        const before = await readFile(ticket('02-zwei.md'), 'utf8')
        const unlock = await lockTicket(ticket('02-zwei.md'))
        try {
          await $('#ticket-column').selectByAttribute('value', 'verify')
          await expect(details().$('.ticket-notice.error')).toHaveText(expect.stringContaining('Speichern gescheitert'))
          // Das Feld zeigt wieder die Spalte aus der Datei.
          await expect($('#ticket-column')).toHaveValue('ready')
        } finally {
          await unlock()
        }
        expect(await readFile(ticket('02-zwei.md'), 'utf8')).toBe(before)
        // Keine temporäre Datei bleibt liegen.
        expect((await readdir(dirname(ticket('02-zwei.md')))).filter((name) => name.endsWith('.tmp'))).toEqual([])
      }
      // Spalte wählen: `stage` kommt ins Frontmatter, der Rest bleibt.
      await $('#ticket-column').selectByAttribute('value', 'build')
      await waitForFile(ticket('02-zwei.md'), (text) => text.startsWith('---\nstage: build\n---\n') && text.includes('— mit Kommentar'),
        'stage fehlt in der Datei')
      await expect($('section.column*=Bauen').$('.ticket-id=#02')).toBeDisplayed()

      // Eine Datei aus dem Explorer aufs Ticket ziehen, eine zweite als Pfad, der fehlt.
      await explorerRow('README.md').dragAndDrop(details().$('.dropzone'))
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('references: ["README.md"]'), 'Referenz fehlt')
      // Dieselbe Datei per Tastatur über die Dateiauswahl: kein zweiter Eintrag.
      await browser.execute(() => Array.from(document.querySelectorAll('aside.ticket-details button'))
        .find((button) => button.textContent.includes('Datei auswählen')).focus())
      await browser.keys(Key.Enter)
      await expect($('dialog.file-search input')).toBeFocused()
      await browser.keys('README')
      await browser.waitUntil(async () => (await $('dialog.file-search').getText()).includes('README.md'))
      await browser.keys(Key.Enter)
      await expect($('dialog.file-search')).not.toBeDisplayed()
      await expect(details().$$('.references li')).toBeElementsArrayOfSize(1)
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('references: ["README.md"]\n')
      // Das Feld für einen Pfad erscheint erst auf Wunsch.
      await expect($('#ticket-reference-path')).not.toBeExisting()
      await details().$('button*=Pfad eingeben').click()
      await $('#ticket-reference-path').setValue('docs/fehlt.md')
      await $('button*=Hinzufügen').click()
      await expect(details().$('li.missing')).toHaveText(expect.stringContaining('docs/fehlt.md'))
      await $('#ticket-reference-path').setValue('../draussen.md')
      await $('button*=Hinzufügen').click()
      // Ein Hinweis zur Eingabe sieht anders aus als ein Fehler beim Speichern (workflow-board/26).
      await expect(details().$('.ticket-notice.hint')).toHaveText(expect.stringContaining('nicht in diesem Ordner'))
      await expect(details().$('.ticket-notice.error')).not.toBeExisting()
      await details().$('button[aria-label="Dateireferenz docs/fehlt.md entfernen"]').click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('references: ["README.md"]\n'), 'Referenz nicht entfernt')
      await expect(details().$('li.missing')).not.toBeExisting()

      // Parallel geändert: Minimap schreibt nichts und bietet das erneute Anwenden an.
      // Das Board hält neue Stände an, sonst meldet der Wächter die Änderung von
      // außen womöglich vor dem Klick, und es gäbe keinen Konflikt (workflow-board/22).
      const before = await readFile(ticket('02-zwei.md'), 'utf8')
      const outside = before.replace('## Comments\n', '## Comments\n\nVon außen.\n')
      await browser.execute(() => window.minimapHoldWorkflow(true))
      try {
        await writeFile(ticket('02-zwei.md'), outside)
        // Länger als der Wächter sammelt (120 ms): Ohne Anhalten hätte das Board jetzt den neuen Stand.
        await browser.pause(600)
        await details().$('.criteria li:nth-child(1) input').click()
        await expect(details().$('.ticket-notice.error')).toHaveText(expect.stringContaining('inzwischen geändert'))
        expect(await readFile(ticket('02-zwei.md'), 'utf8')).toBe(outside)
      } finally {
        await browser.execute(() => window.minimapHoldWorkflow(false))
      }
      // Der Konflikt gehört zu #02: Die Details von #03 zeigen keinen leeren Hinweiskasten (workflow-board/27).
      await openCard('03')
      await expect(details().$('h2')).toHaveText(expect.stringContaining('#03 Drei'))
      await expect(details().$('.notices')).not.toBeExisting()
      // Zurück bei #02 steht die Änderung noch zum Anwenden bereit.
      await openCard('02')
      await details().$('button=Auf neuem Stand anwenden').click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('- [x] a') && text.includes('Von außen.'), 'Kriterium fehlt')

      // Schließen erst mit allen Kriterien, und nur nach Rückfrage.
      const closeButton = () => details().$('button*=Ticket schließen')
      await expect(closeButton()).toBeDisabled()
      await details().$('.criteria li:nth-child(2) input').click()
      await expect(closeButton()).toBeEnabled()
      await closeButton().click()
      await expect($('dialog[open]').$('h1=#02 schließen?')).toBeDisplayed()
      await $('dialog[open]').$('button[type="submit"]').click()
      await waitForFile(ticket('02-zwei.md'), (text) => /\*\*Status:\*\* resolved\n/.test(text) && text.includes('resolved_from:'),
        'Status resolved fehlt')
      await expect($('section.column*=Geschlossen').$('.ticket-id=#02')).toBeDisplayed()
      await expect(details().$('#ticket-column')).not.toBeExisting()

      // „Wieder öffnen“ holt den Status vor dem Schließen zurück (workflow-board/31).
      await details().$('footer').$('button*=Wieder öffnen').click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** ready-for-agent') &&
        !text.includes('resolved_from'), 'Status nicht wiederhergestellt')
      await expect($('section.column*=Bauen').$('.ticket-id=#02')).toBeDisplayed()
      await expect(details().$('#ticket-column')).toHaveValue('build')

      // Eine Referenz öffnet die Vorschau.
      await details().$('button.reference*=README.md').click()
      await expect($('.file-preview [aria-label="Inhalt der Datei"]')).toBeDisplayed()
    })

    it('legt Feature und Ticket an, startet daraus eine Session und springt zwischen beiden', async () => {
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await $('button*=Features').click()
        await $('button*=Neues Feature').click()
        await $('dialog[open] input').setValue('Beta Ändern')
        await expect($('#feature-result')).toHaveText('.scratch/beta-aendern/spec.md · issues/')
        // Mit dem Haken „Gleich eine Session starten“ nennt der Knopf die Standard-Vorlage (session-templates/05).
        await $('dialog[open]').$('button*=Anlegen + Feature klären').click()
        // Erst entstehen die Dateien samt Ticket „Erstes Konzept“, dann startet gleich eine Session daran.
        await expect($('.start-terminal')).toBeDisplayed()
        expect(await readFile(join(scratch, 'beta-aendern', 'spec.md'), 'utf8')).toContain('title: "Beta Ändern"')
        const concept = join(scratch, 'beta-aendern', 'issues', '01-erstes-konzept.md')
        expect(await readFile(concept, 'utf8')).toContain('# 01: Erstes Konzept')
        await browser.waitUntil(async () => (await browser.execute(() =>
          document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
        await browser.keys('j')
        await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
        // Die Session hängt am Ticket. Es ist needs-triage und bleibt darum in seiner Spalte (workflow-board/32).
        await waitForFile(concept, (text) => /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:'), 'Session fehlt am Ticket „Erstes Konzept“')
        await expect($('.bar .ticket-link')).toHaveText(expect.stringContaining('#01'))
        await backToGrid().click()
        await expect($('h1=Beta Ändern')).toBeDisplayed()
        await expect($('section.column*=Eingang').$('.ticket-id=#01')).toBeDisplayed()
        // Die nachgebaute CLI gibt jedem Start dieselbe ID: Für den Start aus dem Ticket weiter unten fällt diese Session weg.
        await writeFile(agentsFile, agents)

        // Suche in der Übersicht; Enter öffnet den ersten Treffer, die Suche bleibt beim Zurückgehen.
        await backToFeatures()
        const featureSearch = $('input[aria-label="Features suchen"]')
        await featureSearch.click()
        await browser.keys('beta')
        await expect($('#feature-list-heading')).toHaveText('1 von 2 Features')
        await expect($('button.feature-row*=Alpha')).not.toBeExisting()
        await browser.keys(Key.Enter)
        await expect($('h1=Beta Ändern')).toBeDisplayed()
        await backToFeatures()
        await expect(featureSearch).toHaveValue('beta')
        await featureSearch.click()
        await browser.keys([Key.End, Key.Backspace, Key.Backspace, Key.Backspace, Key.Backspace, 'x', 'y', 'z'])
        await expect($('.features .empty')).toHaveText('Kein Feature passt zu „xyz“.')
        await browser.keys([Key.Backspace, Key.Backspace, Key.Backspace])
        // Ohne Suche steht die Zahl nur für Screenreader da: darum über den Inhalt.
        await browser.waitUntil(() => browser.execute(() => document.querySelector('#feature-list-heading').textContent.trim() === '2 Features'),
          { timeoutMsg: 'Die Übersicht zählt nicht 2 Features.' })

        // Namenskollision: Vorhandenes bleibt.
        await $('button*=Neues Feature').click()
        await $('dialog[open] input').setValue('Alpha')
        await $('dialog[open]').$('button[type="submit"]').click()
        await expect($('dialog[open] .error')).toHaveText(expect.stringContaining('existiert bereits'))
        // Mit Eingaben fragt Esc erst nach.
        await browser.keys(Key.Escape)
        await $('dialog[open]').$('button=Verwerfen').click()
        await expect($('dialog[open]')).not.toBeExisting()
        expect(await readFile(join(scratch, 'alpha', 'spec.md'), 'utf8')).toBe('---\ndescription: "Erstes Feature."\n---\n# Alpha\n')

        await $('button.feature-row*=Alpha').click()
        await $('button*=Neues Ticket').click()
        await $('dialog[open] input').setValue('Vier')
        await $('dialog[open] textarea').setValue('Neu aus dem Board.')
        await $('dialog[open]').$('button*=Anlegen + Ticket bearbeiten').click()
        // Erst entsteht die Datei, dann startet gleich eine Session am Ticket.
        await expect($('.start-terminal')).toBeDisplayed()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).toContain('**Status:** needs-triage')
        // Die nachgebaute CLI fragt nach dem Vertrauen: Nein. Ein abgelehnter Start lässt das Ticket, wie es ist.
        await browser.waitUntil(async () => (await browser.execute(() =>
          document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
        await browser.keys('n')
        await expect($('.start-steps li.failed')).toBeDisplayed()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('sessions:')

        // Bestätigt, aber der Ticket-Ordner ist schreibgeschützt: Die Session läuft,
        // die Verknüpfung scheitert und lässt sich wiederholen.
        const unlock = await lockTicket(ticket('04-vier.md'))
        try {
          await $('button=In Minimap bestätigen').click()
          await browser.waitUntil(async () => (await browser.execute(() =>
            document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
          await browser.keys('j')
          await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
          await expect($('.window-notice')).toHaveText(expect.stringContaining('Verknüpfung mit dem Ticket ist gescheitert'))
          expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('sessions:')
        } finally {
          await unlock()
        }
        await backToGrid().click()
        await expect(details().$('h2')).toHaveText('#04 Vier')
        await details().$('button=Erneut verknüpfen').click()
        // Das Ticket bekommt die Session-ID. Es steht noch in der Triage und bleibt darum im Eingang.
        await waitForFile(ticket('04-vier.md'), (text) => /sessions: \["[^"]+"\]/.test(text), 'Session-ID fehlt am Ticket')
        expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('stage:')
        await expect($('section.column*=Eingang').$('.ticket-id=#04')).toBeDisplayed()

        // Der Start heißt nach der Standard-Vorlage (session-templates/05). Der Pfeil zeigt die Vorlagen und den
        // gefüllten Prompt nach der Phase, hier Triage; Abbrechen ändert nichts.
        const linkedText = await readFile(ticket('04-vier.md'), 'utf8')
        await expect(details().$('footer').$('button.main')).toHaveText(expect.stringContaining('Ticket bearbeiten'))
        await details().$('footer').$('button[aria-label="Vorlage wählen …"]').click()
        const form = $('dialog.template-picker')
        await expect(form.$('h1')).toHaveText('Session mit Vorlage starten')
        await expect(form).toHaveText(expect.stringContaining('Standard'))
        await expect(form).toHaveText(expect.stringContaining('Vorgabe'))
        await expect(form.$('input[type="radio"]:checked')).toBeFocused()
        await expect(form.$('textarea')).toHaveValue(expect.stringContaining('.scratch/alpha/issues/04-vier.md'))
        await expect(form.$('textarea')).toHaveValue(expect.stringContaining('.scratch/alpha/spec.md'))
        // Triagieren statt umsetzen, und ohne Wechsel in „Bauen“.
        await expect(form.$('textarea')).toHaveValue(expect.stringContaining('Triagiere das Ticket'))
        await expect(form.$('textarea')).not.toHaveValue(expect.stringContaining('Setze das Ticket um'))
        await expect(form).toHaveText(expect.stringContaining('Das Ticket bleibt in seiner Spalte.'))
        await browser.keys(Key.Escape)
        await expect($('dialog.template-picker')).not.toBeExisting()
        await expect(details().$('footer').$('button[aria-label="Vorlage wählen …"]')).toBeFocused()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).toBe(linkedText)

        // Vom Ticket zur Session und zurück.
        await details().$('.sessions button').click()
        await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
        await expect($('.bar .ticket-link')).toHaveText(expect.stringContaining('#04'))
        // Der Knopf zurück nennt das Board, aus dem die Session kam (workflow-board/38).
        await expect(backToGrid()).toHaveText('Board Alpha')
        await $('.bar .ticket-link').click()
        await expect(details().$('h2')).toHaveText('#04 Vier')
        await expect(details().$('.sessions button')).toBeDisplayed()

        // Der Haken im Dialog folgt der Einstellung und gilt je Ticket: abgewählt keine Session.
        await closeDetails()
        await $('.board-page').$('button*=Neues Ticket').click()
        const startBox = $('dialog[open]').$('label*=Session am Ticket starten').$('input')
        await expect(startBox).toBeChecked()
        await startBox.click()
        await $('dialog[open] input[type="text"]').setValue('Elf')
        await $('dialog[open]').$('button*=Ticket anlegen').click()
        await expect(details().$('h2')).toHaveText('#05 Elf')
        await expect($('.start-terminal')).not.toBeExisting()
        expect(await readFile(ticket('05-elf.md'), 'utf8')).not.toContain('sessions:')

        // „Neuer Bug“: Typ Bug, die Angaben als Abschnitte, Kriterien für die Behebung, rot markiert auf der Karte.
        await closeDetails()
        await $('.board-page .new-split .more').click()
        await $('.board-page').$('button[role="menuitem"]*=Neuer Bug').click()
        const bugForm = $('dialog[open]')
        await expect(bugForm.$('h1')).toHaveText('Neuer Bug')
        await expect(bugForm.$('select')).not.toBeExisting()
        // Ohne Session: Das Häkchen beginnt mit der letzten Wahl dieses Dialogs (workflow-board/39), darum erst nachsehen.
        const bugStart = bugForm.$('label*=Session am Ticket starten').$('input')
        if (await bugStart.isSelected()) await bugStart.click()
        await expect(bugStart).not.toBeChecked()
        await bugForm.$('input[type="text"]').setValue('Absturz')
        // Ohne „Was passiert“ geht es nicht; Erwartet und Schritte sind optional.
        await expect(bugForm.$('button*=Bug anlegen')).toBeDisabled()
        await bugForm.$('label*=Was passiert').$('textarea').setValue('Die App stürzt ab.')
        await expect(bugForm.$('button*=Bug anlegen')).toBeEnabled()
        await bugForm.$('label*=Was passieren sollte').$('textarea').setValue('Die Datei öffnet sich.')
        await bugForm.$('label*=Schritte zum Nachstellen').$('textarea').setValue('1. Datei öffnen')
        await bugForm.$('button*=Bug anlegen').click()
        await expect(details().$('h2')).toHaveText('#06 Absturz')
        await expect($('.start-terminal')).not.toBeExisting()
        const bugText = await readFile(ticket('06-absturz.md'), 'utf8')
        expect(bugText).toContain('**Type:** bug')
        expect(bugText).toContain('**What to build:** Die App stürzt ab.')
        expect(bugText).toContain('## Was passiert\n\nDie App stürzt ab.\n\n## Was passieren sollte\n\nDie Datei öffnet sich.\n\n## Schritte zum Nachstellen\n\n1. Datei öffnen\n')
        expect(bugText).toContain('- [ ] Ein Test stellt den Fehler nach')
        await expect(card('06').$('.kind.bug')).toHaveText('Bug')
        await closeDetails()
        await $('.layout').$('button*=Liste').click()
        // Unter 800 px Breite blendet die Liste die Spalte Typ aus (CI-Bildschirme): den Inhalt prüfen, nicht die Sichtbarkeit.
        await expect($('.ticket-list').$('.kind.bug')).toBeExisting()
        expect(await $('.ticket-list').$('.kind.bug').getProperty('textContent')).toContain('Bug')
        await $('.layout').$('button*=Board').click()
        // Im Dialog „Neues Ticket“ gibt es den Typ Bug nicht: Dafür ist der eigene Knopf da.
        await closeDetails()
        await $('.board-page').$('button*=Neues Ticket').click()
        await expect($('dialog[open] select').$('option[value="bug"]')).not.toBeExisting()
        await browser.keys(Key.Escape)
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    it('archiviert Tickets, stellt das Feature ein und belebt es wieder (workflow-board/15, 16)', async () => {
      const spec = join(scratch, 'alpha', 'spec.md')
      await openProject()
      await $('button*=Features').click()
      await $('button.feature-row*=Alpha').click()
      await expect($('h1=Alpha')).toBeDisplayed()

      // Ein offenes Ticket erst nach Rückfrage im Dialog der App: Esc lässt es, wie es ist.
      await card('02').$('button.card-title').click()
      await details().$('button*=Archivieren').click()
      await expect($('dialog[open]').$('h1=#02 archivieren?')).toBeDisplayed()
      await browser.keys(Key.Escape)
      await expect($('dialog[open]')).not.toBeExisting()
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('**Status:** ready-for-agent — mit Kommentar')
      await details().$('button*=Archivieren').click()
      await $('dialog[open]').$('button*=Archivieren').click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** archived') &&
        text.includes('archived_from: "ready-for-agent — mit Kommentar"'), 'Ticket nicht archiviert')
      await expect(card('02')).not.toBeExisting()
      await expect($('.board-page .summary').$('li*=archiviert').$('strong')).toHaveText('1')
      await expect(details()).toHaveText(expect.stringContaining('Archiviert · vorher ready-for-agent'))
      await closeDetails()
      await $('label*=Archiv zeigen').click()
      await expect($('section.column.archive').$('.ticket-id=#02')).toBeDisplayed()
      // In der Liste steht es zuletzt, in der Spalte „Archiv“.
      await $('.layout').$('button*=Liste').click()
      await expect($('.ticket-list tbody tr:last-child .column-name')).toHaveText('Archiv')
      await expect($('.ticket-list tbody tr:last-child .ticket-id')).toHaveText('#02')
      await $('.layout').$('button*=Board').click()
      await $('section.column.archive').$('button.card-title').click()
      await details().$('button*=Wiederherstellen').click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** ready-for-agent — mit Kommentar') &&
        !text.includes('archived_from'), 'Ticket nicht wiederhergestellt')
      await expect($('section.column*=Bereit').$('.ticket-id=#02')).toBeDisplayed()
      // Nichts mehr im Archiv: Spalte und Schalter verschwinden zusammen.
      await expect($('section.column.archive')).not.toBeExisting()
      await expect($('label*=Archiv zeigen')).not.toBeExisting()

      // Bearbeiten: Name und Beschreibung in spec.md, der Ordner bleibt.
      await closeDetails()
      await $('.board-page button[aria-label="Feature bearbeiten"]').click()
      await expect($('dialog[open] input[type="text"]')).toHaveValue('Alpha')
      await expect($('dialog[open] textarea')).toHaveValue('Erstes Feature.')
      await $('dialog[open] input[type="text"]').setValue('Alpha Zwei')
      await $('dialog[open] textarea').setValue('Zweite Fassung.')
      await $('dialog[open]').$('button*=Speichern').click()
      await expect($('h1=Alpha Zwei')).toBeDisplayed()
      await expect($('.board-notice.result')).toHaveText(expect.stringContaining('Feature gespeichert.'))
      expect(await readFile(spec, 'utf8')).toBe('---\ndescription: "Zweite Fassung."\ntitle: "Alpha Zwei"\n---\n# Alpha Zwei\n')
      await expect($('.board-page .path')).toHaveText('.scratch/alpha/issues/')

      // Einstellen: Die offenen Tickets werden wontfix, dann bekommt spec.md den Status.
      await closeDetails()
      // Einstellen und Wiederbeleben stehen im Dialog „Bearbeiten“, nicht im Board.
      await expect($('.board-page').$('button*=Feature einstellen')).not.toBeExisting()
      await $('.board-page button[aria-label="Feature bearbeiten"]').click()
      await $('dialog[open]').$('button*=Feature einstellen').click()
      await expect($('dialog[open]').$('h1=Feature einstellen')).toBeDisplayed()
      await expect($('dialog[open]')).toHaveText(expect.stringContaining('2 offene Tickets werden auf wontfix gesetzt'))
      await $('dialog[open] textarea').setValue('Ersetzt durch Beta')
      await $('dialog[open]').$('button*=Feature einstellen').click()
      await waitForFile(spec, (text) => text.includes('**Status:** sunset') && text.includes('**Sunset reason:** Ersetzt durch Beta'),
        'spec.md nicht eingestellt')
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('**Status:** wontfix')
      expect(await readFile(ticket('03-drei.md'), 'utf8')).toContain('Status vorher: needs-info.')
      expect(await readFile(ticket('01-eins.md'), 'utf8')).toContain('**Status:** resolved')
      await expect($('.board-notice.sunset')).toHaveText(expect.stringContaining('Ersetzt durch Beta'))
      await expect($('.board-notice.result')).toHaveText(expect.stringContaining('2 Tickets sind jetzt wontfix'))
      // Nur lesen: Die Details eines offenen Tickets bieten keine Spalte und keine Kriterien zum Ändern.
      await card('02').$('button.card-title').click()
      await expect(details().$('h2')).toHaveText('#02 Zwei')
      await expect(details().$('#ticket-column')).not.toBeExisting()
      await expect(details().$('button*=Archivieren')).toBeEnabled()
      await expect($('.board-page').$('button*=Neues Ticket')).not.toBeExisting()
      await expect($('.board-page .new-split')).not.toBeExisting()

      // Die Übersicht blendet es aus, bis „Eingestellte zeigen“.
      await backToFeatures()
      await expect($('button.feature-row*=Alpha')).not.toBeExisting()
      await expect($('p.empty*=eingestellt')).toBeDisplayed()
      await $('label*=Eingestellte zeigen').click()
      await expect($('button.feature-row*=Alpha')).toHaveText(expect.stringContaining('Eingestellt'))
      await $('button.feature-row*=Alpha').click()
      await $('.board-page button[aria-label="Feature bearbeiten"]').click()
      // Wiederbeleben öffnet die Tickets, die beim Einstellen wontfix wurden, wieder: vorgewählt (workflow-board/31).
      await expect($('dialog[open]').$('label*=wieder öffnen').$('input')).toBeChecked()
      await expect($('dialog[open]').$('label*=wieder öffnen')).toHaveText(expect.stringContaining('2 Tickets'))
      await $('dialog[open]').$('button*=Wiederbeleben').click()
      await waitForFile(spec, (text) => text.includes('**Status:** active') && !text.includes('Sunset reason'), 'nicht wiederbelebt')
      await expect($('.board-page').$('button*=Neues Ticket')).toBeEnabled()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** ready-for-agent') && !text.includes('sunset_from'),
        '#02 hat seinen Status nicht zurück')
      await waitForFile(ticket('03-drei.md'), (text) => text.includes('**Status:** needs-info') && !text.includes('sunset_from'),
        '#03 hat seinen Status nicht zurück')
      expect(await readFile(ticket('01-eins.md'), 'utf8')).toContain('**Status:** resolved')
      await expect($('section.column*=Bereit').$('.ticket-id=#02')).toBeDisplayed()

      // „Neue Session“ im Board startet gleich, ohne Dialog und ohne Ticket. Abgelehnt bleibt nichts zurück.
      const before = await Promise.all(['01-eins.md', '02-zwei.md', '03-drei.md'].map((name) => readFile(ticket(name), 'utf8')))
      await closeDetails()
      await $('.board-page').$('button*=Neue Session').click()
      await expect($('.start-terminal')).toBeDisplayed()
      await expect($('dialog[open]')).not.toBeExisting()
      await browser.waitUntil(async () => (await browser.execute(() =>
        document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
      await browser.keys('n')
      await expect($('.start-steps li.failed')).toBeDisplayed()
      expect(await Promise.all(['01-eins.md', '02-zwei.md', '03-drei.md'].map((name) => readFile(ticket(name), 'utf8')))).toEqual(before)
    })

    it('verschiebt mit „Rückgängig“ und hält ungeklärte Tickets in der Triage (workflow-board/31, 32, 38)', async () => {
      await openProject()
      // Gehe zu → Features, auch ohne den Knopf im Raster (workflow-board/38).
      await browser.electron.execute((electron, name) => {
        const window = electron.BrowserWindow.getAllWindows().find((one) => one.getTitle().includes(name))
        electron.Menu.getApplicationMenu().getMenuItemById('go-features').click(undefined, window)
      }, projectName)
      await expect($('h1=Features')).toBeDisplayed()
      await $('button.feature-row*=Alpha').click()
      await expect($('h1=Alpha')).toBeDisplayed()
      /** Alt+→ auf dem Titel einer Karte, wie von der Tastatur. */
      const moveRight = async (file) => {
        await browser.execute((wanted) => document.querySelector(`.card-title[data-path$="${wanted}"]`).focus(), file)
        await browser.action('key').down(Key.Alt).down(Key.ArrowRight).up(Key.ArrowRight).up(Key.Alt).perform()
      }

      // Verschieben bietet „Rückgängig“ an; das holt die Karte zurück.
      await moveRight('02-zwei.md')
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('stage: build'), '#02 wurde nicht verschoben')
      await expect($('section.column*=Bauen').$('.ticket-id=#02')).toBeDisplayed()
      await expect($('.board-notice.result')).toHaveText(expect.stringContaining('#02 ist jetzt in „Bauen“.'))
      await $('.board-notice.result').$('button=Rückgängig').click()
      await waitForFile(ticket('02-zwei.md'), (text) => !text.includes('stage: build'), '#02 ist nicht zurück')
      await expect($('section.column*=Bereit').$('.ticket-id=#02')).toBeDisplayed()
      await expect($('.board-notice.result')).toHaveText(expect.stringContaining('#02 ist wieder in „Bereit“.'))

      // Ein ungeklärtes Ticket (needs-info) bleibt in den Klärungs-Spalten, mit Grund.
      const unclear = await readFile(ticket('03-drei.md'), 'utf8')
      await moveRight('03-drei.md')
      await expect($('.board-notice.result')).toHaveText(expect.stringContaining('#03: Erst triagieren'))
      await expect($('section.column*=Klären').$('.ticket-id=#03')).toBeDisplayed()
      expect(await readFile(ticket('03-drei.md'), 'utf8')).toBe(unclear)
      // Die Details bieten keine Spalte zur Wahl: Sie folgt dem Status (workflow-board/44).
      await openCard('03')
      await expect(details().$('h2')).toHaveText(expect.stringContaining('#03 Drei'))
      await expect(details().$('#ticket-column')).not.toBeExisting()
      await expect(details().$('.fields')).toHaveText(expect.stringContaining('Klären'))
      await expect(details().$('.fields')).toHaveText(expect.stringContaining('Folgt dem Status. Ändere den Status, um das Ticket zu verschieben.'))
      // Ebenso die Liste.
      await closeDetails()
      await $('.layout').$('button*=Liste').click()
      const choices = await browser.execute(() => [...document.querySelector('select[aria-label="Spalte von #03"]').options].map((option) => option.value))
      expect(choices).not.toContain('build')
      expect(choices).toContain('clarify')
      await $('.layout').$('button*=Board').click()
    })

    it('speichert Basisordner und Spalten je Umgebung und liest nach dem Wiederöffnen vom neuen Ort', async () => {
      await mkdir(join(project, 'docs', 'features', 'gamma', 'issues'), { recursive: true })
      await writeFile(join(project, 'docs', 'features', 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** claimed\n')
      try {
        await openProject()
        await $('button*=Features').click()
        await $('button*=Workflow konfigurieren').click()
        // Die Abschlussspalte bleibt: Ihr Knopf zum Entfernen ist per Tab erreichbar und nennt den Grund (workflow-board/29).
        const closedRow = $('//dialog[@open]//li[contains(@class, "column-row")][.//input[@aria-label="Name der Spalte 6"]]')
        await expect(closedRow).toHaveText(expect.stringContaining('Abschlussspalte'))
        await closedRow.$('input[aria-label="Name der Spalte 6"]').click()
        await browser.waitUntil(async () => {
          await browser.keys(Key.Tab)
          return browser.execute(() => document.activeElement?.classList.contains('remove') ?? false)
        }, { timeout: 3000, interval: 50, timeoutMsg: 'Tab erreicht den Knopf zum Entfernen nicht.' })
        expect(await browser.execute(() => document.activeElement.closest('li').querySelector('input').value)).toBe('Geschlossen')
        await expect(closedRow.$('button.remove')).toHaveAttribute('aria-disabled', 'true')
        await expect(closedRow.$('button.remove')).toHaveAttribute('aria-label', expect.stringContaining('bleibt'))
        await browser.keys(Key.Enter)
        await expect($$('dialog[open] li.column-row')).toBeElementsArrayOfSize(6)
        const root = $('dialog[open] input')
        await root.setValue('../außen')
        await expect($('#workflow-root-state')).toHaveText(expect.stringContaining('ungültig'))
        await root.setValue('docs/fehlt')
        await expect($('#workflow-root-state')).toHaveText(expect.stringContaining('gibt es nicht'))
        // Einen fehlenden Ordner legt „Neues Feature“ an: Speichern geht trotzdem.
        await expect($('dialog[open]').$('button*=Speichern')).toBeEnabled()
        await root.setValue('docs/features')
        await expect($('#workflow-root-state')).toHaveText(expect.stringContaining('Ordner gefunden.'))
        await $('input[aria-label="Name der Spalte 4"]').setValue('Umsetzen')
        // Ohne Sessions: „Neues Feature“ und „Neues Ticket“ legen nur Dateien an.
        await $('dialog[open]').$('label*=„Neues Feature“ gleich').click()
        await $('dialog[open]').$('label*=„Neues Ticket“ gleich').click()
        // Die erste Nachricht steht in den Vorlagen (session-templates/06): Der Reiter „Workflow“ hat kein Prompt-Feld mehr.
        expect(await browser.execute(() => document.querySelectorAll('#workflow-panel-workflow textarea').length)).toBe(0)
        await $('dialog[open]').$('button*=Speichern').click()
        await expect($('button.feature-row*=Gamma')).toBeDisplayed()
        await $('button*=Neues Feature').click()
        await $('dialog[open] input').setValue('Delta')
        await $('dialog[open]').$('button*=Feature anlegen').click()
        await expect($('h1=Delta')).toBeDisplayed()
        await expect($('.start-terminal')).not.toBeExisting()
        expect(await readdir(join(project, 'docs', 'features', 'delta', 'issues'))).toEqual([])
        await $('button*=Neues Ticket').click()
        await expect($('dialog[open]').$('label*=Session am Ticket starten').$('input')).not.toBeChecked()
        await $('dialog[open] input').setValue('Eins')
        await $('dialog[open]').$('button*=Ticket anlegen').click()
        await expect($('aside.ticket-details h2')).toHaveText('#01 Eins')
        await expect($('.start-terminal')).not.toBeExisting()
        expect(await readFile(join(project, 'docs', 'features', 'delta', 'issues', '01-eins.md'), 'utf8')).not.toContain('sessions:')
        await backToFeatures()

        // Erst auf die Startseite wechseln, dann das Projektfenster schließen: Der Treiber
        // braucht ein offenes Fenster, sonst fehlt ihm der Kontext (Windows in CI).
        startWindow = await showStartPage()
        await browser.electron.execute((electron, start) => electron.BrowserWindow.getAllWindows()
          .filter((window) => window.getTitle() !== start).forEach((window) => window.close()), startTitle)
        await expectWindows(startTitle)
        await openProject()
        await $('button*=Features').click()
        await $('button.feature-row*=Gamma').click()
        await expect($('section.column*=Umsetzen').$('.ticket-id=#01')).toBeDisplayed()
      } finally {
        // Zurücksetzen für die anderen Fälle.
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'profile', 'workflow.json'), { force: true })
      }
    })

    it('merkt sich „Danach gleich eine Session starten“ je Dialog und lässt das Board beim Start stehen (workflow-board/39)', async () => {
      // Mit diesem Auftrag gelingt `claude --bg` in der nachgebauten Plattform ohne Rückfrage (tests/fakes/platform.ts).
      await mkdir(minimapDir, { recursive: true })
      await writeFile(join(minimapDir, 'workflow.json'), JSON.stringify({ version: 1, prompt: 'langsamer Start' }))
      await openProject()
      const settingsFile = join(await browser.electron.execute((electron) => electron.app.getPath('userData')), 'settings.json')
      await $('button*=Features').click()
      await $('button.feature-row*=Alpha').click()
      await expect($('h1=Alpha')).toBeDisplayed()
      const ticketBox = () => $('dialog[open]').$('label*=Session am Ticket starten').$('input')
      const openTicketDialog = async () => {
        await closeDetails()
        await $('.board-page').$('button*=Neues Ticket').click()
        await expect($('dialog[open] h1')).toHaveText('Neues Ticket')
      }
      const openBugDialog = async () => {
        await closeDetails()
        await $('.board-page .new-split .more').click()
        await $('.board-page').$('button[role="menuitem"]*=Neuer Bug').click()
        await expect($('dialog[open] h1')).toHaveText('Neuer Bug')
      }
      const setBox = async (on) => {
        if ((await ticketBox().isSelected()) !== on) await ticketBox().click()
        if (on) await expect(ticketBox()).toBeChecked()
        else await expect(ticketBox()).not.toBeChecked()
      }

      // „Neues Ticket“ mit Session: Das Board bleibt, die Karte sagt „Session startet …“, dann zeigt sie die Session.
      await openTicketDialog()
      await setBox(true)
      await $('dialog[open] input[type="text"]').setValue('Hintergrund')
      // Der Pfeil öffnet die Auswahl über dem Dialog; Esc führt zurück in „Neues Ticket“ (session-templates/05).
      await $('dialog[open]').$('button[aria-label="Vorlage wählen …"]').click()
      await expect($('dialog.template-picker')).toBeDisplayed()
      await expect($('dialog.template-picker')).toHaveText(expect.stringContaining('Für das neue Ticket'))
      await expect($('dialog.template-picker textarea')).toHaveValue(expect.stringContaining('langsamer Start'))
      await browser.keys(Key.Escape)
      await expect($('dialog.template-picker')).not.toBeExisting()
      await expect($('dialog[open] h1')).toHaveText('Neues Ticket')
      await expect($('dialog[open] input[type="text"]')).toHaveValue('Hintergrund')
      await $('dialog[open]').$('button*=Anlegen + Ticket bearbeiten').click()
      await expect(card('04').$('.state.starting')).toHaveText('Session startet …')
      await expect($('h1=Alpha')).toBeDisplayed()
      await expect($('.start-terminal')).not.toBeExisting()
      await waitForFile(ticket('04-hintergrund.md'), (text) => text.includes('sessions: ["00000000-0000-4000-8000-000000000009"]'),
        'Die Session hängt nicht am Ticket.')
      await expect(card('04').$('.state.starting')).not.toBeExisting()
      await expect(card('04').$('.state.session')).toBeDisplayed()
      await expect($('h1=Alpha')).toBeDisplayed()
      // Neue Tickets stehen ohne `stage` in der Spalte von needs-triage (workflow-board/44).
      expect(await readFile(ticket('04-hintergrund.md'), 'utf8')).not.toContain('stage:')
      await expect($('section.column*=Eingang').$('.ticket-id=#04')).toBeDisplayed()
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowTicketSession === true, 'Die Wahl fehlt in settings.json')

      // Gemerkt: Der nächste Dialog beginnt mit der Wahl. Abbrechen merkt nichts.
      await openTicketDialog()
      await expect(ticketBox()).toBeChecked()
      await ticketBox().click()
      await dismiss()
      await openTicketDialog()
      await expect(ticketBox()).toBeChecked()
      // Ohne Session angelegt: ab jetzt abgewählt.
      await setBox(false)
      await $('dialog[open] input[type="text"]').setValue('Ohne')
      await $('dialog[open]').$('button*=Ticket anlegen').click()
      await expect(details().$('h2')).toHaveText('#05 Ohne')
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowTicketSession === false, 'Die neue Wahl fehlt in settings.json')
      await openTicketDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()

      // „Neuer Bug“ merkt sich seine Wahl getrennt.
      await openBugDialog()
      const bugBefore = await ticketBox().isSelected()
      await setBox(!bugBefore)
      await dismiss()
      await openBugDialog()
      await setBox(false)
      await $('dialog[open] input[type="text"]').setValue('Bug ohne Session')
      await $('dialog[open]').$('label*=Was passiert').$('textarea').setValue('Etwas.')
      await $('dialog[open]').$('button*=Bug anlegen').click()
      await expect(details().$('h2')).toHaveText('#06 Bug ohne Session')
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowBugSession === false, 'Die Wahl für Bugs fehlt in settings.json')
      // Ticket wieder an: Der Bug bleibt aus.
      await openTicketDialog()
      await setBox(true)
      await $('dialog[open] input[type="text"]').setValue('Sieben')
      // Ohne Start: Der Haken zählt erst beim Anlegen. Hier bleibt es bei der Wahl, gemerkt wird sie trotzdem nicht.
      await dismiss()
      await openBugDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()
      await openTicketDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()
      const settings = JSON.parse(await readFile(settingsFile, 'utf8'))
      expect([settings.workflowTicketSession, settings.workflowBugSession]).toEqual([false, false])
    })

    it('nimmt die Konfiguration aus .minimap/workflow.json und legt sie dort an (workflow-board/41)', async () => {
      const repoFile = join(minimapDir, 'workflow.json')
      await openProject()
      await $('button*=Features').click()
      await $('button*=Workflow konfigurieren').click()
      const source = () => $('dialog[open] .config-source')
      await expect(source().$('.where')).toHaveText('Nur auf diesem Rechner')
      await source().$('button=Im Repository speichern').click()
      await expect(source().$('.source-result')).toHaveText('Die Konfiguration liegt jetzt in .minimap/workflow.json.')
      await expect(source().$('.where')).toHaveText('Liegt im Repository: .minimap/workflow.json')
      const stored = JSON.parse(await readFile(repoFile, 'utf8'))
      expect(stored.version).toBe(1)
      expect(stored.columns.map(({ id }) => id)).toEqual(['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'])
      await dismiss()
      await expect($('dialog[open]')).not.toBeExisting()

      // Änderungen an der Datei von außen gelten: eigene Spalten im Board.
      await writeFile(repoFile, JSON.stringify({
        version: 1,
        columns: [
          { id: 'inbox', title: 'Posteingang', color: 'slate' },
          { id: 'ready', title: 'Startklar', color: 'teal' },
          { id: 'closed', title: 'Erledigt', color: 'stone' }
        ],
        mapping: { 'needs-triage': 'inbox', 'needs-info': 'inbox', 'ready-for-agent': 'ready', resolved: 'closed' }
      }, null, 2))
      await $('button.feature-row*=Alpha').click()
      await expect($('section.column*=Startklar').$('.ticket-id=#02')).toBeDisplayed()
      await expect($('section.column*=Posteingang').$('.ticket-id=#03')).toBeDisplayed()
      await expect($('section.column*=Erledigt').$('.ticket-id=#01')).toBeDisplayed()
      await expect($('section.column*=Bereit')).not.toBeExisting()

      // Eine kaputte Datei: Es gilt die lokale, der Dialog sagt es rot.
      await writeFile(repoFile, '{ kaputt')
      await expect($('section.column*=Bereit').$('.ticket-id=#02')).toBeDisplayed()
      await backToFeatures()
      await $('button*=Workflow konfigurieren').click()
      await expect(source().$('.config-notice.error')).toHaveText(
        '.minimap/workflow.json lässt sich nicht lesen. Es gilt die Konfiguration auf diesem Rechner.')
      await expect(source().$('.where')).toHaveText('Nur auf diesem Rechner')
      await expect(source().$('button=Im Repository speichern')).not.toBeExisting()
      await browser.keys(Key.Escape)
      expect(await readFile(repoFile, 'utf8')).toBe('{ kaputt')
    })

    it('legt im Reiter „Vorlagen“ eine Vorlage an, die ihr Einstieg anbietet, und löscht sie wieder (session-templates/06)', async () => {
      const file = join(minimapDir, 'templates', 'mein-bug-check.md')
      const dialog = () => $('dialog[open]')
      const editor = () => dialog().$('.config-templates .editor')
      await openProject()
      await $('button*=Features').click()
      await $('button*=Workflow konfigurieren').click()
      await dialog().$('button[role="tab"]=Vorlagen').click()
      await expect(dialog().$('button[role="tab"]=Vorlagen')).toHaveAttribute('aria-selected', 'true')
      // Noch keine Datei: Die Vorgaben stehen in der Liste, dazu „Vorlagen anlegen …“.
      await expect(dialog().$('.template-list')).toHaveText(expect.stringContaining('Bug-Diagnose'))
      await expect(dialog().$('button=Vorlagen anlegen …')).toBeDisplayed()

      await dialog().$('button*=Neue Vorlage').click()
      await editor().$('label*=Name').$('input').setValue('Mein Bug-Check')
      // Die ID folgt dem Namen; ins Repository statt lokal.
      await editor().$('label*=Gespeichert').$('select').selectByAttribute('value', 'repo')
      await expect(editor().$('code.path')).toHaveText('.minimap/templates/mein-bug-check.md')
      // Auch der Einstieg „Session ohne Feature“ (session-templates/07) hat eine Zeile, ohne stillen Standard.
      const sessionOffer = editor().$('input[aria-label="An „Session ohne Feature“ anbieten"]')
      await sessionOffer.click()
      await expect(editor().$('//div[contains(@class, "entry-row")][.//label[contains(., "Session ohne Feature")]]'))
        .toHaveText(expect.stringContaining('Standard: keine'))
      await sessionOffer.click()
      await editor().$('input[aria-label="An „Neuer Bug“ anbieten"]').click()
      await editor().$('button[aria-label="Für „Neuer Bug“ zum Standard machen"]').click()
      await expect(editor().$('//div[contains(@class, "entry-row")][.//label[contains(., "Neuer Bug")]]').$('.chip.standard')).toHaveText('Standard')
      await editor().$('#template-prompt').setValue('/diagnosing-bugs {{datei}}')
      // Der Fuß gehört dem Reiter: „Vorlage speichern“ schreibt nur die Vorlage.
      await dialog().$('button*=Vorlage speichern').click()
      // Erste eigene Vorlage: die Frage nach den Vorgaben (session-templates/09), hier nur diese Vorlage.
      await dialog().$('button=Nein, nur diese Vorlage').click()
      await waitForFile(file, (text) => text.includes('name: "Mein Bug-Check"'), 'Die Vorlage wurde nicht geschrieben')
      expect(await readFile(file, 'utf8')).toBe(
        '---\nname: "Mein Bug-Check"\ndescription: ""\nentries:\n  - ticket\n  - new-bug\ndefault:\n  - new-bug\n---\n\n/diagnosing-bugs {{datei}}\n')
      const item = dialog().$('.template-list').$('button*=Mein Bug-Check')
      await expect(item).toHaveText(expect.stringContaining('Repo'))
      await expect(item).toHaveText(expect.stringContaining('Standard'))
      await expect(item).toHaveAttribute('aria-current', 'true')
      await browser.keys(Key.Escape)
      await expect($('dialog[open]')).not.toBeExisting()

      // „Neuer Bug“ startet jetzt mit ihr; die Auswahl bietet sie an.
      await $('button.feature-row*=Alpha').click()
      await expect($('h1=Alpha')).toBeDisplayed()
      await $('.board-page .new-split .more').click()
      await $('.board-page').$('button[role="menuitem"]*=Neuer Bug').click()
      await expect(dialog().$('h1')).toHaveText('Neuer Bug')
      const startBox = dialog().$('label*=Session am Ticket starten').$('input')
      if (!(await startBox.isSelected())) await startBox.click()
      await dialog().$('input[type="text"]').setValue('Absturz')
      await dialog().$('label*=Was passiert').$('textarea').setValue('Die App stürzt beim Start ab.')
      await expect(dialog().$('button*=Anlegen + Mein Bug-Check')).toBeDisplayed()
      await dialog().$('button[aria-label="Vorlage wählen …"]').click()
      const picker = $('dialog.template-picker')
      await expect(picker).toHaveText(expect.stringContaining('Mein Bug-Check'))
      await expect(picker.$('textarea')).toHaveValue(expect.stringContaining('/diagnosing-bugs'))
      await browser.keys(Key.Escape)
      await expect(picker).not.toBeExisting()
      await dismiss()

      // Löschen fragt erst und entfernt dann die Datei.
      await backToFeatures()
      await $('button*=Workflow konfigurieren').click()
      await dialog().$('button[role="tab"]=Vorlagen').click()
      await dialog().$('.template-list').$('button*=Mein Bug-Check').click()
      // Von außen geändert, während der Entwurf geändert ist: Der Reiter sagt es und überschreibt nicht.
      await editor().$('#template-prompt').setValue('Mein Entwurf')
      const outside = (await readFile(file, 'utf8')).replace('/diagnosing-bugs {{datei}}', 'Von außen geändert')
      await writeFile(file, outside)
      await expect(editor().$('.note*=außerhalb geändert')).toBeDisplayed()
      expect(await readFile(file, 'utf8')).toBe(outside)
      await editor().$('button=Neu laden').click()
      await expect(editor().$('#template-prompt')).toHaveValue('Von außen geändert')
      expect(await readFile(file, 'utf8')).toBe(outside)
      await editor().$('button=Vorlage löschen').click()
      await expect(editor().$('.remove-confirm')).toHaveText(expect.stringContaining('„Mein Bug-Check“ löschen?'))
      await editor().$('button=Löschen').click()
      await browser.waitUntil(() => readFile(file).then(() => false, () => true), { timeoutMsg: 'Die Datei ist noch da' })
      await expect(dialog().$('.template-list')).not.toHaveText(expect.stringContaining('Mein Bug-Check'))
      await browser.keys(Key.Escape)
      await expect($('dialog[open]')).not.toBeExisting()
    })

    it('fragt beim ersten eigenen Speichern, ob die Vorgaben mit angelegt werden, und legt sie bei „Ja“ am selben Ort an (session-templates/09)', async () => {
      const templatesDir = join(minimapDir, 'templates')
      const file = join(templatesDir, 'mein-check.md')
      const dialog = () => $('dialog[open]')
      const editor = () => dialog().$('.config-templates .editor')
      await openProject()
      await $('button*=Features').click()
      await $('button*=Workflow konfigurieren').click()
      await dialog().$('button[role="tab"]=Vorlagen').click()
      await dialog().$('button*=Neue Vorlage').click()
      await editor().$('label*=Name').$('input').setValue('Mein Check')
      await editor().$('label*=Gespeichert').$('select').selectByAttribute('value', 'repo')
      await editor().$('#template-prompt').setValue('Prüfe {{ticket}}.')
      // Die Frage kommt vor dem Schreiben und nennt den Einstieg, der seine Vorgaben verlöre.
      await dialog().$('button*=Vorlage speichern').click()
      const question = editor().$('.note*=erste Vorlage als Datei')
      await expect(question).toBeDisplayed()
      await expect(question).toHaveText(expect.stringContaining('bei Ticket nicht mehr'))
      await expect(question).toHaveText(expect.stringContaining('im Repository'))
      expect(await readdir(templatesDir).catch(() => [])).toEqual([])
      // „Abbrechen“ schreibt nichts.
      await question.$('button=Abbrechen').click()
      await expect(question).not.toBeExisting()
      expect(await readdir(templatesDir).catch(() => [])).toEqual([])
      // „Ja“: erst die Vorlage, dann die Vorgaben daneben; die Vorlage bleibt, wie sie ist.
      await dialog().$('button*=Vorlage speichern').click()
      await question.$('button=Ja, mit anlegen').click()
      // Erst wenn die Meldung da ist, sind alle Dateien geschrieben.
      await expect(editor().$('.saved-note')).toHaveText(expect.stringContaining('13 Vorlagen angelegt'))
      const names = (await readdir(templatesDir)).sort()
      expect(names).toContain('mein-check.md')
      expect(names).toContain('grilling.md')
      expect(names).toContain('worktree-vorbereiten.md')
      expect(names).toHaveLength(14)
      const text = await readFile(file, 'utf8')
      expect(text).toContain('name: "Mein Check"')
      expect(text).toContain('Prüfe {{ticket}}.')
      await expect(editor().$('.saved-note')).toHaveText(expect.stringContaining('Vorlage „Mein Check“ gespeichert.'))
      await expect(dialog().$('.template-list')).toHaveText(expect.stringContaining('Grilling'))
      // Es gibt jetzt Dateien: Die Frage kommt nicht wieder.
      await editor().$('#template-prompt').setValue('Prüfe {{ticket}} genau.')
      await dialog().$('button*=Vorlage speichern').click()
      await waitForFile(file, (content) => content.includes('genau'), 'Die Änderung wurde nicht gespeichert')
      await expect(editor().$('.note*=erste Vorlage als Datei')).not.toBeExisting()
      await browser.keys(Key.Escape)
      await expect($('dialog[open]')).not.toBeExisting()
    })

    it('füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor (session-templates/07)', async () => {
      await openProject()
      // Esc in der Auswahl ist verbraucht: Wer im Fenster danach auf Esc hört (etwa der Filter des Rasters), lässt es.
      await browser.execute(() => {
        window.minimapEscapes = []
        window.minimapEscapeSpy = (event) => { if (event.key === 'Escape') window.minimapEscapes.push(event.defaultPrevented) }
        window.addEventListener('keydown', window.minimapEscapeSpy)
      })
      try {
        const arrow = $('.new-card button[aria-label="Vorlage wählen …"]')
        const picker = $('dialog.template-picker')
        const form = $('dialog.new-session-dialog')
        await arrow.click()
        await expect(picker.$('h1')).toHaveText('Neue Session mit Vorlage')
        await expect(picker).toHaveText(expect.stringContaining('Ohne Feature.'))
        // Der Pfeil liegt über der Fläche von „Neue Session“: Er startet keine Session.
        await expect($('.start-steps')).not.toExist()
        // Die Vorgaben für „Session ohne Feature“, keine davon ist Standard.
        expect(await picker.$$('.option-name').map((name) => name.getText()))
          .toEqual(['Grilling ohne Ticket', 'Idee zu Feature', 'Recherche ohne Ticket', 'Worktree vorbereiten'])
        await expect(picker.$('.chip.standard')).not.toExist()
        await expect(picker.$('textarea')).toHaveValue(expect.stringMatching(/^\/grilling\n\n/))
        await browser.keys(Key.Escape)
        await expect(picker).not.toBeExisting()
        expect(await browser.execute(() => window.minimapEscapes)).toEqual([true])
        await expect(arrow).toBeFocused()
        await expect(form).not.toExist()

        // „Weiter“ öffnet „Neue Session“ mit dem (geänderten) Prompt; Ordner und Modell bleiben wählbar.
        await arrow.click()
        await picker.$('label*=Worktree vorbereiten').click()
        await expect(picker.$('textarea')).toHaveValue(expect.stringContaining('Bereite diesen Ordner für die Arbeit vor.'))
        await picker.$('textarea').setValue('Bereite den Worktree vor, dann warte.')
        await picker.$('button*=Weiter').click()
        await expect(picker).not.toBeExisting()
        await expect(form).toBeDisplayed()
        await expect(form.$('textarea')).toHaveValue('Bereite den Worktree vor, dann warte.')
        await expect(form.$('.ticket-preset')).not.toExist()
        await expect(form.$('.caption=Startordner')).toBeDisplayed()
        await expect(form.$$('select')[0]).toBeDisplayed()
        await browser.keys(Key.Escape)
        await expect(form).not.toExist()

        // Der Knopf daneben öffnet den Dialog wie bisher mit leerem Prompt.
        await $('button.new-options').click()
        await expect(form).toBeDisplayed()
        await expect(form.$('textarea')).toHaveValue('')
        await browser.keys(Key.Escape)
        await expect(form).not.toExist()
      } finally {
        await browser.execute(() => window.removeEventListener('keydown', window.minimapEscapeSpy))
      }
    })

    it('öffnet über „Mit Optionen…“ den Dialog mit Ticket-Block und fragt vor einem Start bei laufender Session (session-templates/11)', async function () {
      // *frei* gilt erst nach fünf Sekunden; dazu zwei Starts.
      this.timeout(120_000)
      const agents = await readFile(agentsFile, 'utf8')
      const zwei = ticket('02-zwei.md')
      try {
        await openProject()
        await $('button*=Features').click()
        await $('button.feature-row*=Alpha').click()
        await expect($('h1=Alpha')).toBeDisplayed()
        const before = await readFile(zwei, 'utf8')

        // Im Auswahldialog neben „Session starten“ ein sichtbarer zweiter Knopf; der geänderte Prompt geht mit.
        await card('02').$('button[aria-label="Vorlage wählen …"]').click()
        const picker = $('dialog.template-picker')
        await expect(picker).toBeDisplayed()
        await expect(picker.$('button[type="submit"]')).toHaveText(expect.stringContaining('Session starten'))
        await picker.$('textarea').setValue('Eigener Auftrag für #02')
        await picker.$('button=Mit Optionen…').click()
        await expect($('dialog.template-picker')).not.toBeExisting()
        const form = $('dialog.new-session-dialog')
        await expect(form).toBeDisplayed()
        await expect(form.$('textarea')).toHaveValue('Eigener Auftrag für #02')
        // Der Ticket-Block wie früher: Ticket, Wechsel in die Zielspalte der Vorlage, Ordner und Optionen wählbar.
        await expect(form.$('.ticket-path')).toHaveText(expect.stringContaining('.scratch/alpha/issues/02-zwei.md'))
        await expect(form.$('.move-ticket')).toHaveText(expect.stringContaining('Bauen'))
        await expect(form.$('.move-ticket input')).toBeChecked()
        await expect(form.$('.linked-notice')).not.toBeExisting()
        await expect(form.$('button.options-summary')).toBeDisplayed()
        await browser.keys(Key.Escape)
        await expect($('dialog.new-session-dialog')).not.toBeExisting()
        expect(await readFile(zwei, 'utf8')).toBe(before)

        // Alt+Klick auf den Start überspringt die Auswahl: derselbe Dialog mit der Standard-Vorlage; der Tooltip sagt es.
        await expect(card('02').$('button.main')).toHaveAttribute('title', expect.stringContaining('Alt+Klick: mit Optionen'))
        await browser.action('key').down(Key.Alt).perform(true)
        try {
          await card('02').$('button.main').click()
        } finally {
          await browser.action('key').up(Key.Alt).perform()
        }
        await expect(form).toBeDisplayed()
        await expect(form.$('textarea')).toHaveValue(expect.stringContaining('.scratch/alpha/issues/02-zwei.md'))
        await expect(form.$('.move-ticket input')).toBeChecked()
        await browser.keys(Key.Escape)
        await expect($('dialog.new-session-dialog')).not.toBeExisting()
        expect(await readFile(zwei, 'utf8')).toBe(before)

        // Eine laufende Session am Ticket: im Hintergrund, nach fünf Sekunden *frei*. Die Karte bietet Öffnen und Start.
        const live = { sessionId: '00000000-0000-4000-8000-000000000003', id: 'rueckfrage11', kind: 'background',
          status: 'idle', cwd: project, startedAt: Date.now() }
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), live]))
        await writeFile(zwei, `---
sessions: ["${live.sessionId}"]
---
${before}`)
        await expect(card('02').$('.state.session')).toHaveText(expect.stringContaining('frei'), { wait: 20_000 })
        const linked = await readFile(zwei, 'utf8')
        const question = $('dialog[open]')

        // Ein Klick auf den Start fragt erst; „Abbrechen“ tut nichts und gibt den Fokus zurück.
        await card('02').$('button.main').click()
        await expect(question.$('h1')).toHaveText('#02 hat schon eine laufende Session')
        await expect(question.$('button*=Zur Session wechseln')).toBeFocused()
        await expect(question.$('button*=Trotzdem neue starten')).toBeDisplayed()
        await question.$('button*=Abbrechen').click()
        await expect($('dialog[open]')).not.toBeExisting()
        await expect(card('02').$('button.main')).toBeFocused()
        expect(await readFile(zwei, 'utf8')).toBe(linked)

        // Dasselbe in den Details; Esc bricht ab.
        await openCard('02')
        await expect(details().$('h2')).toHaveText('#02 Zwei')
        await details().$('footer').$('button.main').click()
        await expect(question.$('h1')).toHaveText('#02 hat schon eine laufende Session')
        await browser.keys(Key.Escape)
        await expect($('dialog[open]')).not.toBeExisting()
        expect(await readFile(zwei, 'utf8')).toBe(linked)

        // „Zur Session wechseln“ öffnet die laufende Session.
        await details().$('footer').$('button.main').click()
        await question.$('button*=Zur Session wechseln').click()
        await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
        await expect(backToGrid()).toHaveText('Board Alpha')
        await backToGrid().click()
        await expect($('h1=Alpha')).toBeDisplayed()

        // „Trotzdem neue starten“ startet eine zweite Session am Ticket.
        await closeDetails()
        await card('02').$('button.main').click()
        await question.$('button*=Trotzdem neue starten').click()
        await expect($('.start-terminal')).toBeDisplayed()
        // Die nachgebaute CLI fragt nach dem Vertrauen: Nein. So bleibt das Ticket, wie es ist.
        await browser.waitUntil(async () => (await browser.execute(() =>
          document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
        await browser.keys('n')
        await expect($('.start-steps li.failed')).toBeDisplayed()
        expect(await readFile(zwei, 'utf8')).toBe(linked)
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    it('hängt Bilder an einen neuen Bug und zeigt sie in den Details (workflow-board/42)', async () => {
      const images = [join(process.env.MINIMAP_E2E_ROOT, 'bild-rot.png'), join(process.env.MINIMAP_E2E_ROOT, 'bild-blau.png')]
      await writeFile(images[0], solidPng(160, 100, [214, 88, 64]))
      await writeFile(images[1], solidPng(120, 90, [64, 120, 214]))
      await openProject()
      await $('button*=Features').click()
      await $('button.feature-row*=Alpha').click()
      await expect($('h1=Alpha')).toBeDisplayed()
      await $('.board-page .new-split .more').click()
      await $('.board-page').$('button[role="menuitem"]*=Neuer Bug').click()
      const form = $('dialog[open]')
      await expect(form.$('h1')).toHaveText('Neuer Bug')
      const startBox = form.$('label*=Session am Ticket starten').$('input')
      if (await startBox.isSelected()) await startBox.click()
      await form.$('input[type="text"]').setValue('Bildfehler')
      await form.$('label*=Was passiert').$('textarea').setValue('Der Knopf ist verrutscht.')
      // „Bild auswählen …“ öffnet ein verstecktes Dateifeld; der Test füllt es direkt.
      await expect(form.$('button=Bild auswählen …')).toBeDisplayed()
      for (const image of images) await form.$('input[type="file"]').addValue(image)
      await expect(form.$$('.thumbs img')).toBeElementsArrayOfSize(2)
      await expect(form.$('.thumbs img')).toHaveAttribute('alt', 'Bild 1')
      // ✕ entfernt eins; das andere bleibt.
      await form.$('button[aria-label="Bild 2 entfernen"]').click()
      await expect(form.$$('.thumbs img')).toBeElementsArrayOfSize(1)
      await form.$('input[type="file"]').addValue(images[1])
      await expect(form.$$('.thumbs img')).toBeElementsArrayOfSize(2)
      await form.$('button*=Bug anlegen').click()
      await expect(details().$('h2')).toHaveText('#04 Bildfehler')
      const assets = join(scratch, 'alpha', 'issues', 'assets')
      expect((await readdir(assets)).sort()).toEqual(['04-bildfehler-1.png', '04-bildfehler-2.png'])
      expect(await readFile(join(assets, '04-bildfehler-1.png'))).toEqual(await readFile(images[0]))
      const text = await readFile(ticket('04-bildfehler.md'), 'utf8')
      expect(text).toContain('## Was passiert\n\nDer Knopf ist verrutscht.\n\n![Screenshot 1](assets/04-bildfehler-1.png)\n')
      expect(text).toContain('![Screenshot 2](assets/04-bildfehler-2.png)')
      // Die Details zeigen die Bilder unter „Was passiert“, ohne die Markdown-Zeilen.
      await browser.waitUntil(() => browser.execute(() =>
        [...document.querySelectorAll('aside.ticket-details img')].filter((img) => img.complete && img.naturalWidth > 0).length === 2),
      { timeoutMsg: 'Die Details zeigen die Bilder nicht.' })
      await expect(details()).not.toHaveText(expect.stringContaining('![Screenshot'))
      // Ein Klick öffnet das Bild in der Vorschau.
      await details().$('img').click()
      await expect($('.file-preview')).toBeDisplayed()
      await expect($('.file-preview .path')).toHaveText(expect.stringContaining('04-bildfehler-1.png'))
    })

    it('setzt den Status über das Menü und stellt ungeklärte Tickets vor ihre Spalte (workflow-board/43, 44)', async () => {
      // #05: Eine Session setzte needs-info, `stage` nennt noch „Bauen“: Es steht trotzdem in „Klären“.
      await writeFile(ticket('05-fuenf.md'), '---\nstage: build\n---\n# 05: Fünf\n\n**Status:** needs-info — Rückfrage offen\n')
      await openProject()
      await $('button*=Features').click()
      await $('button.feature-row*=Alpha').click()
      await expect($('section.column*=Klären').$('.ticket-id=#05')).toBeDisplayed()
      await expect($('section.column*=Bauen').$('.ticket-id=#05')).not.toBeExisting()

      // Das Statuswort in den Details ist ein Menü.
      await card('03').$('.card-title').click()
      await expect(details().$('h2')).toHaveText(expect.stringContaining('#03 Drei'))
      const toggle = details().$('button.status-toggle')
      await expect(toggle).toHaveAttribute('aria-haspopup', 'menu')
      await toggle.click()
      const menu = details().$('[role="menu"]')
      await expect(menu).toBeDisplayed()
      const items = await menu.$$('[role="menuitemradio"]').map(async (item) => [
        (await item.getText()).trim(), await item.getAttribute('aria-checked')])
      expect(items.map(([word]) => word)).toEqual(['ungeklärt', 'wartet auf Angaben', 'bereit für Agent', 'für Menschen', 'verworfen'])
      expect(items.find(([, checked]) => checked === 'true')?.[0]).toBe('wartet auf Angaben')
      await menu.$('[role="menuitemradio"]*=bereit für Agent').click()
      await waitForFile(ticket('03-drei.md'), (text) => text.includes('**Status:** ready-for-agent\n'), '#03 hat den Status nicht')
      await expect($('section.column*=Bereit').$('.ticket-id=#03')).toBeDisplayed()
      await expect(details().$('#ticket-column')).toHaveValue('ready')

      // #05: Die Wahl entfernt `stage`, der Kommentar hinter dem Status bleibt; die Karte folgt dem Status.
      await openCard('05')
      await expect(details().$('#ticket-column')).not.toBeExisting()
      await details().$('button.status-toggle').click()
      await details().$('[role="menu"]').$('[role="menuitemradio"]*=für Menschen').click()
      await waitForFile(ticket('05-fuenf.md'), (text) => text.includes('**Status:** ready-for-human — Rückfrage offen') &&
        !text.includes('stage:'), '#05 hat den Status nicht oder behält stage')
      await expect($('section.column*=Nachprüfen').$('.ticket-id=#05')).toBeDisplayed()
    })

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

  it('zeigt den Start in einem Rahmen und lässt Claude Code dort nach dem Vertrauen fragen', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const question = () => $('.start-terminal')
    /** Was das Terminal zeigt, als Text. */
    const shown = () => browser.execute(() =>
      document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')
    try {
      await openProject()
      await $('button*=Neue Session').click()
      // Der Rahmen steht sofort und sieht aus wie eine Session.
      await expect($('.fullscreen:not(.hidden) .bar .status-word')).toHaveText('startet')
      await expectLive('Session wird gestartet …')
      await expect($('.start-steps li.done')).toHaveText(expect.stringContaining('Startordner geprüft'))
      const before = await rectsOfSession()
      await capture('start-schritte')
      // Im Raster steht die neue Session als Kachel, ohne Meldung in der Ecke.
      await backToGrid().click()
      await expect($('.starting-tile .status-word')).toHaveText('startet')
      await expect($('.starting-tile .step')).toHaveText('Session wird gestartet …')
      await expect($('.operation-stack')).not.toExist()

      // Ohne Bestätigung geht es gleich ins Terminal, auch vom Raster aus, im selben Rahmen.
      await expect(question()).toBeDisplayed()
      await browser.waitUntil(async () => (await shown()).includes('Vertraust du diesem Ordner?'))
      expect(await rectsOfSession()).toEqual(before)
      await expect($('button=Befehl kopieren')).not.toExist()

      // Ablehnen: keine Session, die Meldung steht am Schritt, die Bestätigung wieder zur Wahl.
      await browser.keys('n')
      await expect($('.start-steps li.failed')).toHaveText(expect.stringContaining('Session konnte nicht gestartet werden'))
      await expect($('.start-steps .failure .reason')).toHaveText(expect.stringContaining('ohne neue Session aufgehört'))
      // Der Fehler steht genau einmal im Live-Bereich, mit seinem Schritt (T17).
      await browser.waitUntil(async () => (await liveText()).includes('ohne neue Session aufgehört'))
      expect(await liveText()).toMatch(/^Session konnte nicht gestartet werden: /)
      expect(await timesAnnounced('ohne neue Session aufgehört')).toBe(1)
      await expect(question()).not.toExist()
      await expect($('.start-steps').$('button=Erneut versuchen')).toBeDisplayed()
      expect(await rectsOfSession()).toEqual(before)
      await capture('start-gescheitert')

      await $('button=In Minimap bestätigen').click()
      await browser.waitUntil(async () => (await shown()).includes('Vertraust du diesem Ordner?'))
      await browser.keys('j')
      // Die neue Session öffnet sich im selben Rahmen mit ihrem Terminal.
      await expect(question()).not.toExist()
      await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
      await browser.waitUntil(async () => (await readFile(agentsFile, 'utf8')).includes('vertraut1'))
      expect(await rectsOfSession()).toEqual(before)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('behält die Größe des Terminals beim Umzug zwischen Kachel und Vollbild', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'umzug', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    /** Spalten und Zeilen des Terminals an dieser Stelle. */
    const sizeAt = (selector) => browser.execute((where) => {
      const terminal = document.querySelector(where)?.minimapTerminal
      return terminal && { cols: terminal.cols, rows: terminal.rows }
    }, selector)
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${running.id}`)
      await browser.waitUntil(() => readFile(fixture).then(() => true, () => false))
      await browser.waitUntil(async () => !!(await sizeAt('article.has-live .host')))
      const inTile = await sizeAt('article.has-live .host')
      await $('article.has-live button.open-session').click()
      await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
      expect(await sizeAt('.terminal-frame .host')).toEqual(inTile)
      await backToGrid().click()
      await browser.waitUntil(async () => !!(await sizeAt('article.has-live .host')))
      expect(await sizeAt('article.has-live .host')).toEqual(inTile)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('zeigt nach Platzhaltern und synchronisierter Ausgabe das Bild und zeichnet nach einer Größenänderung neu (Feinschliff 21)', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    // `echt` in terminal-fixture.cjs: Platzhalter, dann jedes Bild in ESC[?2026h … ESC[?2026l.
    const running = {
      sessionId: '00000000-0000-4000-8000-000000002121', id: 'echt21', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    /** Was das Terminal im Vollbild zeigt, und seine Größe. */
    const screen = () => browser.execute(() => {
      const terminal = document.querySelector('.terminal-frame .host')?.minimapTerminal
      if (!terminal) return undefined
      const buffer = terminal.buffer.active
      const lines = []
      for (let row = 0; row < buffer.length; row += 1) lines.push(buffer.getLine(row)?.translateToString(true) ?? '')
      return { text: lines.join('\n'), size: `${terminal.cols}x${terminal.rows}` }
    })
    const drawnAtSize = async () => {
      const shown = await screen()
      return !!shown && shown.text.includes(`Größe ${shown.size}`)
    }
    const windowSize = () => browser.electron.execute((electron) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht'))?.getSize())
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Die Kachel dieser Session: Ihr Terminal zeigt schon ein Bild der Vorlage. Eine Kachel
      // aus dem Fall davor kann noch kurz stehen, bis die Liste der Sessions neu kommt.
      const tile = await browser.waitUntil(() => browser.execute(() => [...document.querySelectorAll('article.has-live')]
        .findIndex((article) => {
          const buffer = article.querySelector('.host')?.minimapTerminal?.buffer.active
          if (!buffer) return false
          for (let row = 0; row < buffer.length; row += 1) if (buffer.getLine(row)?.translateToString(true).includes('Größe ')) return true
          return false
        })).then((index) => (index >= 0 ? index + 1 : false)), { timeout: 20_000, timeoutMsg: 'Keine Kachel zeigt das Bild der Vorlage.' })
      await $$('article.has-live')[tile - 1].$('button.open-session').click()
      await browser.waitUntil(drawnAtSize, { timeout: 20_000 }).catch(async () => {
        const tiles = await browser.execute(() => [...document.querySelectorAll('article.has-live')].map((tile) => tile.querySelector('h2')?.textContent.trim()))
        throw new Error(`Das Bild nach den Platzhaltern fehlt. Terminal: ${JSON.stringify(await screen())}; Kacheln: ${JSON.stringify(tiles)}`)
      })
      const first = await screen()
      // Die Platzhalter stehen nicht mehr im Terminal, und die Fläche davor ist weg.
      expect(first.text).not.toContain('Starting background service')
      expect(first.text).not.toContain('Attaching')
      await expect($('.terminal-frame .surface')).not.toExist()

      const [width, height] = await windowSize()
      await browser.electron.execute((electron, w, h) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht')).setSize(w, h), width - 240, height - 120)
      try {
        await browser.waitUntil(async () => (await screen()).size !== first.size, { timeoutMsg: 'Das Terminal ändert seine Größe nicht.' })
        await browser.waitUntil(drawnAtSize, { timeoutMsg: 'Nach der Größenänderung zeichnet attach nicht neu.' })
      } finally {
        await browser.electron.execute((electron, w, h) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht'))?.setSize(w, h), width, height)
      }
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Feinschliff 10: Was über dem Terminal liegt, in Pixeln, bei 1200 × 800.
  it('misst die Leisten über dem Terminal im Vollbild', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'leisten10', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const shots = process.env.MINIMAP_E2E_SHOTS10
    const shoot = async (name) => {
      if (!shots) return
      await mkdir(shots, { recursive: true })
      await browser.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
      try {
        await browser.pause(300)
        await browser.saveScreenshot(join(shots, `${name}.png`))
      } finally {
        await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Die Kachel dieser Session, am Namen erkannt. Eine Kachel aus dem Fall davor kann noch
      // kurz stehen, bis die Liste der Sessions neu kommt; sie zu öffnen scheitert.
      const tile = $(`//article[contains(@class,"has-live")][.//h2[normalize-space(.)="${sessionTitles.finished}"]]`)
      await expect(tile.$('.live .xterm-screen')).toBeExisting()
      await shoot('raster')
      await tile.$('button.open-session').click()
      await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
      await browser.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
      await browser.pause(300)
      const above = await browser.execute(() => {
        const top = (selector) => document.querySelector(selector)?.getBoundingClientRect().top
        const window = 0
        return {
          frame: Math.round(top('.fullscreen:not(.hidden) .terminal-frame') - window),
          terminal: Math.round(top('.pane:not(.preview) .host') - window)
        }
      })
      await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
      console.log(`MESSUNG10 ${JSON.stringify(above)}`)
      // Die Angaben unter dem Namen beginnen nie mit „·“, auch ohne Statuswort.
      const lead = await browser.execute(() => {
        const shown = [...document.querySelectorAll('.fullscreen:not(.hidden) header.bar .facts > *')]
          .find((element) => getComputedStyle(element).display !== 'none')
        const before = shown && getComputedStyle(shown, '::before').content
        return shown?.classList.contains('status-word') ? 'status' : before
      })
      expect(['status', 'none']).toContain(lead)
      await shoot('vollbild')
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Feinschliff 10 (L3, U17): eine Session ohne Titel und ohne erste Frage, nur mit einer Antwort.
  it('nennt eine unbenannte Session überall gleich', async () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const sessionId = '00000000-0000-4000-8000-000000000010'
    const transcripts = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
    const transcript = join(transcripts, `${sessionId}.jsonl`)
    const name = 'Unbenannte Session: Ich habe die Tests angesehen und …'
    await writeFile(transcript, `${JSON.stringify({
      sessionId, cwd: project, timestamp: new Date().toISOString(), type: 'assistant',
      message: { role: 'assistant', model: 'claude-sonnet-5-5', content: [{ type: 'text',
        text: 'Ich habe die Tests angesehen und zwei Fehler gefunden.' }] }
    })}\n`)
    try {
      // Ohne Prompt listet das SDK das Transcript nicht: Die Session kommt nur
      // über ihren Hintergrund-Eintrag, wie eine eben gestartete.
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents),
        { sessionId, id: 'namenlos10', kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }]))
      await openProject()
      const tile = $(`//article[.//h2[normalize-space(.)="${name}"]]`)
      await expect(tile).toBeDisplayed()
      await tile.$('button.open-session').click()
      await expect($('header.bar h1')).toHaveText(name)
      // Das eben geöffnete Terminal holt sich den Fokus nachträglich und schließt
      // dabei eine zu früh geöffnete Liste wieder: klicken, bis sie offen bleibt und
      // den Namen zeigt. Text und Sichtbarkeit in einem Schritt, sonst schließt sie dazwischen.
      let listed = ''
      await browser.waitUntil(async () => {
        if (!(await switchPanel().isDisplayed())) await switchTrigger().click()
        listed = await browser.execute(() => document.querySelector('.context-top .switch-panel')?.textContent ?? '')
        return listed.includes(name)
      }, { timeoutMsg: 'Die Liste der Sessions ging nicht auf oder nennt die Session nicht.' })
      expect(listed).toContain(name)
      await browser.keys(Key.Escape)
      await $('.fullscreen:not(.hidden) button.split-session').click()
      await expect($(`.card*=${name.slice(0, 20)}`)).toBeDisplayed()
      // Die offene Karte nennt dazu den Grund, warum sie gesperrt ist.
      const cardTitles = await $$('.card').map((card) => card.getAttribute('title'))
      expect(cardTitles.some((title) => title.startsWith(name))).toBe(true)
      await browser.keys(Key.Escape)
      await backToGrid().click()
    } finally {
      await writeFile(agentsFile, agents)
      await rm(transcript, { force: true })
      // Die Kachel geht, sonst zählen die Fälle danach eine zu viel.
      await browser.waitUntil(async () => !(await $(`//h2[normalize-space(.)="${name}"]`).isExisting()),
        { timeoutMsg: 'Die unbenannte Session blieb im Raster.' })
    }
  })

  it('hängt zehn Sessions an, bis jede Kachel ihr Terminal zeigt', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 10 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`,
      id: `zehn${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      // Alle 100 ms: Jede Terminal-Fläche zeigt ihr Bild oder sagt, was geschieht (T1).
      await browser.execute(() => {
        window.minimapEmpty = []
        window.minimapSampler = setInterval(() => {
          for (const live of document.querySelectorAll('article .live')) {
            const shown = live.querySelector('.host:not(.waiting) .xterm-screen')
            const told = live.querySelector('.surface .step')?.textContent.trim()
            if (!shown && !told) window.minimapEmpty.push(live.closest('article').querySelector('h2')?.textContent.trim())
          }
        }, 100)
      })
      await browser.waitUntil(async () => (await $$('article.has-live')).length === 10)
      // Unter Windows warten einige erst, am Ende zeigt jede ihr Terminal.
      await browser.waitUntil(
        () => browser.execute(() => [...document.querySelectorAll('article.has-live')].every((tile) =>
          tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      const empty = await browser.execute(() => { clearInterval(window.minimapSampler); return window.minimapEmpty })
      expect(empty).toEqual([])
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  /**
   * Drei Sessions, deren `attach` kein Bild schickt, bis der Test es erlaubt
   * (`zoegert` in terminal-fixture.cjs). Unter Windows hängen zwei zugleich an
   * (`attachLimitFor`), die dritte wartet auf ihre Reihe.
   */
  async function withHeldAttaches(run) {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const held = Array.from({ length: 3 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000021${String(index).padStart(2, '0')}`,
      id: `zoegert${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() + index
    }))
    const release = join(process.env.MINIMAP_E2E_ROOT, 'eingabe-')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...held]))
      await openProject()
      // Genau diese drei: Ein neues Fenster zeigt bis zur nächsten Abfrage noch den Stand
      // von davor, etwa die zehn Sessions des Falls davor, die es nicht mehr gibt.
      await browser.waitUntil(async () => (await $$('article.has-live').length) === held.length,
        { timeoutMsg: 'Die Kacheln zeigen nicht genau die wartenden Sessions.' })
      await run({ release: () => Promise.all(held.map(({ id }) => writeFile(`${release}${id}-los`, ''))) })
    } finally {
      await writeFile(agentsFile, agents)
      await Promise.all(held.map(({ id }) => rm(`${release}${id}-los`, { force: true })))
    }
  }

  /** Die Kacheln, die „Wartet auf Verbindung …“ zeigen, und wie oft der Text darin steht. */
  const waitingTiles = () => browser.execute((text) =>
    [...document.querySelectorAll('article.has-live')]
      .map((tile) => ({ title: tile.querySelector('h2')?.textContent.trim(), times: tile.innerText.split(text).length - 1 }))
      .filter(({ times }) => times > 0), 'Wartet auf Verbindung …')

  it('zeigt auf einer wartenden Kachel einmal „Wartet auf Verbindung …“ und hängt sie an, sobald sie dran ist (Feinschliff 21)', async function () {
    if (!isWindows) this.skip()
    await withHeldAttaches(async ({ release }) => {
      await browser.waitUntil(async () => (await waitingTiles()).length > 0,
        { timeoutMsg: 'Keine Kachel wartet auf ihre Reihe.' })
      // T15: Der Text steht einmal, auf der Fläche, nicht noch in der Zeile darüber.
      for (const tile of await waitingTiles()) expect(tile.times).toBe(1)
      await release()
      await browser.waitUntil(
        () => browser.execute(() => [...document.querySelectorAll('article.has-live')].every((tile) =>
          tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))),
        { timeout: 20_000, timeoutMsg: 'Die wartende Kachel hängt nicht an.' })
      expect(await waitingTiles()).toEqual([])
    })
  })

  it('bewegt mit „weniger Bewegung“ nichts: kein Pulsieren, kein Überblenden, kein drehender Kreis (Feinschliff 21)', async () => {
    /** Laufende CSS-Animationen und Übergänge mit Dauer, für die Fehlermeldung benannt. */
    const moving = () => browser.execute(() => [
      ...document.getAnimations().map((animation) => `${animation.animationName ?? animation.transitionProperty}@${animation.effect?.target?.className}`),
      ...[...document.querySelectorAll('.host')].filter((host) => getComputedStyle(host).transitionDuration !== '0s').map(() => 'Überblenden .host')
    ])
    await withHeldAttaches(async ({ release }) => {
      // Ausdrücklich ohne die Einstellung: Wo Windows Animationen abschaltet (Server, Runner in CI),
      // meldet Chromium sie von sich aus als gesetzt.
      await browser.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      // Dann pulsiert der Rahmen der Session, die auf dich wartet: Die Prüfung sieht Bewegung.
      await browser.waitUntil(async () => (await moving()).length > 0, { timeoutMsg: 'Ohne „weniger Bewegung“ bewegt sich nichts; die Prüfung taugt nicht.' })
      await browser.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      try {
        await browser.waitUntil(async () => (await moving()).length === 0,
          { timeoutMsg: 'Mit „weniger Bewegung“ bewegt sich noch etwas.' }).catch(async (error) => {
          throw new Error(`${error.message} ${JSON.stringify(await moving())}`)
        })
        // Im Vollbild einer Session, die gerade anhängt, läuft ein Schritt: sonst mit drehendem Kreis.
        await browser.execute(() => [...document.querySelectorAll('article.has-live')]
          .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))?.querySelector('button.open-session')?.click())
        await expect($('.fullscreen:not(.hidden) .running')).toExist()
        // Eine vorhandene Session zeigt dieselbe Schrittliste wie ein Start, mit den letzten beiden Schritten (Windows-Terminal 06).
        expect(await $$('.fullscreen:not(.hidden) .start-steps .steps > li').length).toBe(2)
        expect(await moving()).toEqual([])
        await release()
        await browser.waitUntil(
          () => browser.execute(() => [...document.querySelectorAll('article.has-live')].every((tile) => !tile.querySelector('.surface'))),
          { timeout: 20_000 })
        expect(await moving()).toEqual([])
      } finally {
        await browser.sendCommand('Emulation.setEmulatedMedia', { features: [] })
      }
    })
  })

  it('lässt die offene Liste „Session wechseln“ im Fokus, wenn das Terminal dahinter fertig anhängt (Feinschliff 25)', async () => {
    await withHeldAttaches(async ({ release }) => {
      await browser.execute(() => [...document.querySelectorAll('article.has-live')]
        .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))?.querySelector('button.open-session')?.click())
      await expect($('.fullscreen:not(.hidden) .start-steps')).toExist()
      await switchTrigger().click()
      const inPanel = () => browser.execute(() => !!document.activeElement?.closest('.switch-panel'))
      await browser.waitUntil(inPanel, { timeoutMsg: 'Die Liste hat nach dem Öffnen nicht den Fokus.' })
      await release()
      await browser.waitUntil(
        () => browser.execute(() => !!document.querySelector('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-screen') &&
          !document.querySelector('.fullscreen:not(.hidden) .start-steps')),
        { timeout: 20_000, timeoutMsg: 'Das Terminal im Vollbild hängt nicht an.' })
      // Ein Takt für das Aktivieren des Terminals nach dem ersten Bild.
      await browser.pause(300)
      expect(await inPanel()).toBe(true)
      await expect(switchPanel()).toBeDisplayed()
      await browser.keys(Key.Escape)
    })
  })

  it('rechnet beim Ziehen am Fensterrand die Kacheln erst am Ende neu', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 10 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000004${String(index).padStart(2, '0')}`,
      id: `ziehen${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    const fits = () => browser.execute(() => [...document.querySelectorAll('article.has-live .host')]
      .map((host) => host.minimapFits ?? 0))
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await browser.waitUntil(
        () => browser.execute(() => {
          const tiles = [...document.querySelectorAll('article.has-live')]
          return tiles.length === 10 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
        }),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      await browser.pause(500)
      const before = await fits()
      // Wie Ziehen am Fensterrand: 30 Schritte zu je 16 ms, 8 px schmaler.
      await browser.electron.execute(async (electron, title) => {
        const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
        const bounds = window.getBounds()
        for (let step = 1; step <= 30; step++) {
          window.setBounds({ ...bounds, width: bounds.width - step * 8 })
          await new Promise((done) => setTimeout(done, 16))
        }
      }, projectName)
      await browser.pause(1_000)
      const after = await fits()
      const perTile = after.map((count, index) => count - before[index])
      console.log('FITS beim Ziehen je Kachel', JSON.stringify(perTile))
      if (isWindows) expect(Math.max(...perTile)).toBeLessThanOrEqual(2)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben', async function () {
    this.timeout(180_000)
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const ids = ['flut0', 'flut1', 'flut2', 'echo0']
    const running = ids.map((id, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000005${String(index).padStart(2, '0')}`,
      id, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    const fixture = (id) => join(process.env.MINIMAP_E2E_ROOT, `eingabe-${id}`)
    const echoSession = running[3].sessionId
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await browser.waitUntil(
        () => browser.execute(() => {
          const tiles = [...document.querySelectorAll('article.has-live')]
          return tiles.length === 4 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
        }),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      // Messen: längste Aufgabe der Oberfläche, Verzögerung im Hauptprozess, IPC je Sekunde, Echo.
      await browser.execute((session) => {
        window.m08 = { tasks: [], echoes: [], data: 0, ended: 0 }
        new PerformanceObserver((list) => window.m08.tasks.push(...list.getEntries().map((e) => e.duration)))
          .observe({ type: 'longtask' })
        window.m08.echo = async () => {
          for (let i = 0; i < 20; i++) {
            const mark = String.fromCharCode(97 + (i % 26))
            const start = performance.now()
            await new Promise((done) => {
              const stop = window.minimap.terminal.onData(session, ({ data }) => {
                if (!data.includes(mark)) return
                stop()
                done()
              })
              window.minimap.terminal.write({ sessionId: session, data: mark })
            })
            window.m08.echoes.push(performance.now() - start)
            await new Promise((done) => setTimeout(done, 20))
          }
        }
      }, echoSession)
      await browser.electron.execute((electron, title) => {
        const { monitorEventLoopDelay } = process.getBuiltinModule('node:perf_hooks')
        const delay = monitorEventLoopDelay({ resolution: 10 })
        delay.enable()
        const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
        const send = window.webContents.send.bind(window.webContents)
        globalThis.m08 = { delay, data: 0, startedAt: Date.now(), restore: () => { window.webContents.send = send } }
        window.webContents.send = (channel, ...args) => {
          if (channel === 'terminal.data') globalThis.m08.data += 1
          send(channel, ...args)
        }
      }, projectName)
      const started = Date.now()
      await Promise.all(ids.slice(0, 3).map((id) => writeFile(`${fixture(id)}-los`, '')))
      await browser.execute(() => { window.m08.echoRun = window.m08.echo() })
      // Fertig, wenn jede Flut ihr Ende gezeigt hat.
      // Aus dem Puffer gelesen: Zeilen im DOM gibt es nur unter Windows, unter macOS zeichnet WebGL.
      await browser.waitUntil(
        () => browser.execute(() => [...document.querySelectorAll('article.has-live .host')].filter((host) => {
          const buffer = host.minimapTerminal?.buffer.active
          if (!buffer) return false
          for (let row = Math.max(0, buffer.length - 200); row < buffer.length; row += 1) {
            if (/ENDE \d+/.test(buffer.getLine(row)?.translateToString(true) ?? '')) return true
          }
          return false
        }).length === 3),
        { timeout: 120_000, interval: 250, timeoutMsg: 'Nicht jede Flut kam bis zum Ende.' }
      )
      const seconds = (Date.now() - started) / 1000
      await browser.execute(() => window.m08.echoRun)
      const ui = await browser.execute(() => ({
        longestTaskMs: Math.round(Math.max(0, ...window.m08.tasks)),
        tasksOver50: window.m08.tasks.filter((d) => d > 50).length,
        echoMs: window.m08.echoes.map(Math.round),
        longtask: PerformanceObserver.supportedEntryTypes.includes('longtask')
      }))
      const main = await browser.electron.execute(() => {
        const { delay, data, startedAt, restore } = globalThis.m08
        restore()
        delay.disable()
        return { mainMaxDelayMs: Math.round(delay.max / 1e6), mainP99Ms: Math.round(delay.percentile(99) / 1e6), dataMessages: data, seconds: (Date.now() - startedAt) / 1000 }
      })
      const echo = [...ui.echoMs].sort((a, b) => a - b)
      console.log('MESSUNG08', JSON.stringify({
        floodSeconds: seconds,
        longtaskSupported: ui.longtask,
        uiLongestTaskMs: ui.longestTaskMs,
        uiTasksOver50: ui.tasksOver50,
        mainMaxDelayMs: main.mainMaxDelayMs,
        mainP99Ms: main.mainP99Ms,
        ipcDataPerSecond: Math.round(main.dataMessages / main.seconds),
        ipcDataTotal: main.dataMessages,
        echoMedianMs: echo[Math.floor(echo.length / 2)],
        echoMaxMs: echo.at(-1)
      }))
    } finally {
      await writeFile(agentsFile, agents)
      await Promise.all(ids.slice(0, 3).map((id) => rm(`${fixture(id)}-los`, { force: true })))
    }
  })

  it('behält bei zwanzig Sessions in jeder Kachel Bild und Spaltenzahl', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 20 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000002${String(index).padStart(2, '0')}`,
      id: `zwanzig${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    /** Je Kachel: Spalten, Zeilen, Breite einer Zelle und ob WebGL zeichnet. */
    const tiles = () => browser.execute(() => [...document.querySelectorAll('article.has-live .host')].map((host) => {
      const terminal = host.minimapTerminal
      const cell = terminal?._core?._renderService?.dimensions?.css?.cell
      return {
        cols: terminal?.cols,
        rows: terminal?.rows,
        cell: cell && Math.round(cell.width * 1000) / 1000,
        webgl: !!host.querySelector('canvas'),
        shown: !host.classList.contains('waiting')
      }
    }))
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await browser.waitUntil(async () => (await tiles()).length === 20)
      await browser.waitUntil(async () => (await tiles()).every((tile) => tile.shown), {
        timeout: 60_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
      })
      // Verlorene Kontexte melden sich erst nach einem Bild.
      await browser.pause(1_000)
      const measured = await tiles()
      console.log('ZWANZIG', JSON.stringify(measured))
      expect(new Set(measured.map(({ cols, rows }) => `${cols}x${rows}`)).size).toBe(1)
      expect(new Set(measured.map(({ cell }) => cell)).size).toBe(1)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('misst das Raster mit zwanzig Sessions bei 1920 × 1080 und 1200 × 800', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const many = (count) => Array.from({ length: count }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
      id: `raster${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    /** Spalten, sichtbare Kacheln und die schmalste Kachel bei dieser Fenstergröße. */
    const measure = async (width, height) => {
      await browser.sendCommand('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      try {
        await browser.pause(400)
        return await browser.execute(() => {
          const raster = document.querySelector('.overview .raster')
          const tiles = [...raster.querySelectorAll('article')]
          const inView = tiles.filter((tile) => {
            const box = tile.getBoundingClientRect()
            return box.top >= 0 && box.bottom <= innerHeight && box.width > 0
          })
          return {
            columns: getComputedStyle(raster).gridTemplateColumns.split(' ').length,
            tiles: tiles.length,
            visible: inView.length,
            narrowest: Math.round(Math.min(...tiles.map((tile) => tile.getBoundingClientRect().width))),
            // So viele Spalten des Terminals zeigt die schmalste Kachel mit Terminal.
            shownColumns: Math.min(...tiles.filter((tile) => tile.querySelector('.live .host')).map((tile) => {
              const host = tile.querySelector('.live .host')
              const cell = host.minimapTerminal._core._renderService.dimensions.css.cell.width
              const scale = host.getBoundingClientRect().width / host.offsetWidth
              return Math.floor((tile.querySelector('.live').clientWidth - host.offsetLeft) / (cell * scale))
            })),
            // So viele Zeilen zeigt die Vorschau: Höhe des Ausschnitts durch die Höhe einer Zeile.
            shownRows: Math.min(...tiles.filter((tile) => tile.querySelector('.live .host')).map((tile) => {
              const host = tile.querySelector('.live .host')
              const cell = host.minimapTerminal._core._renderService.dimensions.css.cell.height
              const scale = host.getBoundingClientRect().width / host.offsetWidth
              return Math.round((tile.querySelector('.live').clientHeight - 4) / (cell * scale) * 10) / 10
            })),
            liveHeight: Math.min(...tiles.map((tile) => tile.querySelector('.live')?.clientHeight ?? Infinity)),
            cellHeight: document.querySelector('.live .host').minimapTerminal._core._renderService.dimensions.css.cell.height
          }
        })
      } finally {
        await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
      }
    }
    const shoot = async (name) => {
      const directory = process.env.MINIMAP_E2E_ASSETS
      if (!directory) return
      await mkdir(directory, { recursive: true })
      await browser.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false })
      try {
        await browser.pause(400)
        await browser.saveScreenshot(join(directory, `${name}.png`))
      } finally {
        await browser.sendCommand('Emulation.clearDeviceMetricsOverride', {})
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(3)]))
      await openProject()
      await browser.waitUntil(async () => (await $$('article.has-live .host:not(.waiting)').length) === 3,
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      await shoot('raster-fuenf')
      await browser.electron.execute(() => {
        const { monitorEventLoopDelay } = process.getBuiltinModule('node:perf_hooks')
        const delay = monitorEventLoopDelay({ resolution: 10 })
        delay.enable()
        globalThis.m12 = delay
      })
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(20)]))
      await browser.waitUntil(async () => (await $$('article.has-live').length) === 20, { timeout: 30_000 })
      await browser.waitUntil(async () => (await $$('article.has-live .host:not(.waiting)').length) === 20,
        { timeout: 90_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      const main = await browser.electron.execute(() => {
        const delay = globalThis.m12
        delay.disable()
        return { mainMaxDelayMs: Math.round(delay.max / 1e6), mainP99Ms: Math.round(delay.percentile(99) / 1e6) }
      })
      const large = await measure(1920, 1080)
      const small = await measure(1200, 800)
      console.log('MESSUNG12', JSON.stringify({ large, small, main }))
      await shoot('raster-zwanzig')
      expect(main.mainMaxDelayMs).toBeLessThan(500)
      expect(small.columns).toBe(2)
      expect(small.shownColumns).toBeGreaterThanOrEqual(80)
      expect(large.columns).toBeGreaterThan(2)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('filtert das Raster über die Zähler, mit der Tastatur, ohne Terminals zu verlieren', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const live = { sessionId: '00000000-0000-4000-8000-000000000003', id: 'filter12', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now() }
    const shown = () => browser.execute(() => [...document.querySelectorAll('.overview .raster article')]
      .filter((tile) => getComputedStyle(tile).display !== 'none')
      .map((tile) => tile.querySelector('h2')?.textContent.trim()))
    const filter = (word) => $(`//ul[@aria-label="Sessions je Status"]//button[contains(., "${word}")]`)
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), live]))
      await openProject()
      await expect($('article.has-live .host:not(.waiting) .xterm-screen')).toBeExisting()
      await browser.execute(() => { document.querySelector('article.has-live .xterm-screen').minimapSeen = true })
      // Erst wenn jede Kachel ihren Status hat; ohne Status bleibt eine Kachel immer sichtbar.
      await expect(filter('frei')).toHaveText(expect.stringContaining('1 frei'))
      const all = await shown()
      expect(all).toHaveLength(3)

      // Mit der Tastatur: Fokus auf den Zähler, Eingabe filtert, Leertaste hebt auf.
      await browser.execute(() => document.querySelector('.count-filter')?.focus())
      await expect(filter('braucht dich')).toBeFocused()
      await browser.keys(Key.Enter)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'true')
      expect(await shown()).toEqual([sessionTitles.review])
      await expect($('.new-session')).toBeDisplayed()
      await browser.keys(Key.Space)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      expect(await shown()).toEqual(all)
      // „Alle zeigen“ erscheint nur mit Filter; Esc im Raster hebt ihn auf (app-rahmen/21, F14).
      await expect($('.counts .show-all')).not.toExist()
      await browser.keys(Key.Enter)
      await expect($('.counts .show-all')).toBeDisplayed()
      await browser.keys(Key.Escape)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      await expect(filter('braucht dich')).toBeFocused()
      expect(await shown()).toEqual(all)
      await browser.keys(Key.Enter)
      await $('.counts .show-all button').click()
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      expect(await shown()).toEqual(all)
      // Das Terminal der ausgeblendeten Kachel blieb dasselbe.
      expect(await browser.execute(() => !!document.querySelector('article.has-live .xterm-screen')?.minimapSeen)).toBe(true)

      // Sortieren nach Status: Die Kacheln behalten ihre Größe (U6).
      const sizes = () => browser.execute(() => [...document.querySelectorAll('.overview .raster > article')]
        .map((tile) => `${Math.round(tile.offsetWidth)}x${Math.round(tile.offsetHeight)}`).sort())
      const before = await sizes()
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), { ...live, status: 'busy' }]))
      await browser.waitUntil(async () => (await shown()).indexOf(sessionTitles.finished) === 1,
        { timeoutMsg: 'Die Kachel ist nicht nach vorn gerückt.' })
      expect(await sizes()).toEqual(before)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('beendet eine Session über das Quadrat auf der Kachel', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'kachel-stop', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await withDialogs(async ({ message }) => {
        await openProject()
        const stopOnTile = $('article.has-live button[aria-label="Session beenden"]')
        await expect(stopOnTile).toBeDisplayed()
        // Unter Windows fragt die App nur, wenn die Kachel ihr Terminal schon
        // angehängt hat. Vorher wartet sie womöglich noch auf ihre Reihe.
        if (isWindows) {
          await browser.waitUntil(
            () => browser.execute(() => !!document.querySelector('article.has-live')
              ?.querySelector('.host:not(.waiting) .xterm-screen')),
            { timeout: 30_000, timeoutMsg: 'Die Kachel zeigt ihr Terminal nicht.' }
          )
        }
        await stopOnTile.click()
        // Auf der Kachel öffnet der Klick nicht die Session.
        await expect($('.terminal-frame')).not.toBeDisplayed()
        // Unter Windows hat die Kachel ein Terminal, darum fragt die App nach.
        if (isWindows) await $('dialog.stop-question').$('button.confirm').click()
        await expect($('.operation-stack')).toHaveText(expect.stringContaining('Session beendet'))
        await message.update()
        expect(message.mock.calls).toEqual([])
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  describe('Rückfragen und Hinweise (Feinschliff 16)', () => {
    it('erklärt jede Berechtigung im Dialog und zeigt die gemerkte Wahl auf der Karte', async () => {
      const choicesFile = await browser.electron.execute((electron) =>
        electron.app.getPath('userData') + '/new-session.json')
      const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await $('button.new-options').click()
        const form = $('dialog.new-session-dialog')
        await expect(form).toBeDisplayed()
        await expect(form.$('.caption=Aufwand (Effort)')).toBeDisplayed()
        // Jede Berechtigung: Name, Wert für claude in Schreibmaschinenschrift, eine Zeile Erklärung.
        const modes = await form.$$('.modes label').map(async (label) => ({
          code: await label.$('code').isExisting() ? await label.$('code').getText() : '',
          explanation: await label.$('.mode-explanation').isExisting() ? await label.$('.mode-explanation').getText() : ''
        }))
        expect(modes.map(({ code }) => code))
          .toEqual(['', 'manual', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'bypassPermissions'])
        expect(modes.slice(1).every(({ explanation }) => explanation.length > 10)).toBe(true)
        // Modelle beim Namen.
        expect(await form.$$('select')[0].$$('option').map((option) => option.getText()))
          .toEqual(expect.arrayContaining(['Opus', 'Sonnet']))
        await assetShot('16-neue-session-de')
        await form.$$('select')[0].selectByAttribute('value', 'opus')
        await form.$('input[value="plan"]').click()
        // Mit diesem Auftrag gelingt der Start im Test (tests/fakes/platform.ts).
        await form.$('textarea').setValue('langsamer Start')
        await form.$('button*=Starten').click()
        await expect(form).not.toExist()
        await expect($('.start-steps')).not.toExist({ wait: 15_000 })
        await backToGrid().click()
        await expect($('.new-card .quick-choices')).toHaveText('opus · plan')
        // „Zurücksetzen“ im Dialog vergisst sie.
        await $('button.new-options').click()
        await expect(form.$('button.reset')).toBeDisplayed()
        await form.$('button.reset').click()
        await expect($('.new-card .quick-choices')).not.toExist()
        await expect(form.$('button.reset')).not.toExist()
        await browser.keys(Key.Escape)
        await expect(form).not.toExist()
      } finally {
        await writeFile(agentsFile, agents)
        await rm(choicesFile, { force: true })
      }
    })

    /** Eine Session mit Transkript, die im Hintergrund läuft. Gibt die Aufräumarbeit zurück. */
    async function backgroundSession(sessionId, id, title) {
      const root = process.env.MINIMAP_E2E_ROOT
      const agentsFile = join(root, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${sessionId}.jsonl`)
      const origin = { sessionId, cwd: project, timestamp: new Date().toISOString() }
      await writeFile(transcript, [
        { ...origin, type: 'user', message: { role: 'user', content: 'Probe' } },
        { ...origin, type: 'assistant', message: { role: 'assistant', model: 'claude-sonnet-5-5',
          content: [{ type: 'text', text: 'Erledigt.' }] } },
        { type: 'custom-title', sessionId, customTitle: title }
      ].map((line) => JSON.stringify(line)).join('\n') + '\n')
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents),
        { sessionId, id, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }]))
      return async () => {
        await writeFile(agentsFile, agents)
        await rm(transcript, { force: true })
      }
    }

    /** Beendet die Session über das Quadrat auf ihrer Kachel, unter Windows mit Rückfrage. */
    async function stopOnTile(title, id) {
      await browser.waitUntil(() => readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${id}`)).then(() => true, () => false),
        { timeoutMsg: 'Das Terminal der Session hing nicht an.' })
      await $(`//article[.//h2[normalize-space(.)="${title}"]]`).$('button[aria-label="Session beenden"]').click()
      if (isWindows) await $('dialog.stop-question').$('button.confirm').click()
    }

    it('zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems', async () => {
      const title = 'Beenden scheitert'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000017', 'stopfehler17', title)
      try {
        await withDialogs(async ({ message }) => {
          await openProject()
          await stopOnTile(title, 'stopfehler17')
          const notice = $('.operation-stack .window-notice')
          await expect(notice).toHaveText(expect.stringContaining(`„${title}“ ließ sich nicht beenden.`))
          await expect(notice.$('.notice-detail')).toHaveText(expect.stringContaining('could not reach the session'))
          await message.update()
          expect(message.mock.calls).toEqual([])
          await notice.$('button=Schließen').click()
          await expect(notice).not.toExist()
        })
      } finally {
        await cleanUp()
      }
    })

    it('setzt eine eben beendete Session über „Fortsetzen“ im Hinweis fort', async () => {
      const title = 'Rückgängig-Probe'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000016', 'zurueck16', title)
      try {
        await openProject()
        await stopOnTile(title, 'zurueck16')
        const stack = $('.operation-stack')
        await expect(stack).toHaveText(expect.stringContaining('Session beendet'))
        // Solange die Maus auf dem Hinweis liegt, bleibt er, auch über seine 5 s hinaus.
        await stack.$('button.undo-stop').moveTo()
        await browser.pause(5600)
        await expect(stack.$('button.undo-stop')).toBeDisplayed()
        await stack.$('button.undo-stop').click()
        // Das Fortsetzen hängt wieder ein Terminal an: das der neuen ID.
        await browser.waitUntil(
          () => readFile(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-weiter16')).then(() => true, () => false),
          { timeoutMsg: 'Die Session lief nicht wieder an.' })
        await expect($('button.undo-stop')).not.toExist()
      } finally {
        await cleanUp()
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-weiter16'), { force: true })
      }
    })

    it('öffnet die Rückfrage „Beenden“ mit Fokus auf „Abbrechen“; Enter beendet nicht', async function () {
      // Nur unter Windows fragt die App bei einer Kachel mit Terminal.
      if (!isWindows) this.skip()
      const title = 'Rückfrage-Probe'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000018', 'frage18', title)
      try {
        await openProject()
        await browser.waitUntil(() => readFile(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-frage18')).then(() => true, () => false))
        await $(`//article[.//h2[normalize-space(.)="${title}"]]`).$('button[aria-label="Session beenden"]').click()
        const question = $('dialog.stop-question')
        await expect(question).toBeDisplayed()
        expect(await browser.execute(() => document.activeElement?.classList.contains('cancel'))).toBe(true)
        await expect(question.$('button.confirm')).toHaveElementClass('danger')
        await expect(question.$('button.cancel kbd')).toHaveText('Esc')
        await browser.keys(Key.Enter)
        await expect(question).not.toExist()
        await expect($('.operation-stack')).not.toExist()
        expect(await readFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), 'utf8')).toContain('frage18')
      } finally {
        await cleanUp()
      }
    })
  })

  it('zeigt das Terminal erst, wenn sein Bild steht, und gibt vorher Getipptes weiter', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    try {
      await openProject()
      await browser.action('key').down(Key.Alt).perform(true)
      try {
        await $('button*=Neue Session').click()
      } finally {
        await browser.action('key').up(Key.Alt).perform()
      }
      const form = $('dialog[open]')
      await form.$('textarea').setValue('langsamer Start')
      await form.$('button*=Starten').click()
      await expectLive('Session wird gestartet …')
      const before = await rectsOfSession()
      /** Wo die Zeilen der Schrittliste stehen: Keine kommt, geht oder rückt (T6). */
      const stepRows = () => browser.execute(() => [...document.querySelectorAll('.start-steps .label')]
        .map((label) => { const { top, left } = label.getBoundingClientRect(); return [top, left] }))
      const rowsBefore = await stepRows()
      expect(rowsBefore).toHaveLength(5)
      // Vor dem ersten Bild getippt: Es geht nicht verloren. Unter Linux schickt
      // der ChromeDriver „ü“ je nach Tastaturbelegung als „[“, darum dort ohne Umlaut.
      const early = process.platform === 'linux' ? 'frueh' : 'früh'
      await browser.keys(early)
      // „Attaching…“ ist schon da, aber noch kein Bild.
      await expectLive('Claude Code wird geladen …')
      expect(await stepRows()).toEqual(rowsBefore)
      await expect($('.terminal-frame .host.waiting')).toExist()
      // Ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3).
      await $('.start-steps .steps').click()
      await browser.keys(' klick')
      await expect($('.start-steps .typed')).toHaveText(`${early} klick`)
      await capture('start-erstes-bild')
      await expect($('.start-steps')).not.toExist()
      // Der Abschluss steht im Live-Bereich, auch wenn die Schritte schon weg sind (T17).
      await expectLive('Session bereit')
      await expect($('.terminal-frame .host:not(.waiting)')).toExist()
      await expect($('.fullscreen:not(.hidden) .bar .status-word')).not.toHaveText('startet')
      expect(await rectsOfSession()).toEqual(before)
      const fixture = join(process.env.MINIMAP_E2E_ROOT, 'eingabe-langsam')
      await browser.waitUntil(async () => (await readFile(fixture, 'utf8').catch(() => '')).includes('klick'))
      expect(await readFile(fixture, 'utf8')).toContain(`\x1b[200~${early} klick\x1b[201~`)
      // Steht das Bild, liegt der Fokus im Terminal.
      expect(await browser.execute(() => !!document.activeElement?.closest('.terminal-frame .xterm'))).toBe(true)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('zeigt den Grund, wenn attach vor dem ersten Bild endet, und versucht es erneut', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const failing = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'scheitert01', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const alert = () => $('.start-steps .failure .reason')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), failing]))
      await openProject()
      // Genau diese Kachel: Vom Fall davor kann noch ein Terminal offen sein.
      await $('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//button[contains(@class,"open-session")]').click()
      // Der Grund aus dem Terminal steht am Schritt, ohne „Attaching…“ (T8).
      await expect(alert()).toHaveText(expect.stringContaining('Fehler: keine Verbindung zur Session.'))
      await expect(alert()).toHaveText(expect.stringContaining('Später erneut versuchen.'))
      await expect(alert()).not.toHaveText(expect.stringContaining('Attaching'))
      await capture('anhaengen-gescheitert')
      // „Erneut versuchen“ zeigt wieder die Schritte (T2), dann wieder Meldung und Knopf.
      await $('.start-steps').$('button=Erneut versuchen').click()
      await expect(alert()).not.toExist()
      await expect($('.start-steps li.running')).toBeDisplayed()
      await expect(alert()).toHaveText(expect.stringContaining('Fehler: keine Verbindung zur Session.'))
      await expect($('.start-steps').$('button=Erneut versuchen')).toBeDisplayed()
    } finally {
      await writeFile(agentsFile, agents)
      // Wer das Vollbild verlässt, schließt das gescheiterte Terminal.
      if (await backToGrid().isDisplayed()) await backToGrid().click()
      await expect($('//article[.//h2[normalize-space(.)="Startseite entwerfen"]][contains(@class,"has-live")]')).not.toExist()
    }
  })

  it('zeigt auf der Kachel, wenn attach scheitert, und hängt über den Knopf neu an', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const failing = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'scheitert02', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${failing.id}`)
    const surface = () => $('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//div[contains(@class,"surface")]')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), failing]))
      await openProject()
      await expect(surface()).toHaveText(expect.stringContaining('Verbinden gescheitert'))
      await expect(surface().$('button=Erneut versuchen')).toBeDisplayed()
      await capture('kachel-gescheitert')
      // Der Knopf hängt neu an: Das nachgebaute attach läuft wieder.
      await rm(fixture)
      await surface().$('button=Erneut versuchen').click()
      await browser.waitUntil(() => readFile(fixture).then(() => true, () => false),
        { timeoutMsg: 'Der Knopf hat nicht neu angehängt.' })
      // Es geht im Raster weiter, ohne ins Vollbild zu springen.
      await expect($('.terminal-frame')).not.toBeDisplayed()
      await expect(surface()).toHaveText(expect.stringContaining('Verbinden gescheitert'))
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Nur unter Windows laufen die Terminals in einem eigenen Helfer.
  ;(isWindows ? it : it.skip)('verbindet nach einem Absturz des Helfers alle Terminals von selbst neu', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 3 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
      id: `helfer${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    const fixtures = running.map(({ id }) => join(process.env.MINIMAP_E2E_ROOT, `eingabe-${id}`))
    const allStarted = () => Promise.all(fixtures.map((file) => readFile(file).then(() => true, () => false)))
      .then((found) => found.every(Boolean))
    const allShown = () => browser.execute(() => {
      const tiles = [...document.querySelectorAll('article.has-live')]
      return tiles.length === 3 && tiles.every((tile) =>
        tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))
    })
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await browser.waitUntil(allStarted)
      await browser.waitUntil(allShown, { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      await Promise.all(fixtures.map((file) => rm(file)))
      // Wie oft der Hinweis erscheint: Er soll einmal kommen, nicht je Terminal.
      await browser.execute(() => {
        window.minimapNotices = 0
        let shown = false
        window.minimapNoticeSampler = setInterval(() => {
          const now = !!document.querySelector('.operation-stack .window-notice')
          if (now && !shown) window.minimapNotices += 1
          shown = now
        }, 50)
      })
      const killed = await browser.electron.execute((electron) => {
        const helper = electron.app.getAppMetrics().find((metric) => metric.name === 'Minimap ConPTY')
        if (helper) process.kill(helper.pid)
        return !!helper
      })
      expect(killed).toBe(true)
      await expect($('.operation-stack .window-notice')).toHaveText(expect.stringContaining('Verbindung zu den Terminals war kurz weg'))
      // Ohne Klick hängen alle drei neu an.
      await browser.waitUntil(allStarted, { timeout: 30_000, timeoutMsg: 'Nicht alle Terminals haben neu angehängt.' })
      await browser.waitUntil(allShown, { timeout: 30_000 }).catch(async () => {
        const state = await browser.execute(() => [...document.querySelectorAll('article.tile.session')].map((tile) =>
          `${tile.className} | ${tile.querySelector('h2')?.textContent.trim()} | ${tile.querySelector('.live')?.innerHTML.slice(0, 300)}`))
        throw new Error(`Nicht jede Kachel zeigt wieder ihr Terminal.\n${state.join('\n')}`)
      })
      await expect($('button=Erneut versuchen')).not.toExist()
      const notices = await browser.execute(() => { clearInterval(window.minimapNoticeSampler); return window.minimapNotices })
      expect(notices).toBe(1)
      await $('.operation-stack .window-notice button').click()
      await expect($('.operation-stack .window-notice')).not.toExist()
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('zeigt im Vollbild „Neu verbinden“, wenn attach mit Fehler endet, und verbindet damit neu', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const broken = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'kaputt06', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${broken.id}`)
    const banner = () => $('.terminal-frame .lost')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), broken]))
      await openProject()
      await $('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//button[contains(@class,"open-session")]').click()
      await browser.waitUntil(() => readFile(fixture).then(() => true, () => false))
      await expect($('.terminal-frame .host:not(.waiting)')).toExist()
      await rm(fixture)
      await expect(banner()).toHaveText(expect.stringContaining('Code 1'))
      await capture('vollbild-beendet')
      await banner().$('button=Neu verbinden').click()
      await browser.waitUntil(() => readFile(fixture).then(() => true, () => false),
        { timeoutMsg: '„Neu verbinden“ hat nicht neu angehängt.' })
      await expect(banner()).not.toExist()
      await expect($('.terminal-frame .host:not(.waiting)')).toExist()
    } finally {
      await writeFile(agentsFile, agents)
      if (await backToGrid().isDisplayed()) await backToGrid().click()
    }
  })

  it('behält die startende Session im Raster an einer Stelle, auch wenn ihre ID kommt', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    /** Die Kacheln im Raster: Anzahl und Lage der markierten. */
    const grid = () => browser.execute(() => {
      const tiles = [...document.querySelectorAll('article.tile.session')]
      const marked = tiles.find((tile) => tile.dataset.e2e === 'start')
      const rect = marked?.getBoundingClientRect()
      return {
        count: tiles.length,
        starting: document.querySelectorAll('.starting-tile').length,
        marked: rect && { x: rect.x, y: rect.y, provisional: marked.classList.contains('starting-tile') },
        markedLive: !!marked?.classList.contains('has-live')
      }
    })
    try {
      await openProject()
      // Erst zählen, wenn das Raster die Liste zeigt: Eine Kachel aus dem Fall davor kann
      // noch kurz stehen und verschwindet sonst mitten im Fall.
      const listed = JSON.parse(agents).length
      await browser.waitUntil(async () => (await grid()).count === listed,
        { timeoutMsg: 'Das Raster zeigt nicht die Sessions aus der Liste.' })
      const before = (await grid()).count
      await browser.action('key').down(Key.Alt).perform(true)
      try {
        await $('button*=Neue Session').click()
      } finally {
        await browser.action('key').up(Key.Alt).perform()
      }
      const form = $('dialog[open]')
      await form.$('textarea').setValue('langsamer Start')
      await form.$('button*=Starten').click()
      await expect($('.start-steps')).toBeDisplayed()
      await backToGrid().click()
      await expect($('.starting-tile')).toBeDisplayed()
      await browser.execute(() => { document.querySelector('.starting-tile').dataset.e2e = 'start' })
      const early = await grid()
      expect(early.count).toBe(before + 1)
      expect(early.starting).toBe(1)
      // Die ID ist da, sobald die Kachel das Terminal trägt: dieselbe Kachel, an derselben Stelle.
      await browser.waitUntil(async () => (await grid()).markedLive, { timeout: 15_000, timeoutMsg: 'Die Kachel bekam kein Terminal.' })
      const late = await grid()
      expect(late.count).toBe(before + 1)
      expect({ x: late.marked.x, y: late.marked.y }).toEqual({ x: early.marked.x, y: early.marked.y })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('zeigt Fortschritt und Ergebnis beim Beenden einer Session', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'feedback-stop', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await withDialogs(async ({ message }) => {
        await openProject()
        // Erst wenn ihr Terminal anhängt, läuft sie hier sicher im Hintergrund.
        const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${running.id}`)
        await browser.waitUntil(() => readFile(fixture).then(() => true, () => false))
        await sessionHeading(sessionTitles.finished).click()
        const stop = $('button[aria-label="Beenden"]')
        await expect(stop).toBeEnabled()
        const directory = await recordDiagnostics()
        // Die Rückfrage steht in der Oberfläche, nicht als Meldung des Systems.
        const question = $('dialog.stop-question')
        if (isWindows) {
          await stop.click()
          await expect(question).toBeDisplayed()
          await expect(question.$('h1')).toHaveText(expect.stringContaining('beenden?'))
          await question.$('button.cancel').click()
          await expect(question).not.toExist()
          await expect(stop).toBeEnabled()
          await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
        }
        await stop.click()
        if (isWindows) await question.$('button.confirm').click()
        await expect($('.operation-stack')).toHaveText(expect.stringContaining('Claude Code beendet die Session'))
        await expect($('.operation-stack')).toHaveText(expect.stringContaining('Session beendet'))
        await message.update()
        expect(message.mock.calls).toEqual([])
        const { events } = await saveDiagnostics(directory)
        const operations = events.filter(({ operation }) => operation?.startsWith('sessions:stop.'))
          .map(({ operation }) => operation)
        expect(operations).toEqual(isWindows
          ? ['sessions:stop.detach', 'sessions:stop.verify', 'sessions:stop.cli']
          : ['sessions:stop.lookup', 'sessions:stop.detach', 'sessions:stop.verify', 'sessions:stop.cli'])
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('zeigt die Farben aus claude attach und stellt xterm.js auf die Plattform ein', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'farbe01', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Erst wenn die Kachel ihr Terminal hat, läuft die Session aus Sicht der App.
      await expect($('article.has-live')).toBeDisplayed()
      await $('article.has-live').click()
      await expect($('.pane:not(.preview)')).toBeDisplayed()
      /** Die Zelle mit dem „F“ der farbigen Zeile und die Einstellungen des Terminals. */
      const look = () => browser.execute(() => {
        const terminal = document.querySelector('.pane:not(.preview) .host')?.minimapTerminal
        if (!terminal) return undefined
        const buffer = terminal.buffer.active
        for (let row = 0; row < buffer.length; row += 1) {
          const line = buffer.getLine(row)
          const column = line?.translateToString().indexOf('Farbe') ?? -1
          if (column < 0) continue
          const cell = line.getCell(column)
          return {
            rgb: cell.isFgRGB(), color: cell.getFgColor(),
            windowsPty: terminal.options.windowsPty ?? null,
            font: terminal.options.fontFamily,
            foreground: terminal.options.theme?.foreground
          }
        }
        return undefined
      })
      await browser.waitUntil(async () => !!(await look()), { timeoutMsg: 'Die farbige Zeile kam nicht an.' })
      const seen = await look()
      expect(seen).toMatchObject({ rgb: true, color: 0xd77757, foreground: '#ebeff5' })
      if (isWindows) {
        expect(seen.windowsPty).toEqual({ backend: 'conpty', buildNumber: expect.any(Number) })
        expect(seen.windowsPty.buildNumber).toBeGreaterThan(0)
        expect(seen.font).toMatch(/^"Cascadia Mono"/)
      } else {
        // Nicht gesetzt: Es bleibt die Vorgabe von xterm.js, ein leeres Objekt.
        expect(seen.windowsPty).toEqual({})
        // Unter Linux gibt es Menlo nicht, die App bringt Cascadia Mono mit.
        expect(seen.font).toMatch(isMac ? /^Menlo/ : /^"Cascadia Mono"/)
      }
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  const preview = () => $('[aria-label="Inhalt der Datei"]')
  const coloredCode =() => preview().$('.code span[style*="color"]')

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

  const canvasFile = join(project, 'plan.canvas')
  const readCanvas = async () => JSON.parse(await readFile(canvasFile, 'utf8'))
  const nodeCenter = (id) => browser.execute((nodeId) => {
    const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
  }, id)
  async function openCanvas() {
    await openProject()
    // Fenster so klein wie im CI-Runner: Dort bricht die Stilleiste um, und Ziehen nahe am Rand schiebt den Ausschnitt.
    await browser.electron.execute((electron, name) => {
      const window = electron.BrowserWindow.getAllWindows()
        .find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === name)
      window?.setContentSize(1008, 655)
    }, projectName)
    await explorerRow('plan.canvas').click()
    await expect($('.canvas-view')).toBeDisplayed()
    await expect($('.vue-flow__node[data-id="n3"]')).toBeDisplayed()
    // Das erste Einpassen läuft nach dem Zeichnen; erst danach stehen die Knoten still.
    await browser.pause(1000)
  }

  it('Canvas: öffnen, verschieben, von außen ändern', async () => {
    try {
      await openCanvas()
      await expect($('.vue-flow__node[data-id="n1"]')).toHaveText(expect.stringContaining('Eins'))
      const before = (await readCanvas()).nodes.find((node) => node.id === 'n3')
      const at = await nodeCenter('n3')
      // Nach rechts oben: n3 liegt unten, Ziehen zum unteren Rand würde den Ausschnitt mitschieben.
      await browser.action('pointer').move({ x: at.x, y: at.y }).down()
        .move({ x: at.x + 20, y: at.y - 10, duration: 100 }).move({ x: at.x + 80, y: at.y - 40, duration: 200 }).up().perform()
      await browser.waitUntil(async () => (await readCanvas()).nodes.find((node) => node.id === 'n3').x > before.x,
        { timeout: 3000, timeoutMsg: 'Das neue x des verschobenen Knotens steht nicht in der Datei.' })
      const moved = (await readCanvas()).nodes.find((node) => node.id === 'n3')

      const standing = await nodeCenter('n3')
      const outside = (await readFile(canvasFile, 'utf8')).replace('Eins', 'Von außen geändert')
      await writeFile(canvasFile, outside)
      await browser.waitUntil(() => browser.execute(() => document.querySelector('.vue-flow__node[data-id="n1"]')?.textContent.includes('Von außen geändert')),
        { timeout: 5000, timeoutMsg: 'Der von außen geänderte Text erscheint nicht.' })
      const after = await nodeCenter('n3')
      expect(Math.abs(after.x - standing.x)).toBeLessThan(3)
      expect(Math.abs(after.y - standing.y)).toBeLessThan(3)
      expect((await readCanvas()).nodes.find((node) => node.id === 'n3').x).toBe(moved.x)
    } finally {
      await writeFile(canvasFile, canvasPlan)
    }
  })

  it('Canvas: Doppelklick legt einen Textknoten mit Fokus an, Ziehen vom Griff legt eine Kante an', async () => {
    try {
      await openCanvas()
      // Eine freie Stelle der Fläche: dort liegt weder ein Knoten noch eine Leiste.
      const freeSpot = () => browser.execute(() => {
        const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
        const cx = pane.x + pane.width / 2
        const cy = pane.y + pane.height / 2
        for (const [dx, dy] of [[0, 150], [0, -150], [250, 100], [-250, 100], [250, -100], [-250, -100]]) {
          if (document.elementFromPoint(cx + dx, cy + dy)?.classList.contains('vue-flow__pane')) return { x: dx, y: dy }
        }
        return null
      })
      const free = await freeSpot()
      expect(free).not.toBeNull()
      await $('.vue-flow__pane').doubleClick(free)
      await expect($('.canvas-view textarea')).toBeFocused()
      await browser.keys('Neuer Knoten')
      await browser.keys(Key.Escape)
      await browser.waitUntil(async () => (await readFile(canvasFile, 'utf8')).includes('Neuer Knoten'),
        { timeout: 3000, timeoutMsg: 'Der Text des neuen Knotens steht nicht in der Datei.' })
      expect((await readCanvas()).nodes).toHaveLength(4)

      // Vom rechten Griff an n3 auf die Mitte von n2. Erst die Auswahl aufheben:
      // Im schmalen Fenster bricht die Stilleiste um und verdeckt sonst n2.
      const blank = await freeSpot()
      expect(blank).not.toBeNull()
      await $('.vue-flow__pane').click(blank)
      await expect($('.canvas-bars select')).not.toBeExisting()
      const handle = await browser.execute(() => {
        const box = document.querySelector('.vue-flow__node[data-id="n3"] .vue-flow__handle-right').getBoundingClientRect()
        return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
      })
      const target = await nodeCenter('n2')
      await browser.action('pointer').move({ x: handle.x - 30, y: handle.y }).move({ x: handle.x, y: handle.y, duration: 100 }).down()
        .move({ x: handle.x + 30, y: handle.y - 10, duration: 100 }).move({ x: target.x, y: target.y, duration: 300 }).up().perform()
      await browser.waitUntil(async () => ((await readCanvas()).edges ?? []).length === 1,
        { timeout: 3000, timeoutMsg: 'Die Kante steht nicht in der Datei.' })
      const [edge] = (await readCanvas()).edges
      expect(edge.fromNode).toBe('n3')
      expect(edge.toNode).toBe('n2')

      // Das Ende der Kante von n2 auf die Mitte von n1 umhängen: id und Anfang bleiben.
      // Ein Klick auf die freie Fläche hebt die Auswahl auf, damit die Stilleiste das Ende nicht verdeckt.
      const empty = await freeSpot()
      expect(empty).not.toBeNull()
      await $('.vue-flow__pane').click(empty)
      await expect($('.canvas-bars select')).not.toBeExisting()
      const end = await browser.execute((edgeId) => {
        const circle = document.querySelector(`.vue-flow__edge[data-id="${edgeId}"] .vue-flow__edgeupdater-target`)
        if (!circle) return null
        const box = circle.getBoundingClientRect()
        const x = Math.round(box.x + box.width / 2)
        const y = Math.round(box.y + box.height / 2)
        const top = document.elementFromPoint(x, y)
        return { x, y, covered: top === circle ? '' : `${top?.tagName} ${top?.getAttribute('class')}` }
      }, edge.id)
      expect(end).not.toBeNull()
      expect(end.covered).toBe('')
      const other = await nodeCenter('n1')
      await browser.action('pointer').move({ x: end.x, y: end.y }).down()
        .move({ x: end.x - 20, y: end.y - 20, duration: 100 }).move({ x: other.x, y: other.y, duration: 300 }).up().perform()
      await browser.waitUntil(async () => (await readCanvas()).edges?.[0]?.toNode === 'n1',
        { timeout: 3000, timeoutMsg: 'Die umgehängte Kante steht nicht in der Datei.' })
      const edges = (await readCanvas()).edges
      expect(edges).toHaveLength(1)
      expect(edges[0]).toMatchObject({ id: edge.id, fromNode: 'n3', fromSide: edge.fromSide, toNode: 'n1' })
    } finally {
      await writeFile(canvasFile, canvasPlan)
    }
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

  it('bricht lange Inhalte in Markdown-Tabellen um', async () => {
    const file = 'breite-tabelle.md'
    const path = join(project, file)
    const value = 'langer-pfad/'.repeat(55)
    await writeFile(path, `| Pfad | Inhalt |\n| --- | --- |\n| Quelle | \`${value}\` |\n`)
    try {
      await openProject()
      await explorerRow(file).click()
      const cell = $('.file-preview article td:last-child')
      await expect(cell).toHaveText(value)
      expect(await browser.execute(() => {
        const cell = document.querySelector('.file-preview article td:last-child')
        const table = cell.closest('table')
        const body = table.closest('.body')
        return cell.scrollWidth <= cell.clientWidth + 1 &&
          table.scrollWidth <= table.clientWidth + 1 && body.scrollWidth <= body.clientWidth + 1
      })).toBe(true)
    } finally {
      await rm(path, { force: true })
    }
  })

  it('speichert eine Diagnoseaufzeichnung mit Prozesswerten und Session-Zeitmessungen', async () => {
    const directory = await recordDiagnostics()
    await openProject()
    await expect(sessionHeading(sessionTitles.review)).toBeDisplayed()
    const { trace, events } = await saveDiagnostics(directory)
    expect(events.some(event => event.kind === 'sample' && event.processes.length > 0)).toBe(true)
    expect(events.some(event => event.kind === 'span' && event.operation === 'sessions:list')).toBe(true)
    const chromium = await readFile(join(trace, 'chromium.pftrace'))
    expect(chromium.length).toBeGreaterThan(100)
    expect(chromium[0]).toBe(0x0a)
  })

  it('schreibt Fehler des Hauptprozesses ins Protokoll', async () => {
    const logs = await browser.electron.execute((electron) => {
      // Absichtlich ohne catch: Die App soll die Ablehnung selbst bemerken.
      void Promise.reject(new Error('Probe für das Protokoll'))
      return electron.app.getPath('logs')
    })
    const entries = async () => {
      const text = await readFile(join(logs, 'main.log'), 'utf8').catch(() => '')
      return text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
    }
    await browser.waitUntil(async () => (await entries()).some((entry) => entry.message === 'Probe für das Protokoll'), {
      timeoutMsg: 'Die Ablehnung fehlt in main.log.'
    })
    const entry = (await entries()).find((item) => item.message === 'Probe für das Protokoll')
    expect(entry.operation).toBe('Unbehandelte Ablehnung')
    expect(entry.type).toBe('Error')
  })

  it('protokolliert Fehler der Oberfläche und bietet nach einem Absturz „Neu laden“ (Feinschliff 19)', async () => {
    const logs = await browser.electron.execute((electron) => electron.app.getPath('logs'))
    const entries = async () => {
      const text = await readFile(join(logs, 'main.log'), 'utf8').catch(() => '')
      return text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
    }
    // Eine Session im Hintergrund, damit eine Kachel ein Terminal zeigt.
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), {
      sessionId: '00000000-0000-4000-8000-000000000019', id: 'echo19', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }]))
    try {
      await withDialogs(async ({ message }) => {
        await openProject()
        await expect($('article.has-live')).toBeDisplayed()

        // Ein Fehler, den in der Oberfläche niemand fängt, steht im Protokoll des Hauptprozesses.
        // Würfe und Ablehnungen aus Code, den WebDriver einschleust, meldet Chromium der Seite
        // nicht (gemessen), Inline-Skripte sperrt die CSP. Darum löst der Fall die Ereignisse
        // selbst aus, wie Chromium es bei einem Fehler der App täte: Weg ab dem Listener.
        await browser.execute(() => {
          window.dispatchEvent(new ErrorEvent('error', { error: new Error('Probe der Oberfläche'), message: 'Probe der Oberfläche' }))
          const promise = Promise.reject(new Error('Probe einer Ablehnung'))
          promise.catch(() => {})
          window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise, reason: new Error('Probe einer Ablehnung') }))
        })
        const logged = (message) => async () => (await entries()).find((entry) => entry.message === message)
        await browser.waitUntil(logged('Probe der Oberfläche'), { timeoutMsg: 'Der Fehler der Oberfläche fehlt in main.log.' })
        await browser.waitUntil(logged('Probe einer Ablehnung'), { timeoutMsg: 'Die Ablehnung der Oberfläche fehlt in main.log.' })
        const reported = await logged('Probe der Oberfläche')()
        expect(reported.operation).toBe('renderer: Nicht abgefangener Fehler')
        expect(reported.frames.length).toBeGreaterThan(0)
        expect((await logged('Probe einer Ablehnung')()).operation).toBe('renderer: Unbehandelte Ablehnung')

        // Absturz: Das Fenster fragt, „Neu laden“ holt die Oberfläche samt Terminals zurück.
        // Der Treiber steht dabei auf der Startseite: Am abgestürzten Tab bliebe er hängen („tab crashed“).
        await showStartPage()
        // Unter Linux schreibt ein Absturz erst einen Core-Dump (etwa an systemd-coredump),
        // das dauert Sekunden bis Minuten. Ein beendeter Renderer meldet sich sofort
        // („killed“), und die App behandelt jedes Ende außer „clean-exit“ gleich.
        await browser.electron.execute((electron, name, kill) => {
          const page = electron.BrowserWindow.getAllWindows()
            .find((window) => window.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === name).webContents
          globalThis.minimapCrashed = page
          setTimeout(() => kill ? process.kill(page.getOSProcessId(), 'SIGKILL') : page.forcefullyCrashRenderer(), 100)
        }, projectName, process.platform === 'linux')
        await waitForCalls(message, 1)
        const [, options] = message.mock.calls[0]
        expect(options.message).toBe('Die Ansicht ist abgestürzt')
        expect(options.buttons).toEqual(['Neu laden', 'Fenster schließen'])
        expect(options.defaultId).toBe(0)
        await browser.waitUntil(async () => (await entries()).some((entry) => entry.operation === 'Oberfläche abgestürzt'), {
          timeoutMsg: 'Der Absturz fehlt in main.log.'
        })

        // Die neu geladene Seite liest der Fall über den Hauptprozess, der Treiber bleibt auf der Startseite.
        const terminalText = () => browser.electron.execute(() => {
          const page = globalThis.minimapCrashed
          if (page.isDestroyed() || page.isCrashed() || page.isLoading()) return ''
          return page.executeJavaScript("(() => { const t = document.querySelector('article.has-live .host')?.minimapTerminal; if (!t) return ''; const b = t.buffer.active; let s = ''; for (let r = 0; r < b.length; r += 1) s += (b.getLine(r)?.translateToString(true) ?? '') + '\\n'; return s })()")
        }).catch(() => '')
        await browser.waitUntil(async () => (await terminalText()).includes('Echo bereit.'), {
          timeout: 20_000,
          timeoutMsg: 'Nach dem Neuladen zeigt das Terminal nichts.'
        })
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('zeigt im Titel, wie viele Sessions dich brauchen (Feinschliff 14)', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    // Den Stand macht der Test selbst: Keine Session wartet, dann eine, dann zwei.
    const answered = JSON.parse(agents).map((agent) => agent.status === 'waiting' ? { ...agent, status: 'busy' } : agent)
    const waiting = (id, sessionId) => ({ sessionId, id, kind: 'background', status: 'waiting', cwd: project, startedAt: Date.now() })
    const titleIs = (expected, timeoutMsg) => browser.waitUntil(async () => (await fullTitle(projectName)) === expected,
      { timeoutMsg }).catch(async (error) => { throw new Error(`${error.message} Titel: ${await fullTitle(projectName)}`) })
    try {
      await writeFile(agentsFile, JSON.stringify(answered))
      await openProject()
      await titleIs(`${projectName} – Minimap`, 'Ohne wartende Session steht eine Zahl im Titel.')
      await writeFile(agentsFile, JSON.stringify([...answered, waiting('wartet14a', '00000000-0000-4000-8000-000000000003')]))
      await titleIs(`(1) ${projectName} – Minimap`, 'Die Zahl kam nicht in den Titel.')
      await writeFile(agentsFile, JSON.stringify([...answered, waiting('wartet14a', '00000000-0000-4000-8000-000000000003'),
        { ...JSON.parse(agents).find((agent) => agent.status === 'waiting'), status: 'waiting' }]))
      await titleIs(`(2) ${projectName} – Minimap`, 'Die Zahl stieg nicht auf 2.')
      // Antwortet jemand, verschwindet die Zahl wieder.
      await writeFile(agentsFile, JSON.stringify(answered))
      await titleIs(`${projectName} – Minimap`, 'Die Zahl blieb im Titel.')
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  it('merkt sich Größe und Lage des Fensters je Umgebung (Feinschliff 15)', async () => {
    const boundsOf = () => browser.electron.execute((electron, wanted) => {
      const window = electron.BrowserWindow.getAllWindows().find((open) => open.getTitle().includes(wanted))
      return { bounds: window.getBounds(), minimum: window.getMinimumSize() }
    }, projectName)
    const stateFile = await browser.electron.execute((electron) =>
      electron.app.getPath('userData') + '/window-state.json')
    try {
      await openProject()
      expect((await boundsOf()).minimum).toEqual([640, 420])
      // Innerhalb des Bildschirms, auch auf einem kleinen (Runner in CI: 1024 × 768):
      // macOS schiebt ein Fenster, das hinausragt, zurück, und die Lage wäre eine andere.
      const area = await browser.electron.execute((electron) => electron.screen.getPrimaryDisplay().workArea)
      const wanted = { x: area.x + 40, y: area.y + 30, width: 720, height: 480 }
      await browser.electron.execute((electron, name, bounds) => {
        electron.BrowserWindow.getAllWindows().find((open) => open.getTitle().includes(name)).setBounds(bounds)
      }, projectName, wanted)
      await browser.waitUntil(async () => (await boundsOf()).bounds.width === wanted.width)
      // Die Fensterverwaltung darf die Lage noch rücken (GNOME unter X11 schiebt
      // das Fenster unter seine Leiste): Gemerkt wird, wo das Fenster wirklich stand.
      let placed = (await boundsOf()).bounds
      await browser.waitUntil(async () => {
        await new Promise((done) => setTimeout(done, 200))
        const now = (await boundsOf()).bounds
        const still = JSON.stringify(now) === JSON.stringify(placed)
        placed = now
        return still
      }, { timeoutMsg: 'Das Fenster kam nicht zur Ruhe.' })
      // Die Startseite hält die App offen, während das Fenster zu ist.
      startWindow = await showStartPage()
      await browser.electron.execute((electron, name) => {
        electron.BrowserWindow.getAllWindows().find((open) => open.getTitle().includes(name)).close()
      }, projectName)
      await expectWindows(startTitle)
      await browser.switchToWindow(startWindow)
      await openProject()
      expect((await boundsOf()).bounds).toEqual(placed)
      expect({ width: placed.width, height: placed.height }).toEqual({ width: wanted.width, height: wanted.height })
    } finally {
      await rm(stateFile, { force: true })
    }
  })

  it('hat ein deutsches Menü, feste Rechte und lässt nur das Kopieren zu', async () => {
    const menu = await browser.electron.execute((electron) =>
      electron.Menu.getApplicationMenu().items.map((item) => item.label))
    // Feinschliff 15: Wörter je System, die Diagnose steht unter „Hilfe“.
    expect(menu).toEqual(process.platform === 'darwin'
      ? ['Minimap', 'Datei', 'Bearbeiten', 'Darstellung', 'Gehe zu', 'Fenster', 'Hilfe']
      : ['Datei', 'Bearbeiten', 'Ansicht', 'Gehe zu', 'Fenster', 'Hilfe'])

    const preferences = await browser.electron.execute((electron) => {
      const { sandbox, contextIsolation, nodeIntegration } =
        electron.BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences()
      return { sandbox, contextIsolation, nodeIntegration }
    })
    expect(preferences).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false })

    expect(await browser.execute(() => Notification.requestPermission())).toBe('denied')

    const before = await browser.electron.execute((electron) => electron.clipboard.readText())
    try {
      // Wie die Knöpfe „Kopieren“: nach einem echten Klick.
      await browser.execute(() => {
        const button = document.createElement('button')
        button.id = 'probe-kopieren'
        button.textContent = 'Probe kopieren'
        button.onclick = () => navigator.clipboard.writeText('Probe Zwischenablage').then(
          () => { button.dataset.result = 'ok' },
          (error) => { button.dataset.result = String(error) }
        )
        document.body.append(button)
      })
      await $('#probe-kopieren').click()
      await browser.waitUntil(async () => (await $('#probe-kopieren').getAttribute('data-result')) !== null)
      expect(await $('#probe-kopieren').getAttribute('data-result')).toBe('ok')
      expect(await browser.electron.execute((electron) => electron.clipboard.readText())).toBe('Probe Zwischenablage')
    } finally {
      await browser.execute(() => document.getElementById('probe-kopieren')?.remove())
      await browser.electron.execute((electron, text) => electron.clipboard.writeText(text), before)
    }
  })

  it('schaltet ohne Neustart auf Englisch und zurück', async () => {
    /** Wählt im Menü „Ansicht → Sprache“ den Eintrag mit diesem Namen. */
    const chooseLanguage = (label) => browser.electron.execute((electron, wanted) => {
      const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
      all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted).click()
    }, label)
    const menuLabels = () => browser.electron.execute((electron) =>
      electron.Menu.getApplicationMenu().items.map((item) => item.label))

    const projectWindow = await openProject()
    // run.mjs nagelt Deutsch fest; das Umschalten im Menü soll hier wirken.
    await browser.electron.execute(() => { delete process.env.MINIMAP_LANGUAGE })
    try {
      await chooseLanguage('English')
      const own = ['File', 'Edit', 'View', 'Go', 'Window', 'Help']
      expect(await menuLabels()).toEqual(process.platform === 'darwin' ? ['Minimap', ...own] : own)
      // Das offene Fenster folgt ohne Neuladen.
      await browser.switchToWindow(projectWindow)
      await browser.waitUntil(async () => (await browser.execute(() => document.documentElement.lang)) === 'en')
      await expect($('[aria-label="Sessions by status"]')).toBeDisplayed()
      // Ein neues Fenster öffnet gleich auf Englisch.
      const known = await browser.getWindowHandles()
      await browser.electron.execute((electron) => {
        const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
        file.submenu.items.find((item) => item.label === 'Home').click()
      })
      await switchToNewWindow(known, 'h1=Home')
      // Schon beim Laden, nicht erst über die Nachfrage danach: kein Aufblitzen.
      expect(await browser.execute(() => window.minimap.language)).toBe('en')

      await chooseLanguage('Deutsch')
      await expect($('h1=Startseite')).toBeDisplayed()
      expect((await menuLabels()).at(-1)).toBe('Hilfe')
    } finally {
      await chooseLanguage('Deutsch').catch(() => undefined)
      await browser.electron.execute(() => { process.env.MINIMAP_LANGUAGE = 'de' })
    }
  })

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
        await expect(preview()).toHaveText(expect.stringContaining('außerhalb des Ordners'))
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
      const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
      const item = file.submenu.items.find((entry) => entry.label === wanted)
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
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
            const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
            const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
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
          const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
          const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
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
          electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title).close()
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

        // Unter Windows und Linux endet die App mit dem letzten Fenster.
        if (!isMac) return leaveDiscarding()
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

    it('öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog mit der Datei im Prompt (session-templates/08)', async () => {
      const newSessionLabel = 'Neue Session mit Datei…'
      const picker = $('dialog.template-picker')
      const form = $('dialog.new-session-dialog')
      await openProject()
      try {
        // Nur Dateien: Ordner haben den Eintrag nicht.
        expect(await menuOf(fileRow('README.md'))).toContainEqual([newSessionLabel, true])
        expect((await menuOf(fileRow('docs'))).map(([label]) => label)).not.toContain(newSessionLabel)

        // „Keine Vorlage“ steht zuerst und ist gewählt: nur die Erwähnung, wie beim Ziehen.
        await menuOf(fileRow(spaced))
        await chooseInEntryMenu(newSessionLabel)
        await expect(picker.$('h1')).toHaveText('Neue Session mit Vorlage')
        await expect(picker).toHaveText(expect.stringContaining(`Mit der Datei ${spaced}.`))
        const names = await picker.$$('.option-name').map((name) => name.getText())
        expect(names).toEqual(['Keine Vorlage', 'Grilling ohne Ticket', 'Idee zu Feature', 'Recherche ohne Ticket', 'Worktree vorbereiten'])
        await expect(picker.$('input[type="radio"]:checked')).toBeFocused()
        const mention = `@"${spaced}"`
        // Mit Leerzeichen zum Weiterschreiben; toHaveValue schnitte es ab.
        await expect(picker.$('textarea')).toHaveValue(mention)
        expect(await picker.$('textarea').getValue()).toBe(`${mention} `)
        // Ohne Platzhalter am Anfang, mit {{datei}} an dessen Stelle (hinter dem Skill).
        await picker.$('label*=Idee zu Feature').click()
        await expect(picker.$('textarea')).toHaveValue(expect.stringContaining('Ich habe eine Idee'))
        expect((await picker.$('textarea').getValue()).startsWith(`${mention}\n\nIch habe eine Idee`)).toBe(true)
        await picker.$('label*=Grilling ohne Ticket').click()
        await expect(picker.$('textarea')).toHaveValue(expect.stringMatching(/^\/grilling @"Meine Notiz \(alt\)\.md"\n\n/))
        await browser.keys(Key.Escape)
        await expect(picker).not.toBeExisting()
        await expect(form).not.toExist()

        // „Weiter“ öffnet „Neue Session“ mit dem Prompt; Ordner und Modell bleiben wählbar.
        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu(newSessionLabel)
        await picker.$('label*=Recherche ohne Ticket').click()
        await picker.$('button*=Weiter').click()
        await expect(picker).not.toBeExisting()
        await expect(form).toBeDisplayed()
        await expect(form.$('textarea')).toHaveValue(expect.stringMatching(/^\/research @README\.md\n\n/))
        await expect(form.$('.caption=Startordner')).toBeDisplayed()
        await expect(form.$$('select')[0]).toBeDisplayed()
        await browser.keys(Key.Escape)
        await expect(form).not.toExist()

        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu(newSessionLabel)
        await picker.$('button*=Weiter').click()
        await expect(form.$('textarea')).toHaveValue('@README.md')
        expect(await form.$('textarea').getValue()).toBe('@README.md ')
        await browser.keys(Key.Escape)
        await expect(form).not.toExist()
      } finally {
        await restoreMenus()
      }
    })

    it('nimmt bei „Neue Session mit Datei…“ alle markierten Dateien in Baumreihenfolge mit (session-templates/10)', async () => {
      const picker = $('dialog.template-picker')
      const form = $('dialog.new-session-dialog')
      const extra = 'zz-mehrfach-extra.md'
      await writeFile(join(project, extra), '# extra\n')
      const toggleKey = isMac ? Key.Command : Key.Ctrl
      /** Klick mit gedrückter Taste, wie ihn das System schickt. */
      const clickWith = async (key, element) => {
        const target = await element
        await browser.actions([
          browser.action('key').down(key).pause(10).pause(10).pause(10).up(key),
          browser.action('pointer').pause(10).move({ origin: target }).down().up().pause(10)
        ])
      }
      const selectedRows = () => browser.execute(() =>
        [...document.querySelectorAll('#environment-explorer [role="treeitem"][aria-selected="true"]')].map((item) => item.title.split('\n')[0]))
      const labels = async (row) => (await menuOf(row)).map(([label]) => label)
      // Im Baum steht die Notiz vor README.md, gewählt wird andersherum; dazu ein Ordner.
      const mentions = `@"${spaced}" @README.md`
      await openProject()
      try {
        await expect(fileRow(extra)).toBeDisplayed()
        await fileRow('README.md').click()
        await clickWith(toggleKey, fileRow(spaced))
        await clickWith(toggleKey, fileRow('docs'))
        await browser.waitUntil(async () => (await selectedRows()).length === 3, { timeoutMsg: 'Die Mehrfachauswahl entstand nicht.' })

        // Der markierte Ordner zählt nicht mit; „Löschen …“ bleibt für die ganze Auswahl.
        const items = await labels(fileRow('README.md'))
        expect(items).toContain('Neue Session mit 2 Dateien…')
        expect(items).not.toContain('Neue Session mit Datei…')
        expect(items).toContain('Löschen …')
        // Auf dem Ordner selbst gibt es den Eintrag nicht.
        expect((await labels(fileRow('docs'))).join()).not.toContain('Neue Session')
        // Eine Datei außerhalb der Auswahl: nur sie.
        expect(await labels(fileRow(extra))).toContain('Neue Session mit Datei…')

        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu('Neue Session mit 2 Dateien…')
        await expect(picker).toHaveText(expect.stringContaining('Mit 2 Dateien.'))
        await expect(picker).toHaveText(expect.stringContaining('Nur die Dateien im Prompt.'))
        // Ohne Vorlage: alle Erwähnungen in Baumreihenfolge, mit Leerzeichen zum Weiterschreiben.
        await expect(picker.$('textarea')).toHaveValue(mentions)
        expect(await picker.$('textarea').getValue()).toBe(`${mentions} `)
        // Ohne Platzhalter am Anfang, mit {{datei}} an dessen Stelle.
        await picker.$('label*=Idee zu Feature').click()
        await expect(picker.$('textarea')).toHaveValue(expect.stringContaining('Ich habe eine Idee'))
        expect((await picker.$('textarea').getValue()).startsWith(`${mentions}\n\nIch habe eine Idee`)).toBe(true)
        await picker.$('label*=Grilling ohne Ticket').click()
        await expect(picker.$('textarea')).toHaveValue(expect.stringContaining(`/grilling ${mentions}\n\n`))
        await picker.$('button*=Weiter').click()
        await expect(form).toBeDisplayed()
        expect((await form.$('textarea').getValue()).startsWith(`/grilling ${mentions}\n\n`)).toBe(true)
        await browser.keys(Key.Escape)
        await expect(form).not.toExist()

        // Eine Datei außerhalb der Auswahl gewählt: nur sie im Prompt.
        await menuOf(fileRow(extra))
        await chooseInEntryMenu('Neue Session mit Datei…')
        await expect(picker).toHaveText(expect.stringContaining(`Mit der Datei ${extra}.`))
        expect(await picker.$('textarea').getValue()).toBe(`@${extra} `)
        await browser.keys(Key.Escape)
        await expect(picker).not.toBeExisting()
      } finally {
        await restoreMenus()
        // Ein Klick ohne Taste hebt die Auswahl auf.
        await fileRow('README.md').click()
        await rm(join(project, extra), { force: true })
      }
    })

    // Unter macOS fügt Cmd+V über das Menü ein, dort bleibt alles wie es war.
    ;(isWindows ? it : it.skip)('fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile', async () => {
      await runInBackground('tasten03')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeDisplayed()
      await attachStarted('tasten03')
      const before = await browser.electron.execute((electron) => electron.clipboard.readText())
      try {
        await browser.electron.execute((electron) => electron.clipboard.writeText('aus der Ablage'))
        await browser.waitUntil(() => browser.execute(() => document.activeElement.className === 'xterm-helper-textarea'))
        await browser.keys([Key.Ctrl, 'v'])
        const pasted = '\x1b[200~aus der Ablage\x1b[201~'
        await browser.waitUntil(async () => (await received('tasten03')) === pasted, {
          timeoutMsg: 'Strg+V hat den Text nicht als Eingefügtes geschickt.'
        })
        await browser.keys([Key.Shift, Key.Enter])
        await browser.waitUntil(async () => (await received('tasten03')) === `${pasted}\n`, {
          timeoutMsg: 'Umschalt+Enter hat keine neue Zeile geschickt.'
        })
      } finally {
        await browser.electron.execute((electron, text) => electron.clipboard.writeText(text), before)
      }
    })

    // Wie aus dem Snipping Tool (nur Bild) und dem Explorer (Dateien), über .NET gesetzt.
    ;(isWindows ? it : it.skip)('fügt mit Strg+V Bild, Dateien und nichts Einfügbares richtig ein (T14)', async () => {
      const windowsClipboard = (script) => execFileSync('powershell', [
        '-NoProfile', '-STA', '-Command',
        `Add-Type -AssemblyName System.Windows.Forms, System.Drawing; ${script}`
      ])
      await runInBackground('tasten09')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeDisplayed()
      await attachStarted('tasten09')
      const before = await browser.electron.execute((electron) => electron.clipboard.readText())
      const notice = () => $('.pane:not(.preview) .paste-notice')
      try {
        await browser.waitUntil(() => browser.execute(() => document.activeElement.className === 'xterm-helper-textarea'))
        windowsClipboard('$b = New-Object System.Drawing.Bitmap 4,4; [System.Windows.Forms.Clipboard]::SetImage($b)')
        await browser.keys([Key.Ctrl, 'v'])
        await browser.waitUntil(async () => (await received('tasten09')) === '\x1bv', {
          timeoutMsg: 'Strg+V hat bei einem Bild kein Alt+V geschickt.'
        })
        windowsClipboard([
          '$c = New-Object System.Collections.Specialized.StringCollection',
          "[void]$c.Add('C:\\Ordner mit Leerzeichen\\a.txt'); [void]$c.Add('C:\\b.txt')",
          '[System.Windows.Forms.Clipboard]::SetFileDropList($c)'
        ].join('; '))
        await browser.keys([Key.Ctrl, 'v'])
        const paths = '\x1b[200~"C:\\Ordner mit Leerzeichen\\a.txt" C:\\b.txt \x1b[201~'
        await browser.waitUntil(async () => (await received('tasten09')) === `\x1bv${paths}`, {
          timeoutMsg: 'Strg+V hat kopierte Dateien nicht als Pfade eingefügt.'
        })
        await browser.electron.execute((electron) => electron.clipboard.clear())
        await browser.keys([Key.Ctrl, 'v'])
        await expect(notice()).toBeDisplayed()
        await expect(notice()).toHaveText(expect.stringContaining('Nichts zum Einfügen'))
        expect(await received('tasten09')).toBe(`\x1bv${paths}`)
        await notice().waitForDisplayed({ reverse: true, timeout: 5_000 })
      } finally {
        await browser.electron.execute((electron, text) => electron.clipboard.writeText(text), before)
      }
    })

    // Claude Code fügt im Mausmodus bei einem gemeldeten Rechtsklick selbst ein: Das gäbe es doppelt.
    ;(isWindows ? it : it.skip)('fügt mit Rechtsklick einmal ein und meldet die rechte Taste nicht im Mausmodus (T14)', async () => {
      await runInBackground('maus09')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeDisplayed()
      await attachStarted('maus09')
      await browser.waitUntil(() => browser.execute(() =>
        !!document.querySelector('.fullscreen:not(.hidden) .xterm.enable-mouse-events')))
      const before = await browser.electron.execute((electron) => electron.clipboard.readText())
      try {
        await browser.electron.execute((electron) => electron.clipboard.writeText('rechts'))
        await browser.waitUntil(() => browser.execute(() => !document.querySelector('.start-steps')))
        await $('.pane:not(.preview) .host').click({ button: 'right' })
        // Bewegungen ohne Taste (SGR: Bit 32 und Taste 3, mit Umschalt usw.) darf claude sehen, Tasten nicht.
        const withoutMoves = async () => (await received('maus09'))
          // eslint-disable-next-line no-control-regex -- Mausmeldungen sind Steuerfolgen.
          .replace(/\x1b\[<(\d+);\d+;\d+M/g, (report, code) => ((code & 35) === 35 ? '' : report))
        await browser.waitUntil(async () => (await withoutMoves()).includes('rechts'))
        // Etwas Zeit für eine verspätete Meldung der Maus.
        await browser.pause(300)
        expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')

        // Umschalt+Ziehen markiert „Farbe“. Danach geht die Maus weiter, wie zum Rechtsklick.
        const row = await browser.execute(() => {
          const rect = document.querySelector('.pane:not(.preview) .xterm-rows > div > span').getBoundingClientRect()
          return { x: Math.round(rect.left + 2), right: Math.round(rect.right - 2), y: Math.round(rect.top + rect.height / 2) }
        })
        await browser.actions([
          browser.action('key').down(Key.Shift).pause(10).pause(10).pause(10).pause(10).up(Key.Shift),
          browser.action('pointer')
            .move({ x: row.x, y: row.y }).down({ button: 0 }).move({ x: row.right, y: row.y, duration: 100 }).up({ button: 0 }).pause(10)
        ])
        await browser.action('pointer').move({ x: row.right + 40, y: row.y + 30, duration: 100 }).perform()
        await browser.action('pointer')
          .move({ x: row.right + 40, y: row.y + 30 }).down({ button: 2 }).up({ button: 2 }).perform()
        await browser.waitUntil(async () =>
          (await browser.electron.execute((electron) => electron.clipboard.readText())) === 'Farbe', {
          timeoutMsg: 'Nach dem Bewegen der Maus kopierte der Rechtsklick die Markierung nicht.'
        })
        await browser.pause(300)
        expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')
      } finally {
        await browser.electron.execute((electron, text) => electron.clipboard.writeText(text), before)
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

  describe('Links und Öffnen absichern (Feinschliff 18)', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) => readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    let agents

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    after(async () => {
      await writeFile(agentsFile, agents)
    })

    /** Die Mitte eines Textes im Terminal, in Koordinaten des Fensters. */
    const centerOf = (text) => browser.execute((wanted) => {
      // Aus Puffer und Zellgröße gerechnet: Zeilen im DOM gibt es nur unter Windows, unter macOS zeichnet WebGL.
      const host = document.querySelector('.pane:not(.preview) .host')
      const terminal = host?.minimapTerminal
      const cell = terminal?._core?._renderService?.dimensions?.css?.cell
      const screen = host?.querySelector('.xterm-screen')?.getBoundingClientRect()
      if (!terminal || !cell || !screen) return undefined
      const buffer = terminal.buffer.active
      for (let row = 0; row < terminal.rows; row += 1) {
        const at = (buffer.getLine(buffer.viewportY + row)?.translateToString(true) ?? '').indexOf(wanted)
        if (at < 0) continue
        return {
          x: Math.round(screen.x + (at + wanted.length / 2) * cell.width),
          y: Math.round(screen.y + (row + 0.5) * cell.height)
        }
      }
      return undefined
    }, text)

    /** Fährt über den Text, bis xterm den Link erkannt hat (das Ziel steht dann daneben). */
    async function hoverAndClick(text) {
      let point
      await browser.waitUntil(async () => {
        point = await centerOf(text)
        await browser.action('pointer')
          // Erst auf eine leere Zelle derselben Zeile: xterm meldet das Darüberfahren nur beim Wechsel der Zelle.
          .move({ origin: 'viewport', x: point.x + 300, y: point.y })
          .pause(50)
          .move({ origin: 'viewport', x: point.x, y: point.y })
          .pause(150)
          .perform(true)
        return $('.link-tip').isExisting()
      }, { timeout: 10000, interval: 300 })
      return point
    }

    /** Klickt an der Stelle, in einer Folge mit der Bewegung: xterm will Drücken und Loslassen auf demselben Link. */
    const clickAt = (point) => browser.action('pointer')
      .move({ origin: 'viewport', x: point.x, y: point.y })
      .pause(100)
      .down()
      .pause(50)
      .up()
      .perform()

    it('fragt vor einem Link, dessen Text ein anderes Ziel nennt, und öffnet einen ehrlichen direkt', async () => {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), {
        sessionId: '00000000-0000-4000-8000-000000000003', id: 'link18', kind: 'background',
        status: 'idle', cwd: project, startedAt: Date.now()
      }]))
      const external = await browser.electron.mock('shell', 'openExternal')
      try {
        await external.mockResolvedValue()
        await openProject()
        await $('article.has-live').click()
        await browser.waitUntil(() => received('link18').then(() => true, () => false))
        await browser.waitUntil(async () => !!(await centerOf('docs.example.com/hilfe')))

        // Über dem Link steht sein echtes Ziel.
        const hidden = await hoverAndClick('docs.example.com/hilfe')
        await expect($('.link-tip')).toHaveText('https://evil.example.net/x')
        await clickAt(hidden)
        const question = $('dialog.link-question')
        await expect(question).toBeDisplayed()
        await expect(question.$('code.address')).toHaveText('https://evil.example.net/x')
        await expect(question.$('button.cancel')).toBeFocused()
        await capture('link-rueckfrage')
        // Bis „Öffnen“ geht nichts an den Browser.
        await browser.pause(300)
        await external.update()
        expect(external.mock.calls).toEqual([])
        // Esc lehnt ab: nichts öffnet, der Fokus ist zurück im Terminal.
        await browser.keys('Escape')
        await expect(question).not.toExist()
        await expect($('.pane:not(.preview) .xterm-helper-textarea')).toBeFocused()
        await external.update()
        expect(external.mock.calls).toEqual([])

        await clickAt(await hoverAndClick('docs.example.com/hilfe'))
        await expect(question).toBeDisplayed()
        await question.$('button.confirm').click()
        await waitForCalls(external, 1)
        expect(external.mock.calls).toEqual([['https://evil.example.net/x']])
        await expect(question).not.toExist()

        // Nennt der Text das Ziel, öffnet der Klick ohne Rückfrage.
        await clickAt(await hoverAndClick('https://example.com/gleich'))
        await waitForCalls(external, 2)
        expect(external.mock.calls[1]).toEqual(['https://example.com/gleich'])
        await expect($('dialog.link-question')).not.toExist()
      } finally {
        await external.mockRestore()
        await writeFile(agentsFile, agents)
        if (await backToGrid().isDisplayed()) await backToGrid().click()
      }
    })

    it('fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe', async () => {
      const script = join(project, 'start18.bat')
      await writeFile(script, '@echo off\r\necho Hallo\r\n')
      const openPath = await browser.electron.mock('shell', 'openPath')
      const showItem = await browser.electron.mock('shell', 'showItemInFolder')
      try {
        await openPath.mockResolvedValue('')
        await withDialogs(async ({ message }) => {
          await openProject()
          // Abbrechen: nichts startet, nichts wird gezeigt.
          await message.mockResolvedValue({ response: 2 })
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(message, 1)
          const [, options] = message.mock.calls[0]
          expect(options.message).toBe('„start18.bat“ kann ein Programm starten. Trotzdem öffnen?')
          expect(options.buttons).toEqual([showInFolder, 'Öffnen', 'Abbrechen'])
          expect(options.defaultId).toBe(0)
          expect(options.cancelId).toBe(2)
          await browser.pause(300)
          await openPath.update()
          await showItem.update()
          expect(openPath.mock.calls).toEqual([])
          expect(showItem.mock.calls).toEqual([])

          // Die Vorgabe zeigt die Datei im Ordner, statt sie zu starten.
          await message.mockResolvedValue({ response: 0 })
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(showItem, 1)
          await openPath.update()
          expect(openPath.mock.calls).toEqual([])

          // Erst „Öffnen“ startet sie.
          await message.mockResolvedValue({ response: 1 })
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(openPath, 1)
          expect(openPath.mock.calls[0][0]).toMatch(/start18\.bat$/)
        })
      } finally {
        await restoreMenus()
        await openPath.mockRestore()
        await showItem.mockRestore()
        await rm(script, { force: true })
      }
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
      await runInBackground('geteilt8')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeDisplayed()
      await attachStarted('geteilt8')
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
        await browser.waitUntil(async () => (await received('geteilt8')).includes(second))
        expect(await received('geteilt8')).toBe(`\x1b[200~@${second} \x1b[201~`)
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
      // Das Terminal passt seine Größe an. Rahmen und Innenabstand nehmen 42px.
      await browser.waitUntil(async () => {
        const { terminal, session } = await rects()
        return terminal.width < session.width && terminal.width > session.width - 50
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

  describe('Mit der Tastatur durch die App (Feinschliff 13)', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const fileRow = (name) => $(`[role="treeitem"][title="${name}"]`)
    const tile = () => $('article.has-live')
    const terminalFocused = () => browser.waitUntil(() =>
      browser.execute(() => document.activeElement?.className === 'xterm-helper-textarea'),
    { timeoutMsg: 'Das Terminal hat den Fokus nicht.' })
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

    /**
     * Ein echter Tastendruck im Fenster der Umgebung, wie von der Tastatur: Er
     * geht erst an die Seite und nur, wenn sie ihn nicht abfängt, ans Menü.
     */
    const press = (keyCode, modifiers) => browser.electron.execute((electron, title, keyCode, modifiers) => {
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
      window.focus()
      window.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
      window.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
    }, projectName, keyCode, modifiers)
    const ctrlShift = ['control', 'shift']

    async function backToTerminal() {
      if (await $('h1=Sessions').isDisplayed()) await tile().click()
      await expect($('.pane:not(.preview) .host')).toBeDisplayed()
      await $('.pane:not(.preview) .host').click()
      await terminalFocused()
    }

    before(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    after(async () => {
      await writeFile(agentsFile, agents)
    })

    // Unter macOS gilt Cmd, das xterm.js nicht anfasst; echte Tasten erreichen
    // das Menü von macOS im Test nicht. Die Werte prüft dort `menu-template.test.ts`.
    ;(isWindows ? it : it.skip)('führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt', async () => {
      await runInBackground('kuerzel13')
      await openProject()
      await tile().click()
      await attachStarted('kuerzel13')
      await backToTerminal()
      const before = await received('kuerzel13')
      await withDialogs(async ({ choose }) => {
        // Strg+Umschalt+G: zurück ins Raster.
        await press('G', ctrlShift)
        await expect($('h1=Sessions')).toBeDisplayed()
        await expect($('.pane:not(.preview) .host')).not.toBeDisplayed()

        // Strg+Umschalt+S: die Liste oben auf, der Fokus darin.
        await backToTerminal()
        await press('S', ctrlShift)
        await expect($('.switch-panel')).toBeDisplayed()
        await browser.waitUntil(() => browser.execute(() => !!document.activeElement?.closest('.switch-panel')),
          { timeoutMsg: 'Der Fokus steht nicht in der Liste.' })
        await browser.keys(Key.Escape)
        await expect($('.switch-panel')).not.toBeDisplayed()

        // Strg+Umschalt+D: das Popup „Session daneben öffnen“.
        await backToTerminal()
        await press('D', ctrlShift)
        await expect($('h2=Session daneben öffnen')).toBeDisplayed()
        await browser.keys(Key.Escape)
        await expect($('h2=Session daneben öffnen')).not.toBeExisting()

        // Strg+Umschalt+O: die Ordnerauswahl (Strg+O allein bleibt bei claude).
        await backToTerminal()
        await press('O', ctrlShift)
        await waitForCalls(choose, 1)

        // Strg+Umschalt+A: die Session, die dich braucht.
        await backToTerminal()
        await press('A', ctrlShift)
        await expect($('h1.title')).toHaveText(expect.stringContaining(sessionTitles.review))
      })
      // Nichts davon kam als Zeichen bei claude an.
      await browser.pause(300)
      expect(await received('kuerzel13')).toBe(before)

      // Gegenprobe: Strg+O ohne Umschalt geht weiter an claude (^O).
      await press('G', ctrlShift)
      await expect($('h1=Sessions')).toBeDisplayed()
      await backToTerminal()
      await press('O', ['control'])
      await browser.waitUntil(async () => (await received('kuerzel13')) === `${before}\x0f`,
        { timeoutMsg: 'Strg+O kam nicht bei claude an.' })
    })

    it('öffnet eine Datei über „Daneben öffnen“ im Kontextmenü in der zweiten Hälfte', async () => {
      await runInBackground('daneben13')
      await openProject()
      await tile().click()
      await attachStarted('daneben13')
      try {
        const items = await menuOf(fileRow('README.md'))
        expect(items).toContainEqual(['Daneben öffnen', true])
        // Eine Datei im Explorer: mit „Neue Session mit Datei…“ (session-templates/08) und „Löschen …“ (dateien/24).
        expect(items.map(([label]) => label)).toEqual(['In Session einfügen', 'Neue Session mit Datei…', 'Daneben öffnen',
          'Im Standardprogramm öffnen', showInFolder, 'Pfad kopieren', '', 'Löschen …'])
        await chooseInEntryMenu('Daneben öffnen')
        await expect($$('.file-preview')).toBeElementsArrayOfSize(1)
        await expect($('.pane:not(.preview) .host')).toBeDisplayed()
        const { content, preview } = await browser.execute(() => {
          const box = (element) => {
            const rect = element.getBoundingClientRect()
            return { x: Math.round(rect.x), width: Math.round(rect.width) }
          }
          return { content: box(document.querySelector('.content')), preview: box(document.querySelector('.file-preview')) }
        })
        // Rechts, halb so breit wie der Hauptbereich.
        expect(Math.abs(preview.width * 2 - content.width)).toBeLessThanOrEqual(4)
        expect(Math.abs(preview.x - (content.x + content.width / 2))).toBeLessThanOrEqual(4)
        // Ein Ordner hat keine Vorschau: dort ist der Eintrag aus.
        const folder = await menuOf($('[role="treeitem"][aria-expanded]'))
        expect(folder).toContainEqual(['Daneben öffnen', false])

        // Dasselbe Menü über ⋯ in der Kopfzeile der Vorschau.
        await $('.file-preview button[aria-label="Weitere Aktionen für die Datei"]').click()
        await browser.waitUntil(() => browser.electron.execute(() => !!globalThis.minimapMenu))
        const header = await browser.electron.execute(() =>
          globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled]))
        expect(header.map(([label]) => label)).toEqual(['In Session einfügen', 'Daneben öffnen', 'Im Standardprogramm öffnen',
          showInFolder, 'Pfad kopieren', '', 'Löschen …'])
        expect(header).toContainEqual(['Daneben öffnen', false])
      } finally {
        await restoreMenus()
        await $('.context-top button.back').click()
      }
    })

    it('zeigt die Kürzel in den Tooltips', async () => {
      await runInBackground('tooltip13')
      await openProject()
      const mod = isMac ? 'Cmd' : 'Ctrl'
      await expect($('.new-session')).toHaveAttribute('title',
        `Klick oder ${mod}+N startet sofort, Alt+Klick oder ${mod}+Shift+N öffnet die Optionen`)
      await expect($('button.switch-folder')).toHaveAttribute('title',
        `Ordner wechseln (${isMac ? 'Cmd+O' : 'Ctrl+Shift+O'})`)
      await tile().click()
      await expect($('.context-top button.back')).toHaveAttribute('title', `Zurück zu den Sessions (${mod}+Shift+G)`)
      await expect($('.switch-trigger')).toHaveAttribute('title', `Session wechseln (${mod}+Shift+S)`)
      await expect($('button[aria-label="Daneben"]')).toHaveAttribute('title', expect.stringContaining(`(${mod}+Shift+D)`))
      await $('.context-top button.back').click()

      // Auf Englisch dieselben Kürzel.
      const chooseLanguage = (label) => browser.electron.execute((electron, wanted) => {
        const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
        all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted).click()
      }, label)
      const fixed = await browser.electron.execute(() => process.env.MINIMAP_LANGUAGE)
      await browser.electron.execute(() => { delete process.env.MINIMAP_LANGUAGE })
      try {
        await chooseLanguage('English')
        await expect($('.new-session')).toHaveAttribute('title',
          `Click or press ${mod}+N to start right away. Alt+click or ${mod}+Shift+N opens the options.`)
        await tile().click()
        await expect($('.context-top button.back')).toHaveAttribute('title', `Back to sessions (${mod}+Shift+G)`)
        await $('.context-top button.back').click()
      } finally {
        await chooseLanguage('Deutsch')
        await browser.electron.execute((_electron, value) => { process.env.MINIMAP_LANGUAGE = value }, fixed)
      }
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
      // Der Knopf ist in beiden Kopfzeilen ausgegraut, bleibt aber erreichbar und nennt den Grund (U25).
      const buttons = await pickerButtons()
      expect(buttons).toHaveLength(2)
      for (const button of buttons) {
        await expect(button).toHaveAttribute('aria-disabled', 'true')
        const reason = await browser.execute((element) =>
          document.getElementById(element.getAttribute('aria-describedby'))?.textContent ?? '', button)
        expect(reason).toBe('Es sind bereits zwei Hälften geöffnet.')
      }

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

    it('zeigt ohne Herkunft im Transkript nichts auf der Kachel, in der Kopfzeile „–“ und „Herkunft unbekannt.“ (sessions/40)', async () => {
      const background = { sessionId: idOf(3), id: 'origin03u', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(originals.get('agents')), background]))
      await openProject()
      // Die Kachel zeigt die Herkunft nur, wenn sie bekannt ist; die Fußzeile bleibt.
      await expect(tileOf(sessionTitles.review)).toBeDisplayed()
      await expect(tileOf(sessionTitles.review).$('.location')).not.toExist()
      await expect(tileOf(sessionTitles.finished).$('.location')).not.toExist()
      await expect(tileOf(sessionTitles.finished).$('.tile-meta')).toExist()
      // Kopfzeile im Vollbild: weiter „–“ mit Tooltip.
      await tileOf(sessionTitles.finished).click()
      const origin = $('header.bar .facts').$('span[title="Herkunft unbekannt."]')
      await expect(origin).toBeDisplayed()
      await expect(origin).toHaveText('–')
    })

    it('zeigt die Herkunft in Kachel, Kopfzeile, Session-Auswahl und Umschalter', async () => {
      await startedFrom(1, 'claude-desktop')
      await startedFrom(2, 'claude-vscode')
      await startedFrom(3, 'cli')
      // Session 3 läuft im Hintergrund: Nur so öffnet sie sich im Vollbild. Minimap hängt
      // sich gleich an; dann ist ihr Ort *App*, und der Zusatz „Hintergrund“ entfällt (wie
      // „CLI in Minimap“ in status.test.ts). Den Zusatz prüft status.test.ts.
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
      await expect(tile(sessionTitles.finished)).toHaveText('CLI')
      await expect(tile(sessionTitles.finished)).toHaveAttribute('title', 'Herkunft: im Terminal gestartet.')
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
      await expect(origin).toHaveText('CLI')
      await expect(origin).toHaveAttribute('title', 'Herkunft: im Terminal gestartet.')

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
      // Ohne Subagents zeigt die Kachel keine Liste, auch kein „keine Subagents“ (sessions/40).
      await expect(tile()).toBeDisplayed()
      await expect(tileList()).not.toExist()

      await mkdir(folder, { recursive: true })
      await writeMeta('a1', { agentType: 'Explore', description: 'Dateien suchen' })
      await writeMeta('a2', { agentType: 'general-purpose', name: hostile, finished: true })
      // Ohne „finished“ gilt der Subagent als laufend, solange das Transkript kein Ende nennt.
      await waitForText(tileList, 'läuft')
      expect(await lines('article .subagents')).toEqual([
        'Explore · Dateien suchen | läuft | rgb(162, 191, 255) | normal',
        // Fertig ist gedämpft, nicht grün: Grün heißt „frei“ (app-rahmen/21, F6).
        `${hostile} | fertig | rgb(164, 175, 191) | normal`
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
      await expect(tileList()).not.toExist()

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
      // Keine eigene Zeile (L4, U5): Die Subagents stehen in der Kopfzeile, Namen im Tooltip.
      await waitForText(header, '30 Subagents')
      await expect(fullscreenRow()).not.toExist()
      const listed = await header().$('.subagent-count').getAttribute('title')
      expect(listed.split('\n')).toHaveLength(30)
      expect(listed.split('\n')[0]).toMatch(/^general-purpose · Aufgabe 29 .* · läuft$/)
      expect(await terminalState()).toEqual({ ...before, same: true })
      const layout = await browser.execute(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        const pane = box('.pane:not(.preview)')
        const host = box('.pane:not(.preview) .host')
        const frame = document.querySelector('.fullscreen:not(.hidden) .terminal-frame')
        // Zwischen Kopfzeile und Rahmen liegt nur dessen eigener Rand, keine Zeile.
        const gap = frame.getBoundingClientRect().top - box('.fullscreen:not(.hidden) header.bar').bottom
        return { underHeader: gap - parseFloat(getComputedStyle(frame).marginTop),
          terminalFits: host.bottom <= pane.bottom }
      })
      expect(layout).toEqual({ underHeader: 0, terminalFits: true })

      await rm(folder, { recursive: true, force: true })
      await expect(header()).not.toHaveText(expect.stringContaining('Subagent'))
      await expect($('.fullscreen:not(.hidden) .subagents')).not.toExist()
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
      const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
      const item = file.submenu.items.find(({ label }) => label === 'Datei suchen …')
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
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

    it('zeigt einen Namen aus dem Projekt vor demselben aus node_modules (Feinschliff 13)', async () => {
      // Länger als der Pfad in node_modules: Ohne Rangfolge stünde dieser vorn.
      const deep = join(project, 'tief', 'tiefer', 'am-tiefsten')
      await mkdir(deep, { recursive: true })
      await writeFile(join(deep, 'tief-im-paket.js'), '')
      try {
        await openProject()
        await $('button[aria-label="Datei suchen"]').click()
        await field().setValue('tief-im-paket')
        await browser.waitUntil(async () => (await hits()).length === 2, { timeoutMsg: 'Es sind nicht zwei Treffer.' })
        const texts = await hits().map((hit) => hit.getText())
        expect(texts[0]).toContain('tief/tiefer/am-tiefsten')
        expect(texts[1]).toContain('node_modules/paket')
        await browser.keys(Key.Escape)
      } finally {
        await rm(join(project, 'tief'), { recursive: true, force: true })
      }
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
      const hiddenHint = 'Versteckt: Der Name oder ein Ordner darüber beginnt mit einem Punkt.'
      expect(await browser.execute(() => {
        // Die erste Zeile des Tooltips ist der Pfad; versteckte nennen es darunter (dateien/23).
        const row = (path) => [...document.querySelectorAll('[role="treeitem"]')].find((item) => item.title.split('\n')[0] === path)
        const color = (element) => getComputedStyle(element).color
        const folder = row('.git')
        const file = row('.git/HEAD')
        const ordinaryFile = row('README.md')
        return {
          folder: color(folder) === color(file),
          file: color(file) !== color(ordinaryFile),
          glyph: color(file.querySelector('.file-glyph')) === color(file),
          hiddenTitles: [folder.title, file.title],
          ordinaryTitle: ordinaryFile.title
        }
      })).toEqual({ folder: true, file: true, glyph: true,
        hiddenTitles: [`.git\n${hiddenHint}`, `.git/HEAD\n${hiddenHint}`], ordinaryTitle: 'README.md' })
      await expect($('[role="tree"]')).toBeFocused()
      await browser.keys(Key.ArrowRight)
      await browser.keys(Key.Enter)
      await expect($('header .path')).toHaveText('.git/HEAD')
      await $('button[aria-label="Alle zuklappen"]').click()
      await expect(explorerRow('HEAD')).not.toBeExisting()
    })

    it('findet auch in .git und node_modules und zeigt den Pfad nur bei gleichen Namen', async () => {
      await openProject()
      // Electron zeigt es je System als Strg+P bzw. ⌘P.
      expect(await chooseInMenu()).toBe(isMac ? 'Command+P' : 'Control+P')
      // Die Oberfläche schreibt es selbst so wie das Menü.
      expect(await browser.execute(() => document.querySelector('.search-trigger kbd')?.textContent))
        .toBe(isMac ? 'Cmd+P' : 'Ctrl+P')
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
      // Der Hinweis nennt auch Esc (dateien/23).
      await expect(search().$('.search-footer')).toHaveText(expect.stringContaining('Esc schließen'))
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
      const pencil = listEntry(sessionTitles.finished).$('button.rename')
      await expect(pencil).toHaveAttribute('aria-disabled', 'false')
      await pencil.click()
      await expect(nameField()).toHaveValue(sessionTitles.finished)
      await enterName('Startseite fertig')
      await expect(listEntry('Startseite fertig')).toBeDisplayed()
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

  describe('Projekt einrichten (app-rahmen/22)', () => {
    const folder = (name) => join(process.env.MINIMAP_E2E_ROOT, name)
    const setupDialog = () => $('dialog[open].setup-dialog')
    const planRow = (path) => setupDialog().$(`.//ul[contains(@class, "plan")]/li[code[normalize-space(.)="${path}"]]`)
    /** Klappt „… schon da, ohne Änderung“ auf (app-rahmen/23). */
    const showUnchanged = async () => {
      const summary = setupDialog().$('details.unchanged summary')
      await summary.waitForDisplayed({ timeoutMsg: 'Die unveränderten Einträge fehlen' })
      if ((await setupDialog().$('details.unchanged').getAttribute('open')) === null) await summary.click()
    }
    /** Öffnet einen Ordner über „Ordner öffnen“ mit ersetzter Auswahl. */
    const openOther = async (path) => {
      await withDialogs(async ({ choose }) => {
        await pick(choose, path)
        await openFolder().click()
      })
      return switchToNewWindow([startWindow], environmentReady)
    }
    /** Datei → Projekt einrichten …, an das Fenster dieses Ordners. */
    const setupFromMenu = (name) => browser.electron.execute((electron, wanted) => {
      const window = electron.BrowserWindow.getAllWindows().find((one) => one.getTitle().includes(wanted))
      electron.Menu.getApplicationMenu().getMenuItemById('project-setup').click(undefined, window)
    }, name)
    const confirm = async () => {
      await browser.waitUntil(() => setupDialog().$('button[type="submit"]').isEnabled(), { timeoutMsg: '„Einrichten“ bleibt gesperrt' })
      await setupDialog().$('button[type="submit"]').click()
      await expect(setupDialog().$('.outcome')).toHaveText(expect.stringContaining('Eingerichtet.'))
    }
    /** Der Haken „Danach eine Einrichtungs-Session starten“ (app-rahmen/23). */
    const sessionToggle = () => setupDialog().$('.session-choice input[type="checkbox"]')
    const withoutSession = async () => {
      await expect(sessionToggle()).toBeSelected()
      await sessionToggle().click()
      await expect(sessionToggle()).not.toBeSelected()
    }
    const settingsFile = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')
    /** Schaltet in `settings.json` das Öffnen von selbst ein oder aus; die übrigen Einstellungen bleiben. */
    const autoOffer = async (on) => {
      const settings = JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}'))
      await writeFile(settingsFile, JSON.stringify({ ...settings, setupAutoOffer: on }))
    }
    before(() => autoOffer(true))
    after(() => autoOffer(false))

    it('richtet einen leeren Ordner erst nach der Bestätigung ein und blendet danach den Hinweis aus', async () => {
      const empty = folder('Ostlicht')
      await rm(empty, { recursive: true, force: true })
      await mkdir(empty, { recursive: true })
      await openOther(empty)
      // Beim ersten Öffnen geht der Dialog von selbst auf, einmal je Ordner (app-rahmen/23).
      await expect(setupDialog()).toBeDisplayed()
      await expect($('.setup-hint')).toBeDisplayed()
      await browser.waitUntil(async () => (JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}')).setupOffered ?? [])
        .some((path) => path.endsWith('Ostlicht')), { timeoutMsg: 'Das Angebot steht nicht in settings.json' })
      await withoutSession()
      await expect($('#setup-root')).toHaveValue('.scratch')
      await expect(planRow('AGENTS.md')).toHaveText(expect.stringContaining('wird angelegt'))
      await expect(planRow('CLAUDE.md')).toHaveText(expect.stringContaining('wird angelegt'))
      // Der Ticket-Ordner wird wie der Basisordner des Boards geprüft.
      await $('#setup-root').setValue('../draußen')
      await expect($('#setup-root-state')).toHaveText('Der Pfad führt aus dem Ordner hinaus.')
      await expect(setupDialog().$('button[type="submit"]')).toBeDisabled()
      await $('#setup-root').setValue('tickets')
      await expect(planRow('tickets/')).toHaveText(expect.stringContaining('wird angelegt'))
      // Ohne Bestätigung ist nichts geschrieben.
      expect(await readdir(empty)).toEqual([])

      await confirm()
      expect(await readFile(join(empty, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n')
      expect(await readFile(join(empty, 'AGENTS.md'), 'utf8')).toContain('# Ostlicht')
      expect(await readFile(join(empty, 'docs', 'agents', 'issue-tracker.md'), 'utf8')).toContain('`tickets/`')
      expect(JSON.parse(await readFile(join(empty, '.minimap', 'workflow.json'), 'utf8')).root).toBe('tickets')
      const setup = JSON.parse(await readFile(join(empty, '.minimap', 'setup.json'), 'utf8'))
      expect(setup).toMatchObject({ version: 1, language: 'de', agentFile: 'AGENTS.md' })
      expect(Object.keys(setup.files)).toEqual(['AGENTS.md', 'CLAUDE.md', 'GLOSSARY.md', 'docs/agents/issue-tracker.md',
        'docs/agents/triage-labels.md', 'docs/agents/domain.md', 'docs/adr/README.md', 'tickets/erste-schritte/spec.md',
        'tickets/erste-schritte/issues/01-einrichtung-pruefen.md'])
      expect(await readFile(join(empty, 'tickets', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md'), 'utf8')).toContain('# 01: Einrichtung prüfen')
      // Ohne Haken startet keine Session; der Dialog zeigt das Ergebnis.
      await expect($('.start-terminal')).not.toBeExisting()
      // Die Startvorlagen aus session-templates/04.
      expect((await readdir(join(empty, '.minimap', 'templates'))).length).toBeGreaterThan(0)
      expect(JSON.parse(await readFile(join(empty, '.minimap', 'workflow.json'), 'utf8')).prompt).toBeUndefined()
      await expect($('.setup-hint')).not.toBeExisting()

      await setupDialog().$('button=Schließen').click()
      await expect(setupDialog()).not.toBeExisting()
      // Eingerichtet: Der Dialog sagt es, statt etwas anzubieten.
      await setupFromMenu('Ostlicht')
      await expect(setupDialog().$('.outcome')).toHaveText(expect.stringContaining('schon eingerichtet'))
    })

    it('ergänzt eine vorhandene CLAUDE.md und lässt den Hinweis für den Ordner ausblenden', async () => {
      const withClaude = folder('Westwind')
      await rm(withClaude, { recursive: true, force: true })
      await mkdir(withClaude, { recursive: true })
      await writeFile(join(withClaude, 'CLAUDE.md'), '# Regeln\n')
      await writeFile(join(withClaude, 'GLOSSARY.md'), '# Eigenes Glossar\n')
      await openOther(withClaude)
      // Von selbst aufgegangen; „Abbrechen“ schreibt nichts.
      await setupDialog().$('button*=Abbrechen').click()
      await expect(setupDialog()).not.toBeExisting()
      expect((await readdir(withClaude)).sort()).toEqual(['CLAUDE.md', 'GLOSSARY.md'])
      await $('.setup-hint').$('button[aria-label="Hinweis für diesen Ordner ausblenden"]').click()
      await expect($('.setup-hint')).not.toBeExisting()
      // Gemerkt im Benutzerdatenordner, nicht im Ordner.
      const settings = join(await browser.electron.execute((electron) => electron.app.getPath('userData')), 'settings.json')
      await browser.waitUntil(async () => (JSON.parse(await readFile(settings, 'utf8').catch(() => '{}')).setupHintDismissed ?? [])
        .some((path) => path.endsWith('Westwind')), { timeoutMsg: 'Das Ausblenden steht nicht in settings.json' })

      // Ohne Hinweis über das Menü.
      await setupFromMenu('Westwind')
      await expect(planRow('CLAUDE.md')).toHaveText(expect.stringContaining('bekommt den Minimap-Abschnitt'))
      // Was bleibt, liegt eingeklappt unter der Liste.
      await expect(planRow('GLOSSARY.md')).not.toBeDisplayed()
      await showUnchanged()
      await expect(planRow('GLOSSARY.md')).toHaveText(expect.stringContaining('ist da, bleibt unverändert'))
      await expect(planRow('AGENTS.md')).not.toBeExisting()
      await withoutSession()
      await confirm()
      expect(await readFile(join(withClaude, 'CLAUDE.md'), 'utf8')).toMatch(/^# Regeln\n\n<!-- minimap:start -->\n[\s\S]*docs\/agents\/[\s\S]*<!-- minimap:end -->\n$/)
      expect(await readFile(join(withClaude, 'GLOSSARY.md'), 'utf8')).toBe('# Eigenes Glossar\n')
      await expect(access(join(withClaude, 'AGENTS.md'))).rejects.toThrow()
      const setup = JSON.parse(await readFile(join(withClaude, '.minimap', 'setup.json'), 'utf8'))
      expect(setup.agentFile).toBe('CLAUDE.md')
      expect(setup.files['CLAUDE.md'].mode).toBe('section')
      expect(setup.files['GLOSSARY.md'].mode).toBe('skipped')
      await setupDialog().$('button=Schließen').click()
    })

    it('nennt nach einem Fehler, was schon angelegt ist, und setzt beim nächsten Versuch fort', async () => {
      const broken = folder('Suedwind')
      await rm(broken, { recursive: true, force: true })
      await mkdir(broken, { recursive: true })
      // Eine Datei `docs` lässt `docs/agents/` nicht entstehen.
      await writeFile(join(broken, 'docs'), 'kein Ordner')
      await openOther(broken)
      await expect(setupDialog()).toBeDisplayed()
      await withoutSession()
      await browser.waitUntil(() => setupDialog().$('button[type="submit"]').isEnabled(), { timeoutMsg: '„Einrichten“ bleibt gesperrt' })
      await setupDialog().$('button[type="submit"]').click()
      const failure = setupDialog().$('.outcome.failed')
      await expect(failure).toHaveText(expect.stringContaining('Die Einrichtung ist bei docs/agents/issue-tracker.md gescheitert'))
      await expect(failure).toHaveText(expect.stringContaining('AGENTS.md'))
      await expect(failure).toHaveText(expect.stringContaining('Ein neuer Versuch setzt fort'))
      await expect(access(join(broken, '.minimap', 'setup.json'))).rejects.toThrow()
      await expect($('.setup-hint')).toBeDisplayed()
      // Was schon da ist, steht jetzt als angelegt in der Liste.
      await showUnchanged()
      await expect(planRow('AGENTS.md')).toHaveText(expect.stringContaining('schon angelegt'))
      const agents = await readFile(join(broken, 'AGENTS.md'), 'utf8')

      await rm(join(broken, 'docs'))
      await $('#setup-root').setValue('.scratch')
      await confirm()
      expect(await readFile(join(broken, 'AGENTS.md'), 'utf8')).toBe(agents)
      expect(JSON.parse(await readFile(join(broken, '.minimap', 'setup.json'), 'utf8')).files['AGENTS.md'].mode).toBe('file')
      await setupDialog().$('button=Schließen').click()
    })

    it('startet nach dem Einrichten die Einrichtungs-Session (app-rahmen/23)', async () => {
      const fresh = folder('Nordwind')
      await rm(fresh, { recursive: true, force: true })
      await mkdir(fresh, { recursive: true })
      await openOther(fresh)
      await expect(setupDialog()).toBeDisplayed()
      await expect(sessionToggle()).toBeSelected()
      await browser.waitUntil(() => setupDialog().$('button[type="submit"]').isEnabled(), { timeoutMsg: '„Einrichten“ bleibt gesperrt' })
      await setupDialog().$('button[type="submit"]').click()
      // Der Dialog schließt sich, und die Session startet mit der Vorlage „init-session“.
      await expect(setupDialog()).not.toBeExisting()
      await expect($('.start-terminal')).toBeDisplayed()
      await access(join(fresh, '.minimap', 'setup.json'))
      await browser.waitUntil(async () => (await browser.execute(() =>
        document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
      await browser.keys('j')
      await expect($('.terminal-frame .xterm-screen')).toBeDisplayed()
      // Die Session hängt am Ticket „Einrichtung prüfen“; die Spalte bleibt.
      const ticket = join(fresh, '.scratch', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md')
      await browser.waitUntil(async () => {
        const text = await readFile(ticket, 'utf8')
        return /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:')
      }, { timeoutMsg: 'Session fehlt am Ticket „Einrichtung prüfen“' })
      await expect($('.bar .ticket-link')).toHaveText(expect.stringContaining('#01'))
    })
  })

  describe('Ordner öffnen und wechseln', () => {
    const otherName = 'Suedlicht'
    const other = join(process.env.MINIMAP_E2E_ROOT, otherName)
    const missing = join(process.env.MINIMAP_E2E_ROOT, 'gibt-es-nicht')
    const cannotOpen = 'Dieser Ordner lässt sich nicht öffnen.'

    before(() => mkdir(other, { recursive: true }))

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
        // Als Hinweis auf der Startseite, nicht als Dialog des Systems (Feinschliff 16, U8).
        await expect($('.start .window-notice')).toHaveText(expect.stringContaining(cannotOpen))
        await message.update()
        expect(message.mock.calls).toEqual([])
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

    it('entfernt eine Umgebung aus der Liste der Startseite, nicht den Ordner', async () => {
      await withDialogs(async ({ choose }) => {
        await pick(choose, other)
        await openFolder().click()
        await switchToNewWindow([startWindow], environmentReady)
      })
      startWindow = await showStartPage()
      await expect($(`button*=${otherName}`)).toBeDisplayed()

      await $(`button[aria-label="${otherName} aus der Liste entfernen"]`).click()
      await expect($(`button*=${otherName}`)).not.toExist()
      await expect(projectCard()).toBeDisplayed()
      await access(other)
      // Ein Klick nimmt das Entfernen zurück (U19).
      await expect($('.undo')).toHaveText(expect.stringContaining(`${otherName} aus der Liste entfernt.`))
      await $('.undo').$('button=Rückgängig').click()
      await expect($(`button*=${otherName}`)).toBeDisplayed()
      await $(`button[aria-label="${otherName} aus der Liste entfernen"]`).click()
      await expect($(`button*=${otherName}`)).not.toExist()
    })

    it('zeigt einen gelöschten Ordner an seiner Karte, ohne System-Dialog', async () => {
      const goneName = 'Westlicht'
      const gone = join(process.env.MINIMAP_E2E_ROOT, goneName)
      await mkdir(gone, { recursive: true })
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, gone)
        await openFolder().click()
        await switchToNewWindow([startWindow], environmentReady)
        startWindow = await showStartPage()
        await rm(gone, { recursive: true })
        // Die Karte stammt von vorher. Der Klick merkt, dass der Ordner fehlt (U19).
        await $(`button*=${goneName}`).click()
        const card = $(`//div[contains(@class,"missing")][.//*[normalize-space(.)="${goneName}"]]`)
        await expect(card).toHaveText(expect.stringContaining('Ordner nicht gefunden'))
        await settle()
        await message.update()
        expect(message.mock.calls).toEqual([])
        await assetShot('ordner-fehlt')
        await card.$('button=Aus der Liste entfernen').click()
        await expect(card).not.toExist()
      })
    })

    it('sagt in einem leeren Ordner den nächsten Schritt, auch im Explorer', async () => {
      const emptyName = 'Leerlicht'
      const empty = join(process.env.MINIMAP_E2E_ROOT, emptyName)
      await mkdir(join(empty, 'leer'), { recursive: true })
      try {
        await withDialogs(async ({ choose }) => {
          await pick(choose, empty)
          await openFolder().click()
          await switchToNewWindow([startWindow], environmentReady)
        })
        // Ohne Sessions: kein Zähler, sondern was als Nächstes geht (L7, U4).
        await expect($('.empty-raster')).toHaveText(
          'Noch keine Session in diesem Ordner. Starte hier eine, oder schicke eine laufende mit /bg in den Hintergrund.')
        await expect($('[aria-label="Sessions je Status"]')).not.toExist()
        await explorerRow('leer').click()
        await expect($('.row.note').$('span=Ordner ist leer')).toBeDisplayed()
        await assetShot('ordner-leer')
        startWindow = await showStartPage()
        await $(`button[aria-label="${emptyName} aus der Liste entfernen"]`).click()
        await expect($(`button*=${emptyName}`)).not.toExist()
      } finally {
        await rm(empty, { recursive: true, force: true })
      }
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
        await expect($('.operation-stack .window-notice')).toHaveText(expect.stringContaining(cannotOpen))
        await message.update()
        expect(message.mock.calls).toEqual([])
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
        void window.minimap.environments.open(path)
        void window.minimap.environments.open(path)
      }, project)
      const first = await switchToProjectWindow()

      await withDialogs(async ({ choose }) => {
        // Die Auswahl bleibt kurz offen, wie beim echten Dialog.
        await choose.mockImplementation(async () => {
          await new Promise((done) => setTimeout(done, 500))
          return { canceled: true, filePaths: [] }
        })
        await browser.execute(() => {
          void window.minimap.environments.choose()
          void window.minimap.environments.choose()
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
