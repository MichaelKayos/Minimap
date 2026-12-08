import { access, appendFile, chmod, mkdir, readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { tryFileSymlink } from '../file-symlink.ts'
import { canvasPlan, lastReply, liveFilename, projectName, sessionTitles } from './fixtures.mjs'
import {
  Key, cdp, clickClosingWindow, closeCurrentWindow, containing, defaultTimeout, electronApp, exists, expect, expectOnlyWindows, find, findAll,
  fromCenter, holdKey, inPage, innerText, keys, main, mockMain, page, pause, pointer, releaseInput, releaseKey,
  screenshot, settleBlockedNavigation, switchTo, test, textOf, waitUntil, windows
} from './support/harness.mjs'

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
const projectCard = () => find(`button*=${projectName}`)
const explorerRow = (name) => find(`[role="treeitem"]*=${name}`)
const sessionHeading = (title) => find(`h2=${title}`)
const backToGrid = () => find('main button.back')
/** Lage und Größe von Kopfzeile und Terminal-Rahmen der Session im Vollbild. */
const rectsOfSession = () => inPage(() =>
  ['.fullscreen:not(.hidden) .bar', '.fullscreen:not(.hidden) .terminal-frame'].map((selector) => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
    return { selector, x, y, width, height }
  }))
const switchTrigger = () => find('.context-top .switch-trigger')
/** Der Live-Bereich des Fensters (T17). Versteckt, deshalb über textContent. */
const liveText = () => inPage(() => document.querySelector('#live-region')?.textContent ?? '')
const expectLive = (text) => waitUntil(async () => (await liveText()) === text,
  { timeoutMsg: `Live-Bereich sagt nicht „${text}“` })
/** Wie oft ein Text in allen Live-Bereichen der Seite steht. */
const timesAnnounced = (text) => inPage((wanted) =>
  [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live]')]
    .reduce((count, region) => count + ((region.textContent ?? '').split(wanted).length - 1), 0), text)
/** Ein Eintrag der Listen „Beendet“ und „Archiv“; sein Knopf trägt Name, Datum und letzte Nachricht. */
const listEntry = (title) => find(`//li[.//span[contains(@class, "name") and normalize-space(.)="${title}"]]`)
const switchPanel = () => find('.context-top .switch-panel')
const endedButton = () => find('button*=Beendet (')
const switchFolder = () => find('button=Ordner wechseln')
const openFolder = () => find('button*=Ordner öffnen')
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
  await main((electron) => {
    globalThis.minimapPopup ??= electron.Menu.prototype.popup
    electron.Menu.prototype.popup = function () { globalThis.minimapMenu = this }
    globalThis.minimapMenu = undefined
  })
  await row.click({ button: 'right' })
  await waitUntil(() => main(() => !!globalThis.minimapMenu))
  return main(() =>
    globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled]))
}
/** Wählt im zuletzt abgefangenen Menü einen Eintrag. */
const chooseInEntryMenu = (label) => main((_electron, wanted) =>
  globalThis.minimapMenu.items.find((item) => item.label === wanted).click(), label)
const restoreMenus = () => main((electron) => {
  if (globalThis.minimapPopup) electron.Menu.prototype.popup = globalThis.minimapPopup
})

/**
 * Markiert den Inhalt des ersten Elements zu `selector`, kopiert ihn über die
 * echte Zwischenablage und gibt den Text zurück. Die Zwischenablage ist danach
 * wieder wie vorher.
 */
async function copyContents(selector) {
  const before = await main((electron) => electron.clipboard.readText())
  try {
    await inPage((wanted) => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(wanted))
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.execCommand('copy')
      selection.removeAllRanges()
    }, selector)
    const text = await main((electron) => electron.clipboard.readText())
    return isWindows ? text.replaceAll('\r\n', '\n') : text
  } finally {
    await main((electron, text) => electron.clipboard.writeText(text), before)
  }
}

/**
 * Die offenen Fenster, aus dem Hauptprozess: Startseite „Minimap“, sonst der
 * Name der Umgebung, ohne „(2) “ davor und „ – Minimap“ dahinter.
 */
const windowTitles = () => main((electron) =>
  electron.BrowserWindow.getAllWindows().map((window) => window.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '')).sort()
)
/** Der ganze Titel des Fensters dieser Umgebung. */
const fullTitle = (name) => main((electron, wanted) =>
  electron.BrowserWindow.getAllWindows().map((window) => window.getTitle())
    .find((title) => title.replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === wanted), name)

async function expectWindows(...titles) {
  const expected = JSON.stringify(titles.sort())
  let seen
  await waitUntil(async () => {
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
  await main((electron, wanted) => {
    const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === wanted)
    const focus = window.focus.bind(window)
    globalThis.minimapFocusCalls = 0
    window.focus = () => {
      globalThis.minimapFocusCalls += 1
      focus()
    }
  }, title)
  return () => waitUntil(
    async () => (await main(() => globalThis.minimapFocusCalls)) > 0,
    { timeoutMsg: `Das Fenster „${title}“ wurde nicht nach vorn geholt.` }
  )
}

/** Wechselt in das Fenster, das nicht zu `known` gehört, und wartet auf `ready`. */
async function switchToNewWindow(known, ready) {
  const isNew = (candidate) => !candidate.isClosed() && !known.includes(candidate)
  // Ohne `await` dazwischen: Ein Fenster, das zwischen beiden Zeilen entstünde, meldet Playwright erst danach.
  const handle = windows().find(isNew) ?? await electronApp()
    .waitForEvent('window', { predicate: isNew, timeout: defaultTimeout })
    .catch(() => { throw new Error('Es wurde kein neues Fenster geöffnet.') })
  await switchTo(handle)
  await expect(find(ready)).toBeVisible()
  return handle
}

// Die Zähler fehlen ohne Sessions (Feinschliff 10). „Beendet (n)“ steht, sobald die Liste geladen ist.
const environmentReady = 'button*=Beendet ('

/** Datei → Startseite. Der Menüeintrag wirkt auch, wenn ein anderes Fenster vorn ist. */
async function showStartPage() {
  const known = windows()
  await main((electron) => {
    const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
    file.submenu.items.find((item) => item.label === 'Startseite').click()
  })
  return switchToNewWindow(known, 'h1=Startseite')
}

/** Führt `run` mit ersetzter Ordnerauswahl und ersetzten Meldungen aus. */
async function withDialogs(run) {
  const choose = await mockMain('dialog', 'showOpenDialog')
  const message = await mockMain('dialog', 'showMessageBox')
  try {
    await choose.resolveWith({ canceled: true, filePaths: [] })
    await message.resolveWith({ response: 0 })
    await run({ choose, message })
  } finally {
    await choose.restore()
    await message.restore()
  }
}

const pick = (choose, path) => choose.resolveWith({ canceled: false, filePaths: [path] })

async function waitForCalls(mock, count) {
  await waitUntil(async () => (await mock.calls()).length >= count,
    { timeoutMsg: `Erwartet waren ${count} Aufrufe.` })
}

const diagnosticsReady = (action) => main((electron, id) =>
  electron.Menu.getApplicationMenu().getMenuItemById(id).enabled, action)

async function recordDiagnostics() {
  const directory = await main((electron) => {
    electron.Menu.getApplicationMenu().getMenuItemById('diagnostics-start').click()
    return electron.app.getPath('userData')
  })
  await waitUntil(() => diagnosticsReady('diagnostics-stop'))
  return directory
}

async function saveDiagnostics(directory) {
  await main((electron) => electron.Menu.getApplicationMenu().getMenuItemById('diagnostics-stop').click())
  await waitUntil(() => diagnosticsReady('diagnostics-start'))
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
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  })
  // Im Bild ein neutraler Pfad statt des Testordners unter %TEMP% mit dem Namen des Nutzers (Nachlauf 02).
  const shownPath = await inPage(() => {
    const path = document.querySelector('.statusbar span')
    if (!path) return null
    const real = path.textContent
    path.textContent = navigator.userAgent.includes('Windows') ? 'C:\\Projekte\\Nordlicht' : '/Projekte/Nordlicht'
    return real
  })
  try {
    await inPage(async () => {
      await document.fonts.ready
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    })
    await screenshot(join(directory, `${name}.png`))
  } finally {
    await cdp('Emulation.clearDeviceMetricsOverride', {})
    if (shownPath !== null) {
      await inPage((real) => {
        const path = document.querySelector('.statusbar span')
        if (path) path.textContent = real
      }, shownPath)
    }
  }
}

// Der erste Fall des Laufs: Das Testprofil beginnt ohne `claude` (fixtures.mjs).
// Später ginge es nicht mehr, denn eine gelungene Prüfung gilt bis zum Ende der App.
test.describe('Erster Start ohne claude', () => {
  test('zeigt den Befehl zum Kopieren, nennt PowerShell unter Windows und prüft erneut', async () => {
    const flag = join(process.env.MINIMAP_E2E_ROOT, 'claude-fehlt')
    try {
      await expect(find('h1=Minimap kann noch nicht starten')).toBeVisible()
      // Unter Windows gehört der Befehl in PowerShell (U18).
      const shell = isWindows ? 'in PowerShell' : 'im Terminal'
      await expect(find('.hint')).toContainText(`Installieren mit diesem Befehl ${shell}:`, innerText)
      await expect(find('.hint')).toContainText(isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash', innerText)
      await expect(find('a=Hilfe zur Installation', find('.hint'))).toHaveAttribute('href', 'https://code.claude.com/docs/en/setup')
      await main((electron) => electron.clipboard.writeText(''))
      await find('button=Kopieren', find('.hint')).click()
      await expect(find('button=Kopiert', find('.hint'))).toBeVisible()
      await waitUntil(async () =>
        (await main((electron) => electron.clipboard.readText())) ===
          (isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'),
      { timeoutMsg: 'Der Befehl kam nicht in die Zwischenablage.' })
      await assetShot('claude-fehlt')
    } finally {
      await rm(flag, { force: true })
    }
    await find('button=Erneut prüfen').click()
    await expect(find('h1=Startseite')).toBeVisible()
  })
})

test.describe('Minimap mit dem Beispielprojekt Nordlicht', () => {
  let startWindow
  /**
   * Das Umgebungsfenster, das der Fall davor offen ließ. Der `afterEach` lädt es neu,
   * statt es zu schließen und eine neue Startseite zu öffnen: Ein neues Fenster
   * startet einen Renderer-Prozess und kostet 1,5 bis 2 s, das Neuladen etwa 0,1 s
   * (codebase-quality/57 und 59).
   */
  let keptWindow
  /** Die Liste der Sessions, wie die Vorlage sie anlegt. */
  let seededAgents

  test.beforeAll(async () => {
    seededAgents = await readFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), 'utf8')
    // Lief der Fall „Erster Start ohne claude“ nicht, etwa mit `--grep`, steht noch dessen Seite da.
    await rm(join(process.env.MINIMAP_E2E_ROOT, 'claude-fehlt'), { force: true })
    const retry = find('button=Erneut prüfen')
    if (await exists(retry)) await retry.click()
    await expect(find('h1=Startseite')).toBeVisible()
    startWindow = page()
  })

  async function findStartWindow() {
    for (const handle of windows()) {
      // Ein Fenster, dessen Oberfläche abstürzte, bleibt für Playwright abgestürzt, auch neu geladen (Feinschliff 19).
      if (!(await switchTo(handle).then(() => true, () => false))) continue
      if (await exists(find('h1=Startseite')).catch(() => false)) return handle
    }
    throw new Error('Das Fenster mit der Startseite fehlt.')
  }

  /**
   * Das Fenster der Umgebung, wenn es das einzige ist und sich weiterverwenden lässt:
   * nicht minimiert, nicht im Vollbild des Systems, Oberfläche nicht abgestürzt.
   */
  async function reusableProjectWindow() {
    const open = windows()
    if (open.length !== 1) return undefined
    const reusable = await main((electron, name) => {
      const all = electron.BrowserWindow.getAllWindows()
      if (all.length !== 1) return false
      const [window] = all
      const title = window.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '')
      return title === name && window.isVisible() && !window.isMinimized() && !window.isFullScreen() &&
        !window.webContents.isCrashed()
    }, projectName).catch(() => false)
    return reusable ? open[0] : undefined
  }

  // Jeder Fall beginnt mit genau einem Fenster und den Sessions der Vorlage: mit dem eben neu
  // geladenen Fenster der Umgebung, wenn der Fall davor nur dieses offen ließ, sonst mit der
  // Startseite. `openProject()` nimmt das eine wie das andere; Fälle, die auf der Startseite
  // beginnen, holen sie mit `startPage()`.
  test.afterEach(async () => {
    // Bricht Playwright einen Fall wegen der Zeit ab, läuft dessen `finally` nicht mehr rechtzeitig:
    // Seine Sessions blieben sonst in der Liste, und die Fälle danach griffen deren Kacheln.
    await writeFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), seededAgents)
    keptWindow = await reusableProjectWindow()
    if (keptWindow) {
      try {
        await switchTo(keptWindow)
        // Was der Fall im Fenster eingestellt hat und ein Neuladen überlebt.
        await cdp('Emulation.clearDeviceMetricsOverride', {})
        await cdp('Emulation.setEmulatedMedia', { media: '', features: [] })
        // Neu laden beendet, was die Seite im Hauptprozess hielt (`ipc/window-scope.ts`), und
        // Canvas schreibt Offenes weg, wie beim Schließen. Vor dem nächsten Fall, nicht in ihm.
        await keptWindow.reload()
        // Auch wenn `agents.json` jetzt wie vorher ist: Ein Fall kann sie geändert und im
        // `finally` selbst zurückgeschrieben haben. Ohne Änderung ist das eine Abfrage.
        await waitForSeededActivity()
        return
      } catch (error) {
        // Der Weg von vorher über die Startseite. Er kostet mehr, geht aber immer.
        console.warn(`Umgebungsfenster nicht weiterverwendet: ${error.message}`)
        keptWindow = undefined
      }
    }
    await showOnlyStartPage()
  })

  /**
   * Wartet, bis der Hauptprozess die Sessions der Vorlage wieder als einzige laufende kennt.
   * Er fragt `claude agents` nur alle 2 s ab. Legt der nächste Fall eine Session mit derselben
   * ID gleich wieder an, sähe er sie sonst nie verschwinden und hielte sie für die von eben,
   * samt beendetem Terminal. Mit einem neuen Fenster lag immer eine Abfrage dazwischen.
   */
  async function waitForSeededActivity() {
    const seeded = JSON.stringify(JSON.parse(seededAgents).map(({ sessionId }) => sessionId).sort())
    let seen
    await waitUntil(async () => {
      seen = JSON.stringify(await inPage(async () => (await window.minimap.sessions.list())
        // Eine Session, die nicht (mehr) läuft, steht als `nowhere` darin.
        .filter(({ location }) => location !== undefined && location !== 'nowhere').map(({ id }) => id).sort()))
      return seen === seeded
    }, { timeout: 8_000 }).catch(() => {
      throw new Error(`Der Hauptprozess kennt nach dem Fall nicht wieder nur die Sessions der Vorlage: ${seen}, erwartet ${seeded}`)
    })
  }

  /** Die Startseite als einziges Fenster. */
  async function showOnlyStartPage() {
    if (!(await windowTitles()).includes(startTitle)) await showStartPage()
    // Nach einem Abbruch mitten im Fall kann `startWindow` veraltet sein.
    startWindow = await findStartWindow()
    let stuck = false
    for (const handle of windows()) {
      if (handle === startWindow) continue
      try {
        await switchTo(handle)
        await closeCurrentWindow()
      } catch {
        // Ein Fenster, dessen Oberfläche abstürzte, lässt sich so nicht mehr schließen (Feinschliff 19).
        stuck = true
      }
    }
    if (stuck) {
      await main((electron, start) => electron.BrowserWindow.getAllWindows()
        .filter((window) => window.getTitle() !== start).forEach((window) => window.close()), startTitle)
      await expectWindows(startTitle)
    }
    await switchTo(startWindow)
  }

  /**
   * Für Fälle, die auf der Startseite beginnen. Ließ der Fall davor die Umgebung offen,
   * öffnet es die Startseite wieder und schließt die Umgebung.
   */
  async function startPage() {
    if (keptWindow) {
      keptWindow = undefined
      await showOnlyStartPage()
    }
    return startWindow
  }

  /** Die Umgebung ist offen, und die Startseite hat sich geschlossen. */
  async function switchToProjectWindow() {
    const projectWindow = await switchToNewWindow([startWindow], environmentReady)
    await expectWindows(projectName)
    return projectWindow
  }

  async function openProject() {
    const kept = keptWindow
    keptWindow = undefined
    if (kept && !kept.isClosed()) {
      await switchTo(kept)
      // Noch einmal neu laden: Die Seite liest dann Sessions und Dateien wie ein neues Fenster,
      // auch was der Fall oder sein `beforeEach` eben erst angelegt hat.
      await kept.reload()
      await expect(find(environmentReady)).toBeVisible()
      await expectWindows(projectName)
      return kept
    }
    await projectCard().click()
    return switchToProjectWindow()
  }

  test('öffnet die Umgebung einmal und zeigt Sessions nach Status', async () => {
    await startPage()
    await expect(projectCard()).toContainText('3 Sessions', innerText)
    // Erster Start: Logo und zwei Sätze, was Minimap tut und was als Nächstes (L8, U4).
    await expect(find('.start .logo')).toBeVisible()
    await expect(find('.start .intro')).toHaveText(
      'Minimap zeigt alle Sessions von Claude Code in einem Ordner. Öffne einen Ordner, um zu beginnen.', innerText)
    await assetShot('startseite')
    if (process.env.MINIMAP_E2E_SCREENSHOTS) {
      // Der temporäre Pfad kann den lokalen Benutzernamen enthalten.
      await inPage((name) => {
        const paths = Array.from(document.querySelectorAll('.card .path'))
        const path = paths.find((el) => el.textContent.endsWith(name))
        if (!path) throw new Error('Pfad der Beispielumgebung fehlt.')
        path.textContent = `/Projekte/${name}`
      }, projectName)
      await capture('startseite')
    }

    const projectWindow = await openProject()
    const counts = find('[aria-label="Sessions je Status"]')
    await expect(counts).toContainText('1 braucht dich', innerText)
    await expect(counts).toContainText('1 läuft', innerText)
    await expect(counts).not.toContainText('beendet', innerText)
    await expect(sessionHeading(sessionTitles.active)).toBeVisible()
    await expect(sessionHeading(sessionTitles.finished)).not.toBeAttached()
    await expect(endedButton()).toHaveText('Beendet (1)', innerText)
    const titles = (await findAll('main h2').allInnerTexts()).map((title) => title.trim())
    expect(titles).toEqual([sessionTitles.review, sessionTitles.active])
    await expect(explorerRow('README.md')).toBeVisible()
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
    expectOnlyWindows(projectWindow)
  })

  test('hält den Tastaturfokus im schmalen Explorer und führt ihn beim Zurückgehen ins Raster', async () => {
    await openProject()
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 650,
      height: 760,
      deviceScaleFactor: 1,
      mobile: false
    })
    const toggle = () => find('.sidebar-toggle')
    const tree = () => find('#environment-explorer [role="tree"]')
    const preview = () => find('.file-preview [aria-label="Inhalt der Datei"]')
    try {
      await toggle().click()
      // Der Fokus steht gleich im Baum: Pfeiltasten und Tippen wirken sofort (dateien/23).
      await expect(tree()).toBeFocused()
      await inPage(() => document.querySelector('.new-session').focus())
      // Der Rest des Fensters ist `inert`: Der Fokus bleibt im Baum.
      await expect(tree()).toBeFocused()

      await find('button[aria-label="Datei suchen"]').click()
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys(Key.Escape)
      await expect(toggle()).toHaveAttribute('aria-expanded', 'true')

      await explorerRow('README.md').click()
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()
      await toggle().click()
      await explorerRow('README.md').click()
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()

      await backToGrid().click()
      const archive = () => find('button*=Archiv (')
      await archive().click()
      await expect(find('.archive h1')).toBeFocused()
      await backToGrid().click()
      await expect(archive()).toBeFocused()
    } finally {
      await cdp('Emulation.clearDeviceMetricsOverride', {})
    }
  })

  test('zeigt das Transkript und führt archivierte Sessions im Archiv', async () => {
    await openProject()
    await endedButton().click()
    // Je Eintrag Datum und eine Zeile der letzten Nachricht (Feinschliff 16, U13).
    const entry = listEntry(sessionTitles.finished)
    await expect(find('time', entry)).toHaveText(/\d/, innerText)
    await expect(find('.last-message', entry)).toHaveText(lastReply, innerText)
    await find('button.title', entry).click()
    const history = find('[aria-label="Verlauf"]')
    await expect(history).toContainText(lastReply, innerText)
    await expect(find(`h1=${sessionTitles.finished}`)).toBeVisible()
    // Nachrichten beider Seiten erscheinen als Markdown.
    await expect(find('.message.user strong', history)).toHaveText('zuletzt geöffneten', innerText)
    await expect(find('.message.assistant h2', history)).toHaveText('Plan für die Startseite', innerText)
    await expect(findAll('.message.assistant li', history)).toHaveCount(2)
    await expect(find('.message.assistant pre span[style*="color"]', history)).toBeVisible()
    // Code-Blöcke haben Zeilennummern, je Block ab 1; der Text daneben nicht.
    expect(await inPage(() =>
      [...document.querySelectorAll('[aria-label="Verlauf"] .message.assistant pre')].map((pre) => ({
        reset: getComputedStyle(pre.querySelector('code')).counterReset,
        numbers: [...pre.querySelectorAll('.line')]
          .map((line) => getComputedStyle(line, '::before').content)
      }))
    )).toEqual([
      { reset: 'line 0', numbers: ['counter(line)', 'counter(line)'] },
      { reset: 'line 0', numbers: ['counter(line)'] }
    ])
    expect(await inPage(() => getComputedStyle(
      document.querySelector('[aria-label="Verlauf"] .message.assistant li'), '::before').content
    )).toBe('none')
    const copied = await copyContents('[aria-label="Verlauf"] .message.assistant pre')
    expect(copied.trimEnd()).toBe('export const recent = []\nexport const pinned = []')
    const external = await mockMain('shell', 'openExternal')
    try {
      await external.resolveWith(undefined)
      const address = page().url()
      await find('a=Doku', history).click()
      await waitUntil(async () => (await external.calls()).length > 0,
        { timeoutMsg: 'Der Link ging nicht an den Browser.' })
      expect(await external.calls()).toEqual([['https://example.invalid/startseite']])
      expect(page().url()).toBe(address)
    } finally {
      await external.restore()
    }
    await capture('leseansicht')

    await backToGrid().click()
    // Mit Zahl; ein Eintrag öffnet die Leseansicht (U13).
    await find('button=Archiv (1)').click()
    await expect(find('h1=Archiv')).toBeVisible()
    await find('button.title', listEntry(sessionTitles.archived)).click()
    await expect(find(`h1=${sessionTitles.archived}`)).toBeVisible()
    await expect(find('[aria-label="Verlauf"]')).toContainText('Die Skizze hält die Ansichten', innerText)
    await backToGrid().click()
    await expect(sessionHeading(sessionTitles.active)).toBeVisible()
  })

  test('lässt die Stelle stehen, wenn darüber Nachrichten als Markdown erscheinen', async () => {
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
    const plain = () => inPage(() => document.querySelectorAll('.message.plain').length)
    const held = () => inPage(() => window.heldRendering.length)
    try {
      await writeFile(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
      await openProject()
      // Die Antworten des Arbeits-Threads warten, bis der Test sie freigibt.
      await inPage(() => {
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
      await find('button.title', listEntry(sessionTitles.finished)).click()
      await waitUntil(async () => (await plain()) === count && (await held()) === 1)

      // Die neuesten fünf sind dargestellt, die älteren noch Klartext.
      await inPage(() => { window.heldRendering.shift()() })
      await waitUntil(async () => (await plain()) === count - 5 && (await held()) === 1)
      // Gelesen wird die älteste dargestellte, mit Klartext darüber.
      const before = await inPage(() => {
        const chat = document.querySelector('[aria-label="Verlauf"]')
        const anchor = document.querySelectorAll('.message')[15]
        chat.scrollTop += anchor.getBoundingClientRect().top - chat.getBoundingClientRect().top - 10
        return { top: anchor.getBoundingClientRect().top,
          fromEnd: chat.scrollHeight - chat.scrollTop - chat.clientHeight }
      })
      // Sonst folgte die Ansicht dem Ende.
      expect(before.fromEnd).toBeGreaterThan(40)

      await waitUntil(async () => {
        await inPage(() => window.heldRendering.splice(0).forEach((deliver) => deliver()))
        return (await plain()) === 0
      })
      const after = await inPage(() =>
        document.querySelectorAll('.message')[15].getBoundingClientRect().top)
      expect(Math.abs(after - before.top)).toBeLessThan(2)
    } finally {
      await inPage(() => {
        window.heldRendering?.splice(0).forEach((deliver) => deliver())
        if (window.originalWorker) window.Worker = window.originalWorker
      })
      await writeFile(transcript, original)
    }
  })

  test('führt beendete Sessions hinter „Beendet“ und bringt eine fortgesetzte ins Raster', async () => {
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
      await expect(sessionHeading(sessionTitles.finished)).not.toBeAttached()
      await expect(endedButton()).toHaveText('Beendet (1)', innerText)
      await sessionHeading(sessionTitles.active).click()
      await expect(find('header.bar')).toBeVisible()
      const switches = findAll('nav.switches .switch-shortcut')
      await expect(switches).toHaveCount(1)
      await expect(switches.nth(0)).toHaveAttribute('title', containing(sessionTitles.review))
      // Die wartende Session steht schon als Chip daneben: Die Zahl am Knopf wiederholt sie nicht (app-rahmen/21, F24).
      await expect(switchTrigger()).not.toContainText('braucht dich', innerText)
      await expect(switchTrigger()).toHaveAttribute('aria-label', containing('1 braucht dich'))
      await switchTrigger().click()
      const waiting = find('.switch-group.status-needs-you .switch-row', switchPanel())
      await expect(waiting).toContainText('Sollen angeheftete Projekte zuerst erscheinen?', innerText)
      await expect(waiting).toBeFocused()
      await keys(Key.Enter)
      await expect(find(`h1=${sessionTitles.review}`)).toBeVisible()
      await expect(switchPanel()).not.toBeVisible()
      await backToGrid().click()

      // Die Liste: nur beendete, nicht archivierte.
      await endedButton().click()
      await expect(find('h1=Beendet')).toBeVisible()
      await expect(listEntry(sessionTitles.finished)).toBeVisible()
      await expect(find(`*=${sessionTitles.archived}`)).not.toBeAttached()

      // Scheitert das Fortsetzen, bleibt der Eintrag samt Meldung.
      await find('button=Fortsetzen').click()
      await expect(find('[role="alert"]')).toContainText('Fortsetzen nicht möglich', innerText)
      await expect(listEntry(sessionTitles.finished)).toBeVisible()

      // Läuft sie danach, verschwindet sie aus der Liste und steht im Raster.
      const agent = { sessionId: finishedId, id: 'fortgesetzt', kind: 'background', status: 'idle',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), background, agent]))
      await expect(find('p=Keine beendeten Sessions.')).toBeVisible()
      await backToGrid().click()
      await expect(sessionHeading(sessionTitles.finished)).toBeVisible()
      await expect(endedButton()).toHaveText('Beendet (0)', innerText)
      await expect(endedButton()).toBeDisabled()
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('aktualisiert den Explorer und öffnet den Dialog für eine neue Session', async () => {
    await openProject()
    await explorerRow('docs').click()
    await expect(explorerRow('Konzept.md')).toBeVisible()

    const file = join(project, 'docs', liveFilename)
    try {
      await writeFile(file, '# Eine neue Datei im Beispielprojekt\n')
      await expect(explorerRow(liveFilename)).toBeVisible()
    } finally {
      await rm(file, { force: true })
    }
    await expect(explorerRow(liveFilename)).not.toBeVisible()
    await find('button[aria-label="Alle zuklappen"]').click()
    await expect(explorerRow('Konzept.md')).not.toBeVisible()

    await holdKey(Key.Alt)
    try {
      await find('button*=Neue Session').click()
    } finally {
      await releaseKey(Key.Alt)
    }
    const form = find('dialog[open]')
    await expect(find('h1', form)).toHaveText('Neue Session', innerText)
    await expect(find('button*=Starten', form)).toBeEnabled()
    await capture('neue-session')
    await keys(Key.Escape)
    await expect(form).not.toBeVisible()
  })

  test('springt im Baum per Tippen, hat „Ordner wechseln“ unten und den Hinweis aufs Ziehen bis zum ersten Ziehen (dateien/23)', async () => {
    // Der Hinweis gilt, bis zum ersten Mal etwas aus dem Baum gezogen wurde: für den Fall frisch.
    await inPage(() => localStorage.removeItem('minimap.explorer.drag-hint-seen'))
    await openProject()
    const footer = () => find('#environment-explorer .explorer-footer')
    const hint = () => find('.drag-hint', footer())
    await expect(find('button.switch-folder', footer())).toHaveText('Ordner wechseln', innerText)
    await expect(hint()).toHaveText('Dateien in eine offene Session oder ein Ticket ziehen.', innerText)
    // Von oben nach unten: Suche, Wurzel, Baum, dann die Fußleiste mit „Ordner wechseln“.
    const order = await inPage(() => {
      const top = (selector) => document.querySelector(selector).getBoundingClientRect().top
      return [top('#environment-explorer .search-trigger'), top('#environment-explorer .environment-name'),
        top('#environment-explorer [role="tree"]'), top('#environment-explorer .explorer-footer')]
    })
    expect([...order].sort((a, b) => a - b)).toEqual(order)

    // Tippen springt zum ersten Eintrag mit diesem Anfang; nach einer Pause beginnt ein neues Wort.
    const cursor = () => inPage(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const expectCursor = (path) => waitUntil(async () => (await cursor()) === path,
      { timeoutMsg: `Der Cursor steht nicht auf ${path}.` })
    await inPage(() => document.querySelector('#environment-explorer [role="tree"]').focus())
    await keys('p')
    await expectCursor('plan.canvas')
    await pause(800)
    await keys('r', 'e')
    await expectCursor('README.md')
    await pause(800)
    await keys('s')
    await expectCursor('src')
    // Bild auf und ab: eine Seite weiter, hier bis an den Rand des kurzen Baums.
    const [firstRow, lastRow] = await inPage(() => {
      const rows = [...document.querySelectorAll('#environment-explorer [role="treeitem"]')].map((row) => row.title.split('\n')[0])
      return [rows[0], rows.at(-1)]
    })
    await keys(Key.PageUp)
    await expectCursor(firstRow)
    await keys(Key.PageDown)
    await expectCursor(lastRow)

    // Das erste Ziehen aus dem Baum: Der Hinweis geht und bleibt weg.
    await explorerRow('README.md').dragTo(find('.new-session'))
    await expect(hint()).not.toBeAttached()
    expect(await inPage(() => localStorage.getItem('minimap.explorer.drag-hint-seen'))).not.toBeNull()
    await expect(find('button.switch-folder', footer())).toBeVisible()
  })

  test('löscht über „Löschen …“ im Menü und eine Mehrfachauswahl mit Entf in den Papierkorb (dateien/24)', async () => {
    const names = ['loeschen-1.md', 'loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md', 'loeschen-5.txt']
    for (const name of names) await writeFile(join(project, name), `# ${name}\n`)
    const row = (name) => find(`#environment-explorer [role="treeitem"][title="${name}"]`)
    const dialog = () => find('dialog.ask-dialog')
    // (`onDisk` statt `exists`: so heißt eine Funktion des Gerüsts.)
    const onDisk = (name) => access(join(project, name)).then(() => true, () => false)
    const cursor = () => inPage(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const selectedRows = () => inPage(() =>
      [...document.querySelectorAll('#environment-explorer [role="treeitem"][aria-selected="true"]')].map((item) => item.title.split('\n')[0]))
    const deleteKeys = isMac ? [Key.Meta, Key.Backspace] : [Key.Delete]
    try {
      await openProject()
      await expect(row('loeschen-4.md')).toBeVisible()

      // Ein Eintrag über das Menü: Rückfrage nennt ihn und den Papierkorb.
      const items = await menuOf(row('loeschen-1.md'))
      expect(items).toContainEqual(['Löschen …', true])
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeVisible()
      await expect(find('h1', dialog())).toHaveText('„loeschen-1.md“ in den Papierkorb verschieben?', innerText)
      await expect(find('#ask-detail', dialog())).toContainText('Papierkorb', innerText)
      // Esc löscht nichts.
      await keys(Key.Escape)
      await expect(dialog()).not.toBeAttached()
      expect(await onDisk('loeschen-1.md')).toBe(true)

      await menuOf(row('loeschen-1.md'))
      await chooseInEntryMenu('Löschen …')
      await find('button=Löschen', dialog()).click()
      await expect(row('loeschen-1.md')).not.toBeAttached()
      expect(await onDisk('loeschen-1.md')).toBe(false)
      await waitUntil(async () => (await cursor()) === 'loeschen-2.md',
        { timeoutMsg: 'Der Fokus ging nicht auf den nächsten Eintrag.' })

      // Zwei per Mehrfachauswahl: Die erste ist offen, die Rückfrage nennt sie, ihre Vorschau schließt.
      await row('loeschen-2.md').click()
      await expect(find('.file-preview')).toBeVisible()
      // Umschalt-Klick wählt einen Bereich, Esc hebt die Auswahl auf.
      await row('loeschen-4.md').click({ modifiers: [Key.Shift] })
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md'])
      await keys(Key.Escape)
      await waitUntil(async () => (await selectedRows()).join() === 'loeschen-2.md')
      await row('loeschen-2.md').click()
      // Umschalt+Pfeil erweitert per Tastatur, Strg/Cmd-Klick schaltet einzelne um.
      await keys(Key.Shift, Key.ArrowDown)
      await waitUntil(async () =>
        (await selectedRows()).join() === 'loeschen-2.md,loeschen-3.md', { timeoutMsg: 'Umschalt+Pfeil wählte nicht.' })
      const toggleKey = isMac ? Key.Meta : Key.Ctrl
      await row('loeschen-4.md').click({ modifiers: [toggleKey] })
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md', 'loeschen-4.md'])
      await row('loeschen-4.md').click({ modifiers: [toggleKey] })
      expect(await selectedRows()).toEqual(['loeschen-2.md', 'loeschen-3.md'])
      await keys(...deleteKeys)
      await expect(dialog()).toBeVisible()
      await expect(find('h1', dialog())).toHaveText('2 Einträge in den Papierkorb verschieben?', innerText)
      await expect(find('#ask-detail', dialog())).toContainText('Offen in Minimap', innerText)
      await find('button=Löschen', dialog()).click()
      await expect(row('loeschen-2.md')).not.toBeAttached()
      await expect(row('loeschen-3.md')).not.toBeAttached()
      expect(await onDisk('loeschen-2.md')).toBe(false)
      expect(await onDisk('loeschen-3.md')).toBe(false)
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await onDisk('loeschen-4.md')).toBe(true)
      expect(await selectedRows()).not.toContain('loeschen-4.md')
      await waitUntil(async () => (await cursor()) === 'loeschen-4.md')

      // Ungespeicherte Änderungen: eigener Knopf, und die Rückfrage sagt, dass sie verloren gehen.
      await row('loeschen-5.txt').click()
      await expect(find('.file-preview [aria-label="Text der Datei"]')).toBeVisible()
      await inPage(() => {
        const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      })
      await keys('ungespeichert')
      await expect(find('.file-preview .dirty')).toBeVisible()
      await menuOf(row('loeschen-5.txt'))
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeVisible()
      await expect(find('#ask-detail', dialog())).toContainText('Ungespeicherte Änderungen gehen verloren: loeschen-5.txt', innerText)
      // Vorgewählt ist hier „Abbrechen“: Enter löscht nicht gleich.
      await expect(find('button=Abbrechen', dialog())).toBeFocused()
      await find('button=Trotzdem löschen', dialog()).click()
      await expect(dialog()).not.toBeAttached()
      await expect(row('loeschen-5.txt')).not.toBeAttached()
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await onDisk('loeschen-5.txt')).toBe(false)
    } finally {
      for (const name of names) await rm(join(project, name), { force: true })
      await restoreMenus()
    }
  })

  test('löscht einen aufgeklappten Ordner mit offener Datei, fragt ohne Papierkorb eigens und warnt vor .minimap (dateien/24)', async () => {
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
    const row = (path) => find(`#environment-explorer [role="treeitem"][title^="${path}"]`)
    const dialog = () => find('dialog.ask-dialog')
    const onDisk = (path) => access(path).then(() => true, () => false)
    const deleteVia = async (path) => {
      await menuOf(row(path))
      await chooseInEntryMenu('Löschen …')
      await expect(dialog()).toBeVisible()
    }
    let trash
    try {
      await openProject()
      // Ein aufgeklappter Ordner, eine Datei darin offen: eine Rückfrage, die sie nennt, keine zweite.
      await row('loesch-ordner').click()
      await row('loesch-ordner/datei.txt').click()
      await expect(find('.file-preview')).toBeVisible()
      await deleteVia('loesch-ordner')
      await expect(find('h1', dialog())).toHaveText('„loesch-ordner“ in den Papierkorb verschieben?', innerText)
      await expect(find('#ask-detail', dialog())).toContainText('loesch-ordner/datei.txt', innerText)
      await find('button=Löschen', dialog()).click()
      await expect(row('loesch-ordner')).not.toBeAttached()
      await expect(dialog()).not.toBeAttached()
      await expect(find('.file-preview')).not.toBeAttached()
      expect(await onDisk(folder)).toBe(false)

      // Eine Canvas mit offenem Textfeld hat Ungeschriebenes: „Trotzdem löschen“, und sie schreibt sich nicht neu.
      await row('loesch.canvas').click()
      await expect(find('.canvas-view .vue-flow__pane')).toBeVisible()
      const free = await inPage(() => {
        const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
        const cx = pane.x + pane.width / 2
        const cy = pane.y + pane.height / 2
        for (const [dx, dy] of [[0, 150], [0, -150], [250, 100], [-250, 100], [250, -100], [-250, -100]]) {
          if (document.elementFromPoint(cx + dx, cy + dy)?.classList.contains('vue-flow__pane')) return { x: dx, y: dy }
        }
        return null
      })
      expect(free).not.toBeNull()
      await find('.vue-flow__pane').dblclick({ position: await fromCenter(find('.vue-flow__pane'), free) })
      await expect(find('.canvas-view textarea')).toBeFocused()
      await keys('Noch nicht geschrieben')
      await deleteVia('loesch.canvas')
      await expect(find('#ask-detail', dialog())).toContainText('Ungespeicherte Änderungen gehen verloren: loesch.canvas', innerText)
      await find('button=Trotzdem löschen', dialog()).click()
      await expect(row('loesch.canvas')).not.toBeAttached()
      await expect(find('.canvas-view')).not.toBeAttached()
      await pause(1000)
      expect(await onDisk(board)).toBe(false)

      // Ohne Papierkorb: zweite Rückfrage, „Abbrechen“ vorgewählt; ohne Ja bleibt die Datei.
      trash = await mockMain('shell', 'trashItem')
      await trash.rejectWith('Operation was aborted')
      await deleteVia('ohne-papierkorb.txt')
      await find('button=Löschen', dialog()).click()
      await expect(find('h1', dialog())).toHaveText('Kein Papierkorb verfügbar. Endgültig löschen?', innerText)
      await expect(find('button=Abbrechen', dialog())).toBeFocused()
      await find('button=Abbrechen', dialog()).click()
      await expect(dialog()).not.toBeAttached()
      expect(await onDisk(single)).toBe(true)
      await deleteVia('ohne-papierkorb.txt')
      await find('button=Löschen', dialog()).click()
      await find('button=Endgültig löschen', dialog()).click()
      await expect(row('ohne-papierkorb.txt')).not.toBeAttached()
      expect(await onDisk(single)).toBe(false)

      // Andere Fehler: ein Hinweis, der den Eintrag und den Grund nennt; nichts wird endgültig gelöscht.
      await trash.rejectWith('EACCES: permission denied')
      await deleteVia('.minimap')
      // Heikle Ordner an der Wurzel: eigene Warnung, „Abbrechen“ vorgewählt.
      await expect(find('#ask-warning', dialog())).toContainText('„.minimap“', innerText)
      await expect(find('button=Abbrechen', dialog())).toBeFocused()
      await find('button=Löschen', dialog()).click()
      const notice = find('.window-notice')
      await expect(notice).toContainText('Ein Eintrag ließ sich nicht löschen.', innerText)
      await expect(find('.notice-detail', notice)).toHaveText('.minimap: EACCES: permission denied', innerText)
      await expect(dialog()).not.toBeAttached()
      expect(await onDisk(join(settings, 'test.json'))).toBe(true)
    } finally {
      await trash?.restore()
      await restoreMenus()
      await rm(folder, { recursive: true, force: true })
      await rm(single, { force: true })
      await rm(board, { force: true })
      await rm(settings, { recursive: true, force: true })
    }
  })

  test('führt mit Pfeiltasten von Kachel zu Kachel und zeigt das Model kurz (sessions/40)', async () => {
    await openProject()
    const targets = () => inPage(() =>
      [...document.querySelectorAll('.new-session, .raster > article:not(.filtered-out) .open-session')].length)
    const focusedIndex = () => inPage(() =>
      [...document.querySelectorAll('.new-session, .raster > article:not(.filtered-out) .open-session')].indexOf(document.activeElement))
    const expectFocus = (index) => waitUntil(async () => (await focusedIndex()) === index,
      { timeoutMsg: `Der Fokus steht nicht auf Ziel ${index}.` })
    const count = await targets()
    expect(count).toBeGreaterThanOrEqual(3)
    await inPage(() => document.querySelector('.new-session').focus())
    await keys(Key.ArrowRight)
    await expectFocus(1)
    await keys(Key.ArrowRight)
    await expectFocus(2)
    await keys(Key.ArrowLeft)
    await expectFocus(1)
    await keys(Key.End)
    await expectFocus(count - 1)
    await keys(Key.Home)
    await expectFocus(0)
    // Mit Umschalt geschieht nichts.
    await page().keyboard.press('Shift+ArrowRight')
    await pause(200)
    await expectFocus(0)

    // Model ohne „claude-“, ganz im Tooltip; der Zähler „braucht dich“ nennt das Kürzel zur nächsten wartenden Session.
    const model = find('.model', find(`//article[.//h2[normalize-space(.)="${sessionTitles.review}"]]`))
    await expect(model).toHaveText('sonnet-5-5', innerText)
    await expect(model).toHaveAttribute('title', 'claude-sonnet-5-5')
    await expect(find('button.count-filter*=braucht dich')).toHaveAttribute('title', /(Cmd|Ctrl)\+Shift\+A/)
  })

  test.describe('Workflow-Board (workflow-board/09)', () => {
    const scratch = join(project, '.scratch')
    // Die geteilte Workflow-Konfiguration liegt in `.minimap/`, unabhängig vom Basisordner.
    const minimapDir = join(project, '.minimap')
    const ticket = (name) => join(scratch, 'alpha', 'issues', name)
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const card = (number) => find(`//article[contains(@class, "card")][.//span[@class="ticket-id" and normalize-space(.)="#${number}"]]`)
    const details = () => find('aside.ticket-details')
    /**
     * Wechselt per Tastatur zu einem Ticket. Ein Klick träfe bei schmalem Fenster
     * (CI) die offenen Details, die über dem Board liegen.
     */
    const openCard = async (number) => {
      const title = find('.card-title', card(number))
      await title.evaluate((element) => element.focus())
      await keys(Key.Enter)
    }
    /**
     * In einem schmalen Fenster (Windows in CI) liegen offene Ticket-Details
     * über dem Board: vor Klicks ins Board erst schließen.
     */
    const closeDetails = async () => {
      const close = find('aside.ticket-details button[aria-label="Details ausblenden (Esc)"]')
      if (await exists(close)) {
        await close.click()
        await expect(find('aside.ticket-details')).not.toBeAttached()
      }
    }
    /** Zurück zur Feature-Übersicht. */
    const backToFeatures = async () => {
      await closeDetails()
      await find('.board-page button.back').click()
    }
    const waitForFile = (path, check, timeoutMsg) =>
      waitUntil(async () => check(await readFile(path, 'utf8').catch(() => '')), { timeoutMsg })
    /** Esc; mit Eingaben fragt der Dialog erst nach. */
    const dismiss = async () => {
      await keys(Key.Escape)
      await pause(200)
      const discard = find('//dialog[@open]//button[normalize-space(.)="Verwerfen"]')
      if (await exists(discard)) await discard.click()
      await expect(find('dialog[open]')).not.toBeAttached()
    }

    test.beforeEach(async () => {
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

    test.afterAll(async () => {
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      await rm(join(project, 'docs', 'features'), { recursive: true, force: true })
    })

    test('liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen', async () => {
      await openProject()
      await find('button*=Features').click()
      const row = find('button.feature-row*=Alpha')
      await expect(row).toContainText('.scratch/alpha/', innerText)
      await expect(row).toContainText('Erstes Feature.', innerText)
      await expect(row).toContainText('2 offen', innerText)
      await expect(row).toContainText('1 blockiert', innerText)
      await expect(row).toContainText('1 geschlossen', innerText)
      await capture('workflow-features')
      await row.click()

      await expect(find('h1=Alpha')).toBeVisible()
      await expect(find('.ticket-id=#02', find('section.column*=Bereit'))).toBeVisible()
      // Die Nummer des Blockers ist ein eigenes Element (ein Knopf, wenn es das Ticket gibt).
      await expect(find('.state.blocked', card('03'))).toHaveText(/^Blockiert ·\s+#09$/, innerText)
      await find('input[type="search"]').fill('zwei')
      await expect(find('.result-count')).toHaveText('1 von 3 Tickets', innerText)
      // Leeren per Tastatur: `clearValue` löst kein `input` aus.
      await find('input[type="search"]').click()
      await keys(Key.End, Key.Backspace, Key.Backspace, Key.Backspace, Key.Backspace)
      await expect(find('.result-count')).toHaveText('3 von 3 Tickets', innerText)
      const toggleTop = () => inPage(() => Math.round(document.querySelector('.filters .toggle').getBoundingClientRect().top))
      const top = await toggleTop()
      await find('label*=Nur offene').click()
      await expect(card('01')).not.toBeAttached()
      // Ohne Geschlossene keine geschlossene Spalte; der Zähler sagt, was fehlt.
      await expect(find('section.column*=Geschlossen')).not.toBeAttached()
      await expect(find('.result-count')).toHaveText('2 von 3 Tickets · 1 geschlossen ausgeblendet', innerText)
      // Der Schalter bleibt, wo er war, auch wenn der Zähler länger wird.
      expect(await toggleTop()).toBe(top)
      // Gemerkt in den Einstellungen des Nutzers und in jedem Board gleich.
      const settingsFile = join(await main((electron) => electron.app.getPath('userData')), 'settings.json')
      await waitForFile(settingsFile, (text) => text.includes('"workflowOpenOnly"') && JSON.parse(text).workflowOpenOnly === true,
        '„Nur offene“ fehlt in settings.json')
      await mkdir(join(scratch, 'gamma', 'issues'), { recursive: true })
      await writeFile(join(scratch, 'gamma', 'spec.md'), '---\ndescription: "Zweites Feature."\n---\n# Gamma\n')
      // Ohne Tickets zeigt ein Board keine Filter: Gamma bekommt eins.
      await writeFile(join(scratch, 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** ready-for-agent\n')
      await backToFeatures()
      await find('button.feature-row*=Gamma').click()
      await expect(find('h1=Gamma')).toBeVisible()
      await expect(find('input', find('label*=Nur offene'))).toBeChecked()
      await backToFeatures()
      await find('button.feature-row*=Alpha').click()
      await expect(find('.result-count')).toHaveText('2 von 3 Tickets · 1 geschlossen ausgeblendet', innerText)
      // Dasselbe per Tastatur: Tab von der Suche zum Filter, Leertaste schaltet.
      await find('input[type="search"]').click()
      await keys(Key.Tab)
      await expect(find('input', find('label*=Nur offene'))).toBeFocused()
      await keys(Key.Space)
      await expect(card('01')).toBeAttached()
      await expect(find('section.column*=Geschlossen')).toBeAttached()
      await expect(find('.result-count')).toHaveText('3 von 3 Tickets', innerText)
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowOpenOnly === false, '„Nur offene“ bleibt in settings.json an')

      // Liste: dieselben Tickets in der Reihenfolge der Spalten, mit Suche und Filter; gemerkt wie „Nur offene“.
      await find('button*=Liste', find('.layout')).click()
      await expect(find('.columns')).not.toBeAttached()
      // Verschiebbare Zeilen tragen die Spalte als Auswahl, geschlossene und archivierte als Text.
      const listed = () => inPage(() => [...document.querySelectorAll('.ticket-list tbody tr')]
        .map((row) => {
          const select = row.querySelector('select.column-select')
          const name = select ? select.selectedOptions[0].textContent : row.querySelector('.column-name').textContent
          return `${row.querySelector('.ticket-id').textContent} ${name.trim()}`
        }))
      await waitUntil(async () => (await listed()).length === 3, { timeoutMsg: 'Die Liste zeigt nicht alle Tickets.' })
      expect(await listed()).toEqual(['#03 Klären', '#02 Bereit', '#01 Geschlossen'])
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowLayout === 'list', 'Die Liste fehlt in settings.json')
      await find('label*=Nur offene').click()
      await waitUntil(async () => (await listed()).length === 2, { timeoutMsg: '„Nur offene“ wirkt nicht auf die Liste.' })
      await find('label*=Nur offene').click()
      await find('button*=Zwei', find('.ticket-list')).click()
      await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      await expect(find('.ticket-list tr.selected .ticket-id')).toHaveText('#02', innerText)
      // Neben den Details ist die Liste schmal: Sie bricht in zwei Zeilen je Ticket um
      // und rollt nicht seitlich (1200 × 800 emuliert wie unten).
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
      try {
        await waitUntil(() => inPage(() => window.innerWidth === 1200), { timeoutMsg: 'Das Fenster wird nicht 1200 breit.' })
        await pause(300)
        const listWidth = await inPage(() => {
          const wrap = document.querySelector('.list-wrap')
          return { scroll: wrap.scrollWidth, client: wrap.clientWidth, head: getComputedStyle(document.querySelector('.ticket-list thead')).position }
        })
        expect(listWidth.scroll).toBeLessThanOrEqual(listWidth.client)
        expect(listWidth.head).toBe('absolute')
        // Ohne Details die Tabelle: auch sie bleibt in ihrem Platz.
        await closeDetails()
        await pause(300)
        const tableWidth = await inPage(() => {
          const wrap = document.querySelector('.list-wrap')
          return { scroll: wrap.scrollWidth, client: wrap.clientWidth, head: getComputedStyle(document.querySelector('.ticket-list thead')).position }
        })
        expect(tableWidth.scroll).toBeLessThanOrEqual(tableWidth.client)
        expect(tableWidth.head).not.toBe('absolute')
        await find('button*=Zwei', find('.ticket-list')).click()
        await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      } finally {
        await cdp('Emulation.clearDeviceMetricsOverride', {})
      }
      await closeDetails()
      await find('button*=Board', find('.layout')).click()
      await expect(find('.columns')).toBeVisible()
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowLayout === 'board', 'Das Board fehlt in settings.json')

      await find('.card-title', card('02')).click()
      await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      // Ein anderes Ticket per Tastatur: Der Fokus steht danach auf dessen Überschrift (workflow-board/25).
      await inPage(() => document.querySelector('.card-title[data-path$="03-drei.md"]').focus())
      await keys(Key.Enter)
      await expect(find('h2', details())).toContainText('#03 Drei', innerText)
      await waitUntil(() => inPage(() => document.activeElement === document.querySelector('aside.ticket-details h2')),
        { timeoutMsg: 'Der Fokus steht nicht auf der Überschrift des neuen Tickets.' })
      await openCard('02')
      await expect(details()).toContainText('mit Kommentar', innerText)
      await capture('workflow-ticket')
      const [width, height] = await main((electron) => electron.BrowserWindow.getAllWindows()
        .find((window) => window.getTitle().includes('Nordlicht')).getSize())
      const resize = (w, h) => main((electron, [w, h]) => electron.BrowserWindow.getAllWindows()
        .find((window) => window.getTitle().includes('Nordlicht'))?.setSize(w, h), [w, h])
      try {
        // 1200 × 800 mit offenem Ticket: „Neue Session“ und „Neues Ticket“ bleiben in einer Zeile (workflow-board/28).
        // Die Bildschirme der CI-Runner sind kleiner als 1200 × 800: die Größe emulieren, nicht das Fenster ändern.
        await cdp('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
        let actions
        try {
          await waitUntil(() => inPage(() => window.innerWidth === 1200 && window.innerHeight === 800),
            { timeoutMsg: 'Das Fenster wird nicht 1200 × 800.' })
          await pause(300)
          actions = await inPage(() => {
            const top = (selector) => Math.round(document.querySelector(selector).getBoundingClientRect().top)
            return {
              height: document.querySelector('.board-page .actions').getBoundingClientRect().height,
              session: top('.board-page .actions .new-session'),
              ticket: top('.board-page .actions .new-split .main')
            }
          })
        } finally {
          await cdp('Emulation.clearDeviceMetricsOverride', {})
        }
        expect(actions.height).toBeLessThanOrEqual(36)
        expect(actions.ticket).toBe(actions.session)

        // Schmales Fenster: Board und Ticket laufen nicht seitlich über.
        await resize(640, height)
        await waitUntil(() => inPage(() => window.innerWidth <= 640), { timeoutMsg: 'Das Fenster wird nicht schmal.' })
        const overflow = await inPage(() => [document.documentElement, document.querySelector('.workflow')]
          .some((element) => element.scrollWidth > element.clientWidth))
        expect(overflow).toBe(false)
        await expect(details()).toBeVisible()
        // Die Liste ebenso: Sie rollt in sich, die Seite läuft nicht über.
        await closeDetails()
        await find('button*=Liste', find('.layout')).click()
        await expect(find('.ticket-list')).toBeVisible()
        const listOverflow = await inPage(() => [document.documentElement, document.querySelector('.workflow')]
          .some((element) => element.scrollWidth > element.clientWidth))
        expect(listOverflow).toBe(false)
        await find('button*=Board', find('.layout')).click()
        await find('.card-title', card('02')).click()
        await expect(details()).toBeVisible()
      } finally {
        await resize(width, height)
      }
      // Schreibfehler: Die Datei bleibt, wie sie ist, und das Ticket nennt den Grund.
      {
        const before = await readFile(ticket('02-zwei.md'), 'utf8')
        const unlock = await lockTicket(ticket('02-zwei.md'))
        try {
          await find('#ticket-column').selectOption({ value: 'verify' })
          await expect(find('.ticket-notice.error', details())).toContainText('Speichern gescheitert', innerText)
          // Das Feld zeigt wieder die Spalte aus der Datei.
          await expect(find('#ticket-column')).toHaveValue('ready')
        } finally {
          await unlock()
        }
        expect(await readFile(ticket('02-zwei.md'), 'utf8')).toBe(before)
        // Keine temporäre Datei bleibt liegen.
        expect((await readdir(dirname(ticket('02-zwei.md')))).filter((name) => name.endsWith('.tmp'))).toEqual([])
      }
      // Spalte wählen: `stage` kommt ins Frontmatter, der Rest bleibt.
      await find('#ticket-column').selectOption({ value: 'build' })
      await waitForFile(ticket('02-zwei.md'), (text) => text.startsWith('---\nstage: build\n---\n') && text.includes('— mit Kommentar'),
        'stage fehlt in der Datei')
      await expect(find('.ticket-id=#02', find('section.column*=Bauen'))).toBeVisible()

      // Eine Datei aus dem Explorer aufs Ticket ziehen, eine zweite als Pfad, der fehlt.
      await explorerRow('README.md').dragTo(find('.dropzone', details()))
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('references: ["README.md"]'), 'Referenz fehlt')
      // Dieselbe Datei per Tastatur über die Dateiauswahl: kein zweiter Eintrag.
      await inPage(() => Array.from(document.querySelectorAll('aside.ticket-details button'))
        .find((button) => button.textContent.includes('Datei auswählen')).focus())
      await keys(Key.Enter)
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys('README')
      await waitUntil(async () => (await textOf(find('dialog.file-search'))).includes('README.md'))
      await keys(Key.Enter)
      await expect(find('dialog.file-search')).not.toBeVisible()
      await expect(findAll('.references li', details())).toHaveCount(1)
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('references: ["README.md"]\n')
      // Das Feld für einen Pfad erscheint erst auf Wunsch.
      await expect(find('#ticket-reference-path')).not.toBeAttached()
      await find('button*=Pfad eingeben', details()).click()
      await find('#ticket-reference-path').fill('docs/fehlt.md')
      await find('button*=Hinzufügen').click()
      await expect(find('li.missing', details())).toContainText('docs/fehlt.md', innerText)
      await find('#ticket-reference-path').fill('../draussen.md')
      await find('button*=Hinzufügen').click()
      // Ein Hinweis zur Eingabe sieht anders aus als ein Fehler beim Speichern (workflow-board/26).
      await expect(find('.ticket-notice.hint', details())).toContainText('nicht in diesem Ordner', innerText)
      await expect(find('.ticket-notice.error', details())).not.toBeAttached()
      await find('button[aria-label="Dateireferenz docs/fehlt.md entfernen"]', details()).click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('references: ["README.md"]\n'), 'Referenz nicht entfernt')
      await expect(find('li.missing', details())).not.toBeAttached()

      // Parallel geändert: Minimap schreibt nichts und bietet das erneute Anwenden an.
      // Das Board hält neue Stände an, sonst meldet der Wächter die Änderung von
      // außen womöglich vor dem Klick, und es gäbe keinen Konflikt (workflow-board/22).
      const before = await readFile(ticket('02-zwei.md'), 'utf8')
      const outside = before.replace('## Comments\n', '## Comments\n\nVon außen.\n')
      await inPage(() => window.minimapHoldWorkflow(true))
      try {
        await writeFile(ticket('02-zwei.md'), outside)
        // Länger als der Wächter sammelt (120 ms): Ohne Anhalten hätte das Board jetzt den neuen Stand.
        await pause(600)
        await find('.criteria li:nth-child(1) input', details()).click()
        await expect(find('.ticket-notice.error', details())).toContainText('inzwischen geändert', innerText)
        expect(await readFile(ticket('02-zwei.md'), 'utf8')).toBe(outside)
      } finally {
        await inPage(() => window.minimapHoldWorkflow(false))
      }
      // Der Konflikt gehört zu #02: Die Details von #03 zeigen keinen leeren Hinweiskasten (workflow-board/27).
      await openCard('03')
      await expect(find('h2', details())).toContainText('#03 Drei', innerText)
      await expect(find('.notices', details())).not.toBeAttached()
      // Zurück bei #02 steht die Änderung noch zum Anwenden bereit.
      await openCard('02')
      await find('button=Auf neuem Stand anwenden', details()).click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('- [x] a') && text.includes('Von außen.'), 'Kriterium fehlt')

      // Schließen erst mit allen Kriterien, und nur nach Rückfrage.
      const closeButton = () => find('button*=Ticket schließen', details())
      await expect(closeButton()).toBeDisabled()
      await find('.criteria li:nth-child(2) input', details()).click()
      await expect(closeButton()).toBeEnabled()
      await closeButton().click()
      await expect(find('h1=#02 schließen?', find('dialog[open]'))).toBeVisible()
      await find('button[type="submit"]', find('dialog[open]')).click()
      await waitForFile(ticket('02-zwei.md'), (text) => /\*\*Status:\*\* resolved\n/.test(text) && text.includes('resolved_from:'),
        'Status resolved fehlt')
      await expect(find('.ticket-id=#02', find('section.column*=Geschlossen'))).toBeVisible()
      await expect(find('#ticket-column', details())).not.toBeAttached()

      // „Wieder öffnen“ holt den Status vor dem Schließen zurück (workflow-board/31).
      await find('button*=Wieder öffnen', find('footer', details())).click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** ready-for-agent') &&
        !text.includes('resolved_from'), 'Status nicht wiederhergestellt')
      await expect(find('.ticket-id=#02', find('section.column*=Bauen'))).toBeVisible()
      await expect(find('#ticket-column', details())).toHaveValue('build')

      // Eine Referenz öffnet die Vorschau.
      await find('button.reference*=README.md', details()).click()
      await expect(find('.file-preview [aria-label="Inhalt der Datei"]')).toBeVisible()
    })

    test('legt Feature und Ticket an, startet daraus eine Session und springt zwischen beiden', async () => {
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await find('button*=Features').click()
        await find('button*=Neues Feature').click()
        await find('dialog[open] input').fill('Beta Ändern')
        await expect(find('#feature-result')).toHaveText('.scratch/beta-aendern/spec.md · issues/', innerText)
        // Mit dem Haken „Gleich eine Session starten“ nennt der Knopf die Standard-Vorlage (session-templates/05).
        await find('button*=Anlegen + Feature klären', find('dialog[open]')).click()
        // Erst entstehen die Dateien samt Ticket „Erstes Konzept“, dann startet gleich eine Session daran.
        await expect(find('.start-terminal')).toBeVisible()
        expect(await readFile(join(scratch, 'beta-aendern', 'spec.md'), 'utf8')).toContain('title: "Beta Ändern"')
        const concept = join(scratch, 'beta-aendern', 'issues', '01-erstes-konzept.md')
        expect(await readFile(concept, 'utf8')).toContain('# 01: Erstes Konzept')
        await waitUntil(async () => (await inPage(() =>
          document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
        await keys('j')
        await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        // Die Session hängt am Ticket. Es ist needs-triage und bleibt darum in seiner Spalte (workflow-board/32).
        await waitForFile(concept, (text) => /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:'), 'Session fehlt am Ticket „Erstes Konzept“')
        await expect(find('.bar .ticket-link')).toContainText('#01', innerText)
        await backToGrid().click()
        await expect(find('h1=Beta Ändern')).toBeVisible()
        await expect(find('.ticket-id=#01', find('section.column*=Eingang'))).toBeVisible()
        // Die nachgebaute CLI gibt jedem Start dieselbe ID: Für den Start aus dem Ticket weiter unten fällt diese Session weg.
        await writeFile(agentsFile, agents)

        // Suche in der Übersicht; Enter öffnet den ersten Treffer, die Suche bleibt beim Zurückgehen.
        await backToFeatures()
        const featureSearch = find('input[aria-label="Features suchen"]')
        await featureSearch.click()
        await keys('beta')
        await expect(find('#feature-list-heading')).toHaveText('1 von 2 Features', innerText)
        await expect(find('button.feature-row*=Alpha')).not.toBeAttached()
        await keys(Key.Enter)
        await expect(find('h1=Beta Ändern')).toBeVisible()
        await backToFeatures()
        await expect(featureSearch).toHaveValue('beta')
        await featureSearch.click()
        await keys(Key.End, Key.Backspace, Key.Backspace, Key.Backspace, Key.Backspace, 'x', 'y', 'z')
        await expect(find('.features .empty')).toHaveText('Kein Feature passt zu „xyz“.', innerText)
        await keys(Key.Backspace, Key.Backspace, Key.Backspace)
        // Ohne Suche steht die Zahl nur für Screenreader da: darum über den Inhalt.
        await waitUntil(() => inPage(() => document.querySelector('#feature-list-heading').textContent.trim() === '2 Features'),
          { timeoutMsg: 'Die Übersicht zählt nicht 2 Features.' })

        // Namenskollision: Vorhandenes bleibt.
        await find('button*=Neues Feature').click()
        await find('dialog[open] input').fill('Alpha')
        await find('button[type="submit"]', find('dialog[open]')).click()
        await expect(find('dialog[open] .error')).toContainText('existiert bereits', innerText)
        // Mit Eingaben fragt Esc erst nach.
        await keys(Key.Escape)
        await find('button=Verwerfen', find('dialog[open]')).click()
        await expect(find('dialog[open]')).not.toBeAttached()
        expect(await readFile(join(scratch, 'alpha', 'spec.md'), 'utf8')).toBe('---\ndescription: "Erstes Feature."\n---\n# Alpha\n')

        await find('button.feature-row*=Alpha').click()
        await find('button*=Neues Ticket').click()
        await find('dialog[open] input').fill('Vier')
        await find('dialog[open] textarea').fill('Neu aus dem Board.')
        await find('button*=Anlegen + Ticket bearbeiten', find('dialog[open]')).click()
        // Erst entsteht die Datei, dann startet gleich eine Session am Ticket.
        await expect(find('.start-terminal')).toBeVisible()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).toContain('**Status:** needs-triage')
        // Die nachgebaute CLI fragt nach dem Vertrauen: Nein. Ein abgelehnter Start lässt das Ticket, wie es ist.
        await waitUntil(async () => (await inPage(() =>
          document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
        await keys('n')
        await expect(find('.start-steps li.failed')).toBeVisible()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('sessions:')

        // Bestätigt, aber der Ticket-Ordner ist schreibgeschützt: Die Session läuft,
        // die Verknüpfung scheitert und lässt sich wiederholen.
        const unlock = await lockTicket(ticket('04-vier.md'))
        try {
          await find('button=In Minimap bestätigen').click()
          await waitUntil(async () => (await inPage(() =>
            document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
          await keys('j')
          await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
          await expect(find('.window-notice')).toContainText('Verknüpfung mit dem Ticket ist gescheitert', innerText)
          expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('sessions:')
        } finally {
          await unlock()
        }
        await backToGrid().click()
        await expect(find('h2', details())).toHaveText('#04 Vier', innerText)
        await find('button=Erneut verknüpfen', details()).click()
        // Das Ticket bekommt die Session-ID. Es steht noch in der Triage und bleibt darum im Eingang.
        await waitForFile(ticket('04-vier.md'), (text) => /sessions: \["[^"]+"\]/.test(text), 'Session-ID fehlt am Ticket')
        expect(await readFile(ticket('04-vier.md'), 'utf8')).not.toContain('stage:')
        await expect(find('.ticket-id=#04', find('section.column*=Eingang'))).toBeVisible()

        // Der Start heißt nach der Standard-Vorlage (session-templates/05). Der Pfeil zeigt die Vorlagen und den
        // gefüllten Prompt nach der Phase, hier Triage; Abbrechen ändert nichts.
        const linkedText = await readFile(ticket('04-vier.md'), 'utf8')
        await expect(find('button.main', find('footer', details()))).toContainText('Ticket bearbeiten', innerText)
        await find('button[aria-label="Vorlage wählen …"]', find('footer', details())).click()
        const form = find('dialog.template-picker')
        await expect(find('h1', form)).toHaveText('Session mit Vorlage starten', innerText)
        await expect(form).toContainText('Standard', innerText)
        await expect(form).toContainText('Vorgabe', innerText)
        await expect(find('input[type="radio"]:checked', form)).toBeFocused()
        await expect(find('textarea', form)).toHaveValue(containing('.scratch/alpha/issues/04-vier.md'))
        await expect(find('textarea', form)).toHaveValue(containing('.scratch/alpha/spec.md'))
        // Triagieren statt umsetzen, und ohne Wechsel in „Bauen“.
        await expect(find('textarea', form)).toHaveValue(containing('Triagiere das Ticket'))
        await expect(find('textarea', form)).not.toHaveValue(containing('Setze das Ticket um'))
        await expect(form).toContainText('Das Ticket bleibt in seiner Spalte.', innerText)
        await keys(Key.Escape)
        await expect(find('dialog.template-picker')).not.toBeAttached()
        await expect(find('button[aria-label="Vorlage wählen …"]', find('footer', details()))).toBeFocused()
        expect(await readFile(ticket('04-vier.md'), 'utf8')).toBe(linkedText)

        // Vom Ticket zur Session und zurück.
        await find('.sessions button', details()).click()
        await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        await expect(find('.bar .ticket-link')).toContainText('#04', innerText)
        // Der Knopf zurück nennt das Board, aus dem die Session kam (workflow-board/38).
        await expect(backToGrid()).toHaveText('Board Alpha', innerText)
        await find('.bar .ticket-link').click()
        await expect(find('h2', details())).toHaveText('#04 Vier', innerText)
        await expect(find('.sessions button', details())).toBeVisible()

        // Der Haken im Dialog folgt der Einstellung und gilt je Ticket: abgewählt keine Session.
        await closeDetails()
        await find('button*=Neues Ticket', find('.board-page')).click()
        const startBox = find('input', find('label*=Session am Ticket starten', find('dialog[open]')))
        await expect(startBox).toBeChecked()
        await startBox.click()
        await find('dialog[open] input[type="text"]').fill('Elf')
        await find('button*=Ticket anlegen', find('dialog[open]')).click()
        await expect(find('h2', details())).toHaveText('#05 Elf', innerText)
        await expect(find('.start-terminal')).not.toBeAttached()
        expect(await readFile(ticket('05-elf.md'), 'utf8')).not.toContain('sessions:')

        // „Neuer Bug“: Typ Bug, die Angaben als Abschnitte, Kriterien für die Behebung, rot markiert auf der Karte.
        await closeDetails()
        await find('.board-page .new-split .more').click()
        await find('button[role="menuitem"]*=Neuer Bug', find('.board-page')).click()
        const bugForm = find('dialog[open]')
        await expect(find('h1', bugForm)).toHaveText('Neuer Bug', innerText)
        await expect(find('select', bugForm)).not.toBeAttached()
        // Ohne Session: Das Häkchen beginnt mit der letzten Wahl dieses Dialogs (workflow-board/39), darum erst nachsehen.
        const bugStart = find('input', find('label*=Session am Ticket starten', bugForm))
        if (await bugStart.isChecked()) await bugStart.click()
        await expect(bugStart).not.toBeChecked()
        await find('input[type="text"]', bugForm).fill('Absturz')
        // Ohne „Was passiert“ geht es nicht; Erwartet und Schritte sind optional.
        await expect(find('button*=Bug anlegen', bugForm)).toBeDisabled()
        await find('textarea', find('label*=Was passiert', bugForm)).fill('Die App stürzt ab.')
        await expect(find('button*=Bug anlegen', bugForm)).toBeEnabled()
        await find('textarea', find('label*=Was passieren sollte', bugForm)).fill('Die Datei öffnet sich.')
        await find('textarea', find('label*=Schritte zum Nachstellen', bugForm)).fill('1. Datei öffnen')
        await find('button*=Bug anlegen', bugForm).click()
        await expect(find('h2', details())).toHaveText('#06 Absturz', innerText)
        await expect(find('.start-terminal')).not.toBeAttached()
        const bugText = await readFile(ticket('06-absturz.md'), 'utf8')
        expect(bugText).toContain('**Type:** bug')
        expect(bugText).toContain('**What to build:** Die App stürzt ab.')
        expect(bugText).toContain('## Was passiert\n\nDie App stürzt ab.\n\n## Was passieren sollte\n\nDie Datei öffnet sich.\n\n## Schritte zum Nachstellen\n\n1. Datei öffnen\n')
        expect(bugText).toContain('- [ ] Ein Test stellt den Fehler nach')
        await expect(find('.kind.bug', card('06'))).toHaveText('Bug', innerText)
        await closeDetails()
        await find('button*=Liste', find('.layout')).click()
        // Unter 800 px Breite blendet die Liste die Spalte Typ aus (CI-Bildschirme): den Inhalt prüfen, nicht die Sichtbarkeit.
        await expect(find('.kind.bug', find('.ticket-list'))).toBeAttached()
        expect(await find('.kind.bug', find('.ticket-list')).evaluate((node) => node.textContent)).toContain('Bug')
        await find('button*=Board', find('.layout')).click()
        // Im Dialog „Neues Ticket“ gibt es den Typ Bug nicht: Dafür ist der eigene Knopf da.
        await closeDetails()
        await find('button*=Neues Ticket', find('.board-page')).click()
        await expect(find('option[value="bug"]', find('dialog[open] select'))).not.toBeAttached()
        await keys(Key.Escape)
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    test('archiviert Tickets, stellt das Feature ein und belebt es wieder (workflow-board/15, 16)', async () => {
      const spec = join(scratch, 'alpha', 'spec.md')
      await openProject()
      await find('button*=Features').click()
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()

      // Ein offenes Ticket erst nach Rückfrage im Dialog der App: Esc lässt es, wie es ist.
      await find('button.card-title', card('02')).click()
      await find('button*=Archivieren', details()).click()
      await expect(find('h1=#02 archivieren?', find('dialog[open]'))).toBeVisible()
      await keys(Key.Escape)
      await expect(find('dialog[open]')).not.toBeAttached()
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('**Status:** ready-for-agent — mit Kommentar')
      await find('button*=Archivieren', details()).click()
      await find('button*=Archivieren', find('dialog[open]')).click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** archived') &&
        text.includes('archived_from: "ready-for-agent — mit Kommentar"'), 'Ticket nicht archiviert')
      await expect(card('02')).not.toBeAttached()
      await expect(find('strong', find('li*=archiviert', find('.board-page .summary')))).toHaveText('1', innerText)
      await expect(details()).toContainText('Archiviert · vorher ready-for-agent', innerText)
      await closeDetails()
      await find('label*=Archiv zeigen').click()
      await expect(find('.ticket-id=#02', find('section.column.archive'))).toBeVisible()
      // In der Liste steht es zuletzt, in der Spalte „Archiv“.
      await find('button*=Liste', find('.layout')).click()
      await expect(find('.ticket-list tbody tr:last-child .column-name')).toHaveText('Archiv', innerText)
      await expect(find('.ticket-list tbody tr:last-child .ticket-id')).toHaveText('#02', innerText)
      await find('button*=Board', find('.layout')).click()
      await find('button.card-title', find('section.column.archive')).click()
      await find('button*=Wiederherstellen', details()).click()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** ready-for-agent — mit Kommentar') &&
        !text.includes('archived_from'), 'Ticket nicht wiederhergestellt')
      await expect(find('.ticket-id=#02', find('section.column*=Bereit'))).toBeVisible()
      // Nichts mehr im Archiv: Spalte und Schalter verschwinden zusammen.
      await expect(find('section.column.archive')).not.toBeAttached()
      await expect(find('label*=Archiv zeigen')).not.toBeAttached()

      // Bearbeiten: Name und Beschreibung in spec.md, der Ordner bleibt.
      await closeDetails()
      await find('.board-page button[aria-label="Feature bearbeiten"]').click()
      await expect(find('dialog[open] input[type="text"]')).toHaveValue('Alpha')
      await expect(find('dialog[open] textarea')).toHaveValue('Erstes Feature.')
      await find('dialog[open] input[type="text"]').fill('Alpha Zwei')
      await find('dialog[open] textarea').fill('Zweite Fassung.')
      await find('button*=Speichern', find('dialog[open]')).click()
      await expect(find('h1=Alpha Zwei')).toBeVisible()
      await expect(find('.board-notice.result')).toContainText('Feature gespeichert.', innerText)
      expect(await readFile(spec, 'utf8')).toBe('---\ndescription: "Zweite Fassung."\ntitle: "Alpha Zwei"\n---\n# Alpha Zwei\n')
      await expect(find('.board-page .path')).toHaveText('.scratch/alpha/issues/', innerText)

      // Einstellen: Die offenen Tickets werden wontfix, dann bekommt spec.md den Status.
      await closeDetails()
      // Einstellen und Wiederbeleben stehen im Dialog „Bearbeiten“, nicht im Board.
      await expect(find('button*=Feature einstellen', find('.board-page'))).not.toBeAttached()
      await find('.board-page button[aria-label="Feature bearbeiten"]').click()
      await find('button*=Feature einstellen', find('dialog[open]')).click()
      await expect(find('h1=Feature einstellen', find('dialog[open]'))).toBeVisible()
      await expect(find('dialog[open]')).toContainText('2 offene Tickets werden auf wontfix gesetzt', innerText)
      await find('dialog[open] textarea').fill('Ersetzt durch Beta')
      await find('button*=Feature einstellen', find('dialog[open]')).click()
      await waitForFile(spec, (text) => text.includes('**Status:** sunset') && text.includes('**Sunset reason:** Ersetzt durch Beta'),
        'spec.md nicht eingestellt')
      expect(await readFile(ticket('02-zwei.md'), 'utf8')).toContain('**Status:** wontfix')
      expect(await readFile(ticket('03-drei.md'), 'utf8')).toContain('Status vorher: needs-info.')
      expect(await readFile(ticket('01-eins.md'), 'utf8')).toContain('**Status:** resolved')
      await expect(find('.board-notice.sunset')).toContainText('Ersetzt durch Beta', innerText)
      await expect(find('.board-notice.result')).toContainText('2 Tickets sind jetzt wontfix', innerText)
      // Nur lesen: Die Details eines offenen Tickets bieten keine Spalte und keine Kriterien zum Ändern.
      await find('button.card-title', card('02')).click()
      await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
      await expect(find('#ticket-column', details())).not.toBeAttached()
      await expect(find('button*=Archivieren', details())).toBeEnabled()
      await expect(find('button*=Neues Ticket', find('.board-page'))).not.toBeAttached()
      await expect(find('.board-page .new-split')).not.toBeAttached()

      // Die Übersicht blendet es aus, bis „Eingestellte zeigen“.
      await backToFeatures()
      await expect(find('button.feature-row*=Alpha')).not.toBeAttached()
      await expect(find('p.empty*=eingestellt')).toBeVisible()
      await find('label*=Eingestellte zeigen').click()
      await expect(find('button.feature-row*=Alpha')).toContainText('Eingestellt', innerText)
      await find('button.feature-row*=Alpha').click()
      await find('.board-page button[aria-label="Feature bearbeiten"]').click()
      // Wiederbeleben öffnet die Tickets, die beim Einstellen wontfix wurden, wieder: vorgewählt (workflow-board/31).
      await expect(find('input', find('label*=wieder öffnen', find('dialog[open]')))).toBeChecked()
      await expect(find('label*=wieder öffnen', find('dialog[open]'))).toContainText('2 Tickets', innerText)
      await find('button*=Wiederbeleben', find('dialog[open]')).click()
      await waitForFile(spec, (text) => text.includes('**Status:** active') && !text.includes('Sunset reason'), 'nicht wiederbelebt')
      await expect(find('button*=Neues Ticket', find('.board-page'))).toBeEnabled()
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('**Status:** ready-for-agent') && !text.includes('sunset_from'),
        '#02 hat seinen Status nicht zurück')
      await waitForFile(ticket('03-drei.md'), (text) => text.includes('**Status:** needs-info') && !text.includes('sunset_from'),
        '#03 hat seinen Status nicht zurück')
      expect(await readFile(ticket('01-eins.md'), 'utf8')).toContain('**Status:** resolved')
      await expect(find('.ticket-id=#02', find('section.column*=Bereit'))).toBeVisible()

      // „Neue Session“ im Board startet gleich, ohne Dialog und ohne Ticket. Abgelehnt bleibt nichts zurück.
      const before = await Promise.all(['01-eins.md', '02-zwei.md', '03-drei.md'].map((name) => readFile(ticket(name), 'utf8')))
      await closeDetails()
      await find('button*=Neue Session', find('.board-page')).click()
      await expect(find('.start-terminal')).toBeVisible()
      await expect(find('dialog[open]')).not.toBeAttached()
      await waitUntil(async () => (await inPage(() =>
        document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
      await keys('n')
      await expect(find('.start-steps li.failed')).toBeVisible()
      expect(await Promise.all(['01-eins.md', '02-zwei.md', '03-drei.md'].map((name) => readFile(ticket(name), 'utf8')))).toEqual(before)
    })

    test('verschiebt mit „Rückgängig“ und hält ungeklärte Tickets in der Triage (workflow-board/31, 32, 38)', async () => {
      await openProject()
      // Gehe zu → Features, auch ohne den Knopf im Raster (workflow-board/38).
      await main((electron, name) => {
        const window = electron.BrowserWindow.getAllWindows().find((one) => one.getTitle().includes(name))
        electron.Menu.getApplicationMenu().getMenuItemById('go-features').click(undefined, window)
      }, projectName)
      await expect(find('h1=Features')).toBeVisible()
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()
      /** Alt+→ auf dem Titel einer Karte, wie von der Tastatur. */
      const moveRight = async (file) => {
        await inPage((wanted) => document.querySelector(`.card-title[data-path$="${wanted}"]`).focus(), file)
        await page().keyboard.press('Alt+ArrowRight')
      }

      // Verschieben bietet „Rückgängig“ an; das holt die Karte zurück.
      await moveRight('02-zwei.md')
      await waitForFile(ticket('02-zwei.md'), (text) => text.includes('stage: build'), '#02 wurde nicht verschoben')
      await expect(find('.ticket-id=#02', find('section.column*=Bauen'))).toBeVisible()
      await expect(find('.board-notice.result')).toContainText('#02 ist jetzt in „Bauen“.', innerText)
      await find('button=Rückgängig', find('.board-notice.result')).click()
      await waitForFile(ticket('02-zwei.md'), (text) => !text.includes('stage: build'), '#02 ist nicht zurück')
      await expect(find('.ticket-id=#02', find('section.column*=Bereit'))).toBeVisible()
      await expect(find('.board-notice.result')).toContainText('#02 ist wieder in „Bereit“.', innerText)

      // Ein ungeklärtes Ticket (needs-info) bleibt in den Klärungs-Spalten, mit Grund.
      const unclear = await readFile(ticket('03-drei.md'), 'utf8')
      await moveRight('03-drei.md')
      await expect(find('.board-notice.result')).toContainText('#03: Erst triagieren', innerText)
      await expect(find('.ticket-id=#03', find('section.column*=Klären'))).toBeVisible()
      expect(await readFile(ticket('03-drei.md'), 'utf8')).toBe(unclear)
      // Die Details bieten keine Spalte zur Wahl: Sie folgt dem Status (workflow-board/44).
      await openCard('03')
      await expect(find('h2', details())).toContainText('#03 Drei', innerText)
      await expect(find('#ticket-column', details())).not.toBeAttached()
      await expect(find('.fields', details())).toContainText('Klären', innerText)
      await expect(find('.fields', details())).toContainText('Folgt dem Status. Ändere den Status, um das Ticket zu verschieben.', innerText)
      // Ebenso die Liste.
      await closeDetails()
      await find('button*=Liste', find('.layout')).click()
      const choices = await inPage(() => [...document.querySelector('select[aria-label="Spalte von #03"]').options].map((option) => option.value))
      expect(choices).not.toContain('build')
      expect(choices).toContain('clarify')
      await find('button*=Board', find('.layout')).click()
    })

    test('speichert Basisordner und Spalten je Umgebung und liest nach dem Wiederöffnen vom neuen Ort', async () => {
      await mkdir(join(project, 'docs', 'features', 'gamma', 'issues'), { recursive: true })
      await writeFile(join(project, 'docs', 'features', 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** claimed\n')
      try {
        await openProject()
        await find('button*=Features').click()
        await find('button*=Workflow konfigurieren').click()
        // Die Abschlussspalte bleibt: Ihr Knopf zum Entfernen ist per Tab erreichbar und nennt den Grund (workflow-board/29).
        const closedRow = find('//dialog[@open]//li[contains(@class, "column-row")][.//input[@aria-label="Name der Spalte 6"]]')
        await expect(closedRow).toContainText('Abschlussspalte', innerText)
        await find('input[aria-label="Name der Spalte 6"]', closedRow).click()
        await waitUntil(async () => {
          await keys(Key.Tab)
          return inPage(() => document.activeElement?.classList.contains('remove') ?? false)
        }, { timeout: 3000, interval: 50, timeoutMsg: 'Tab erreicht den Knopf zum Entfernen nicht.' })
        expect(await inPage(() => document.activeElement.closest('li').querySelector('input').value)).toBe('Geschlossen')
        await expect(find('button.remove', closedRow)).toHaveAttribute('aria-disabled', 'true')
        await expect(find('button.remove', closedRow)).toHaveAttribute('aria-label', containing('bleibt'))
        await keys(Key.Enter)
        await expect(findAll('dialog[open] li.column-row')).toHaveCount(6)
        const root = find('dialog[open] input')
        await root.fill('../außen')
        await expect(find('#workflow-root-state')).toContainText('ungültig', innerText)
        await root.fill('docs/fehlt')
        await expect(find('#workflow-root-state')).toContainText('gibt es nicht', innerText)
        // Einen fehlenden Ordner legt „Neues Feature“ an: Speichern geht trotzdem.
        await expect(find('button*=Speichern', find('dialog[open]'))).toBeEnabled()
        await root.fill('docs/features')
        await expect(find('#workflow-root-state')).toContainText('Ordner gefunden.', innerText)
        await find('input[aria-label="Name der Spalte 4"]').fill('Umsetzen')
        // Ohne Sessions: „Neues Feature“ und „Neues Ticket“ legen nur Dateien an.
        await find('label*=„Neues Feature“ gleich', find('dialog[open]')).click()
        await find('label*=„Neues Ticket“ gleich', find('dialog[open]')).click()
        // Die erste Nachricht steht in den Vorlagen (session-templates/06): Der Reiter „Workflow“ hat kein Prompt-Feld mehr.
        expect(await inPage(() => document.querySelectorAll('#workflow-panel-workflow textarea').length)).toBe(0)
        await find('button*=Speichern', find('dialog[open]')).click()
        await expect(find('button.feature-row*=Gamma')).toBeVisible()
        await find('button*=Neues Feature').click()
        await find('dialog[open] input').fill('Delta')
        await find('button*=Feature anlegen', find('dialog[open]')).click()
        await expect(find('h1=Delta')).toBeVisible()
        await expect(find('.start-terminal')).not.toBeAttached()
        expect(await readdir(join(project, 'docs', 'features', 'delta', 'issues'))).toEqual([])
        await find('button*=Neues Ticket').click()
        await expect(find('input', find('label*=Session am Ticket starten', find('dialog[open]')))).not.toBeChecked()
        await find('dialog[open] input').fill('Eins')
        await find('button*=Ticket anlegen', find('dialog[open]')).click()
        await expect(find('aside.ticket-details h2')).toHaveText('#01 Eins', innerText)
        await expect(find('.start-terminal')).not.toBeAttached()
        expect(await readFile(join(project, 'docs', 'features', 'delta', 'issues', '01-eins.md'), 'utf8')).not.toContain('sessions:')
        await backToFeatures()

        // Erst auf die Startseite wechseln, dann das Projektfenster schließen: Der Treiber
        // braucht ein offenes Fenster, sonst fehlt ihm der Kontext (Windows in CI).
        startWindow = await showStartPage()
        await main((electron, start) => electron.BrowserWindow.getAllWindows()
          .filter((window) => window.getTitle() !== start).forEach((window) => window.close()), startTitle)
        await expectWindows(startTitle)
        await openProject()
        await find('button*=Features').click()
        await find('button.feature-row*=Gamma').click()
        await expect(find('.ticket-id=#01', find('section.column*=Umsetzen'))).toBeVisible()
      } finally {
        // Zurücksetzen für die anderen Fälle.
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'profile', 'workflow.json'), { force: true })
      }
    })

    test('merkt sich „Danach gleich eine Session starten“ je Dialog und lässt das Board beim Start stehen (workflow-board/39)', async () => {
      // Mit diesem Auftrag gelingt `claude --bg` in der nachgebauten Plattform ohne Rückfrage (tests/fakes/platform.ts).
      await mkdir(minimapDir, { recursive: true })
      await writeFile(join(minimapDir, 'workflow.json'), JSON.stringify({ version: 1, prompt: 'langsamer Start' }))
      await openProject()
      const settingsFile = join(await main((electron) => electron.app.getPath('userData')), 'settings.json')
      await find('button*=Features').click()
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()
      const ticketBox = () => find('input', find('label*=Session am Ticket starten', find('dialog[open]')))
      const openTicketDialog = async () => {
        await closeDetails()
        await find('button*=Neues Ticket', find('.board-page')).click()
        await expect(find('dialog[open] h1')).toHaveText('Neues Ticket', innerText)
      }
      const openBugDialog = async () => {
        await closeDetails()
        await find('.board-page .new-split .more').click()
        await find('button[role="menuitem"]*=Neuer Bug', find('.board-page')).click()
        await expect(find('dialog[open] h1')).toHaveText('Neuer Bug', innerText)
      }
      const setBox = async (on) => {
        if ((await ticketBox().isChecked()) !== on) await ticketBox().click()
        if (on) await expect(ticketBox()).toBeChecked()
        else await expect(ticketBox()).not.toBeChecked()
      }

      // „Neues Ticket“ mit Session: Das Board bleibt, die Karte sagt „Session startet …“, dann zeigt sie die Session.
      await openTicketDialog()
      await setBox(true)
      await find('dialog[open] input[type="text"]').fill('Hintergrund')
      // Der Pfeil öffnet die Auswahl über dem Dialog; Esc führt zurück in „Neues Ticket“ (session-templates/05).
      await find('button[aria-label="Vorlage wählen …"]', find('dialog[open]')).click()
      await expect(find('dialog.template-picker')).toBeVisible()
      await expect(find('dialog.template-picker')).toContainText('Für das neue Ticket', innerText)
      await expect(find('dialog.template-picker textarea')).toHaveValue(containing('langsamer Start'))
      await keys(Key.Escape)
      await expect(find('dialog.template-picker')).not.toBeAttached()
      await expect(find('dialog[open] h1')).toHaveText('Neues Ticket', innerText)
      await expect(find('dialog[open] input[type="text"]')).toHaveValue('Hintergrund')
      await find('button*=Anlegen + Ticket bearbeiten', find('dialog[open]')).click()
      await expect(find('.state.starting', card('04'))).toHaveText('Session startet …', innerText)
      await expect(find('h1=Alpha')).toBeVisible()
      await expect(find('.start-terminal')).not.toBeAttached()
      await waitForFile(ticket('04-hintergrund.md'), (text) => text.includes('sessions: ["00000000-0000-4000-8000-000000000009"]'),
        'Die Session hängt nicht am Ticket.')
      await expect(find('.state.starting', card('04'))).not.toBeAttached()
      await expect(find('.state.session', card('04'))).toBeVisible()
      await expect(find('h1=Alpha')).toBeVisible()
      // Neue Tickets stehen ohne `stage` in der Spalte von needs-triage (workflow-board/44).
      expect(await readFile(ticket('04-hintergrund.md'), 'utf8')).not.toContain('stage:')
      await expect(find('.ticket-id=#04', find('section.column*=Eingang'))).toBeVisible()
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
      await find('dialog[open] input[type="text"]').fill('Ohne')
      await find('button*=Ticket anlegen', find('dialog[open]')).click()
      await expect(find('h2', details())).toHaveText('#05 Ohne', innerText)
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowTicketSession === false, 'Die neue Wahl fehlt in settings.json')
      await openTicketDialog()
      await expect(ticketBox()).not.toBeChecked()
      await dismiss()

      // „Neuer Bug“ merkt sich seine Wahl getrennt.
      await openBugDialog()
      const bugBefore = await ticketBox().isChecked()
      await setBox(!bugBefore)
      await dismiss()
      await openBugDialog()
      await setBox(false)
      await find('dialog[open] input[type="text"]').fill('Bug ohne Session')
      await find('textarea', find('label*=Was passiert', find('dialog[open]'))).fill('Etwas.')
      await find('button*=Bug anlegen', find('dialog[open]')).click()
      await expect(find('h2', details())).toHaveText('#06 Bug ohne Session', innerText)
      await waitForFile(settingsFile, (text) => JSON.parse(text).workflowBugSession === false, 'Die Wahl für Bugs fehlt in settings.json')
      // Ticket wieder an: Der Bug bleibt aus.
      await openTicketDialog()
      await setBox(true)
      await find('dialog[open] input[type="text"]').fill('Sieben')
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

    test('nimmt die Konfiguration aus .minimap/workflow.json und legt sie dort an (workflow-board/41)', async () => {
      const repoFile = join(minimapDir, 'workflow.json')
      await openProject()
      await find('button*=Features').click()
      await find('button*=Workflow konfigurieren').click()
      const source = () => find('dialog[open] .config-source')
      await expect(find('.where', source())).toHaveText('Nur auf diesem Rechner', innerText)
      await find('button=Im Repository speichern', source()).click()
      await expect(find('.source-result', source())).toHaveText('Die Konfiguration liegt jetzt in .minimap/workflow.json.', innerText)
      await expect(find('.where', source())).toHaveText('Liegt im Repository: .minimap/workflow.json', innerText)
      const stored = JSON.parse(await readFile(repoFile, 'utf8'))
      expect(stored.version).toBe(1)
      expect(stored.columns.map(({ id }) => id)).toEqual(['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'])
      await dismiss()
      await expect(find('dialog[open]')).not.toBeAttached()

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
      await find('button.feature-row*=Alpha').click()
      await expect(find('.ticket-id=#02', find('section.column*=Startklar'))).toBeVisible()
      await expect(find('.ticket-id=#03', find('section.column*=Posteingang'))).toBeVisible()
      await expect(find('.ticket-id=#01', find('section.column*=Erledigt'))).toBeVisible()
      await expect(find('section.column*=Bereit')).not.toBeAttached()

      // Eine kaputte Datei: Es gilt die lokale, der Dialog sagt es rot.
      await writeFile(repoFile, '{ kaputt')
      await expect(find('.ticket-id=#02', find('section.column*=Bereit'))).toBeVisible()
      await backToFeatures()
      await find('button*=Workflow konfigurieren').click()
      await expect(find('.config-notice.error', source())).toHaveText(
        '.minimap/workflow.json lässt sich nicht lesen. Es gilt die Konfiguration auf diesem Rechner.', innerText)
      await expect(find('.where', source())).toHaveText('Nur auf diesem Rechner', innerText)
      await expect(find('button=Im Repository speichern', source())).not.toBeAttached()
      await keys(Key.Escape)
      expect(await readFile(repoFile, 'utf8')).toBe('{ kaputt')
    })

    test('legt im Reiter „Vorlagen“ eine Vorlage an, die ihr Einstieg anbietet, und löscht sie wieder (session-templates/06)', async () => {
      const file = join(minimapDir, 'templates', 'mein-bug-check.md')
      const dialog = () => find('dialog[open]')
      const editor = () => find('.config-templates .editor', dialog())
      await openProject()
      await find('button*=Features').click()
      await find('button*=Workflow konfigurieren').click()
      await find('button[role="tab"]=Vorlagen', dialog()).click()
      await expect(find('button[role="tab"]=Vorlagen', dialog())).toHaveAttribute('aria-selected', 'true')
      // Noch keine Datei: Die Vorgaben stehen in der Liste, dazu „Vorlagen anlegen …“.
      await expect(find('.template-list', dialog())).toContainText('Bug-Diagnose', innerText)
      await expect(find('button=Vorlagen anlegen …', dialog())).toBeVisible()

      await find('button*=Neue Vorlage', dialog()).click()
      await find('input', find('label*=Name', editor())).fill('Mein Bug-Check')
      // Die ID folgt dem Namen; ins Repository statt lokal.
      await find('select', find('label*=Gespeichert', editor())).selectOption({ value: 'repo' })
      await expect(find('code.path', editor())).toHaveText('.minimap/templates/mein-bug-check.md', innerText)
      // Auch der Einstieg „Session ohne Feature“ (session-templates/07) hat eine Zeile, ohne stillen Standard.
      const sessionOffer = find('input[aria-label="An „Session ohne Feature“ anbieten"]', editor())
      await sessionOffer.click()
      await expect(find('//div[contains(@class, "entry-row")][.//label[contains(., "Session ohne Feature")]]', editor()))
        .toContainText('Standard: keine', innerText)
      await sessionOffer.click()
      await find('input[aria-label="An „Neuer Bug“ anbieten"]', editor()).click()
      await find('button[aria-label="Für „Neuer Bug“ zum Standard machen"]', editor()).click()
      await expect(find('.chip.standard', find('//div[contains(@class, "entry-row")][.//label[contains(., "Neuer Bug")]]', editor())))
        .toHaveText('Standard', innerText)
      await find('#template-prompt', editor()).fill('/diagnosing-bugs {{datei}}')
      // Der Fuß gehört dem Reiter: „Vorlage speichern“ schreibt nur die Vorlage.
      await find('button*=Vorlage speichern', dialog()).click()
      // Erste eigene Vorlage: die Frage nach den Vorgaben (session-templates/09), hier nur diese Vorlage.
      await find('button=Nein, nur diese Vorlage', dialog()).click()
      await waitForFile(file, (text) => text.includes('name: "Mein Bug-Check"'), 'Die Vorlage wurde nicht geschrieben')
      expect(await readFile(file, 'utf8')).toBe(
        '---\nname: "Mein Bug-Check"\ndescription: ""\nentries:\n  - ticket\n  - new-bug\ndefault:\n  - new-bug\n---\n\n/diagnosing-bugs {{datei}}\n')
      const item = find('button*=Mein Bug-Check', find('.template-list', dialog()))
      await expect(item).toContainText('Repo', innerText)
      await expect(item).toContainText('Standard', innerText)
      await expect(item).toHaveAttribute('aria-current', 'true')
      await keys(Key.Escape)
      await expect(find('dialog[open]')).not.toBeAttached()

      // „Neuer Bug“ startet jetzt mit ihr; die Auswahl bietet sie an.
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()
      await find('.board-page .new-split .more').click()
      await find('button[role="menuitem"]*=Neuer Bug', find('.board-page')).click()
      await expect(find('h1', dialog())).toHaveText('Neuer Bug', innerText)
      const startBox = find('input', find('label*=Session am Ticket starten', dialog()))
      if (!(await startBox.isChecked())) await startBox.click()
      await find('input[type="text"]', dialog()).fill('Absturz')
      await find('textarea', find('label*=Was passiert', dialog())).fill('Die App stürzt beim Start ab.')
      await expect(find('button*=Anlegen + Mein Bug-Check', dialog())).toBeVisible()
      await find('button[aria-label="Vorlage wählen …"]', dialog()).click()
      const picker = find('dialog.template-picker')
      await expect(picker).toContainText('Mein Bug-Check', innerText)
      await expect(find('textarea', picker)).toHaveValue(containing('/diagnosing-bugs'))
      await keys(Key.Escape)
      await expect(picker).not.toBeAttached()
      await dismiss()

      // Löschen fragt erst und entfernt dann die Datei.
      await backToFeatures()
      await find('button*=Workflow konfigurieren').click()
      await find('button[role="tab"]=Vorlagen', dialog()).click()
      await find('button*=Mein Bug-Check', find('.template-list', dialog())).click()
      // Von außen geändert, während der Entwurf geändert ist: Der Reiter sagt es und überschreibt nicht.
      await find('#template-prompt', editor()).fill('Mein Entwurf')
      const outside = (await readFile(file, 'utf8')).replace('/diagnosing-bugs {{datei}}', 'Von außen geändert')
      await writeFile(file, outside)
      await expect(find('.note*=außerhalb geändert', editor())).toBeVisible()
      expect(await readFile(file, 'utf8')).toBe(outside)
      await find('button=Neu laden', editor()).click()
      await expect(find('#template-prompt', editor())).toHaveValue('Von außen geändert')
      expect(await readFile(file, 'utf8')).toBe(outside)
      await find('button=Vorlage löschen', editor()).click()
      await expect(find('.remove-confirm', editor())).toContainText('„Mein Bug-Check“ löschen?', innerText)
      await find('button=Löschen', editor()).click()
      await waitUntil(() => readFile(file).then(() => false, () => true), { timeoutMsg: 'Die Datei ist noch da' })
      await expect(find('.template-list', dialog())).not.toContainText('Mein Bug-Check', innerText)
      await keys(Key.Escape)
      await expect(find('dialog[open]')).not.toBeAttached()
    })

    test('fragt beim ersten eigenen Speichern, ob die Vorgaben mit angelegt werden, und legt sie bei „Ja“ am selben Ort an (session-templates/09)', async () => {
      const templatesDir = join(minimapDir, 'templates')
      const file = join(templatesDir, 'mein-check.md')
      const dialog = () => find('dialog[open]')
      const editor = () => find('.config-templates .editor', dialog())
      await openProject()
      await find('button*=Features').click()
      await find('button*=Workflow konfigurieren').click()
      await find('button[role="tab"]=Vorlagen', dialog()).click()
      await find('button*=Neue Vorlage', dialog()).click()
      await find('input', find('label*=Name', editor())).fill('Mein Check')
      await find('select', find('label*=Gespeichert', editor())).selectOption({ value: 'repo' })
      await find('#template-prompt', editor()).fill('Prüfe {{ticket}}.')
      // Die Frage kommt vor dem Schreiben und nennt den Einstieg, der seine Vorgaben verlöre.
      await find('button*=Vorlage speichern', dialog()).click()
      const question = find('.note*=erste Vorlage als Datei', editor())
      await expect(question).toBeVisible()
      await expect(question).toContainText('bei Ticket nicht mehr', innerText)
      await expect(question).toContainText('im Repository', innerText)
      expect(await readdir(templatesDir).catch(() => [])).toEqual([])
      // „Abbrechen“ schreibt nichts.
      await find('button=Abbrechen', question).click()
      await expect(question).not.toBeAttached()
      expect(await readdir(templatesDir).catch(() => [])).toEqual([])
      // „Ja“: erst die Vorlage, dann die Vorgaben daneben; die Vorlage bleibt, wie sie ist.
      await find('button*=Vorlage speichern', dialog()).click()
      await find('button=Ja, mit anlegen', question).click()
      // Erst wenn die Meldung da ist, sind alle Dateien geschrieben.
      await expect(find('.saved-note', editor())).toContainText('13 Vorlagen angelegt', innerText)
      const names = (await readdir(templatesDir)).sort()
      expect(names).toContain('mein-check.md')
      expect(names).toContain('grilling.md')
      expect(names).toContain('worktree-vorbereiten.md')
      expect(names).toHaveLength(14)
      const text = await readFile(file, 'utf8')
      expect(text).toContain('name: "Mein Check"')
      expect(text).toContain('Prüfe {{ticket}}.')
      await expect(find('.saved-note', editor())).toContainText('Vorlage „Mein Check“ gespeichert.', innerText)
      await expect(find('.template-list', dialog())).toContainText('Grilling', innerText)
      // Es gibt jetzt Dateien: Die Frage kommt nicht wieder.
      await find('#template-prompt', editor()).fill('Prüfe {{ticket}} genau.')
      await find('button*=Vorlage speichern', dialog()).click()
      await waitForFile(file, (content) => content.includes('genau'), 'Die Änderung wurde nicht gespeichert')
      await expect(find('.note*=erste Vorlage als Datei', editor())).not.toBeAttached()
      await keys(Key.Escape)
      await expect(find('dialog[open]')).not.toBeAttached()
    })

    test('füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor (session-templates/07)', async () => {
      await openProject()
      // Esc in der Auswahl ist verbraucht: Wer im Fenster danach auf Esc hört (etwa der Filter des Rasters), lässt es.
      await inPage(() => {
        window.minimapEscapes = []
        window.minimapEscapeSpy = (event) => { if (event.key === 'Escape') window.minimapEscapes.push(event.defaultPrevented) }
        window.addEventListener('keydown', window.minimapEscapeSpy)
      })
      try {
        const arrow = find('.new-card button[aria-label="Vorlage wählen …"]')
        const picker = find('dialog.template-picker')
        const form = find('dialog.new-session-dialog')
        await arrow.click()
        await expect(find('h1', picker)).toHaveText('Neue Session mit Vorlage', innerText)
        await expect(picker).toContainText('Ohne Feature.', innerText)
        // Der Pfeil liegt über der Fläche von „Neue Session“: Er startet keine Session.
        await expect(find('.start-steps')).not.toBeAttached()
        // Die Vorgaben für „Session ohne Feature“, keine davon ist Standard.
        expect((await findAll('.option-name', picker).allInnerTexts()).map((name) => name.trim()))
          .toEqual(['Grilling ohne Ticket', 'Idee zu Feature', 'Recherche ohne Ticket', 'Worktree vorbereiten'])
        await expect(find('.chip.standard', picker)).not.toBeAttached()
        await expect(find('textarea', picker)).toHaveValue(/^\/grilling\n\n/)
        await keys(Key.Escape)
        await expect(picker).not.toBeAttached()
        expect(await inPage(() => window.minimapEscapes)).toEqual([true])
        await expect(arrow).toBeFocused()
        await expect(form).not.toBeAttached()

        // „Weiter“ öffnet „Neue Session“ mit dem (geänderten) Prompt; Ordner und Modell bleiben wählbar.
        await arrow.click()
        await find('label*=Worktree vorbereiten', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing('Bereite diesen Ordner für die Arbeit vor.'))
        await find('textarea', picker).fill('Bereite den Worktree vor, dann warte.')
        await find('button*=Weiter', picker).click()
        await expect(picker).not.toBeAttached()
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue('Bereite den Worktree vor, dann warte.')
        await expect(find('.ticket-preset', form)).not.toBeAttached()
        await expect(find('.caption=Startordner', form)).toBeVisible()
        await expect(findAll('select', form).nth(0)).toBeVisible()
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()

        // Der Knopf daneben öffnet den Dialog wie bisher mit leerem Prompt.
        await find('button.new-options').click()
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue('')
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()
      } finally {
        await inPage(() => window.removeEventListener('keydown', window.minimapEscapeSpy))
      }
    })

    test('öffnet über „Mit Optionen…“ den Dialog mit Ticket-Block und fragt vor einem Start bei laufender Session (session-templates/11)', async () => {
      // *frei* gilt erst nach fünf Sekunden; dazu zwei Starts.
      test.setTimeout(120_000)
      const agents = await readFile(agentsFile, 'utf8')
      const zwei = ticket('02-zwei.md')
      try {
        await openProject()
        await find('button*=Features').click()
        await find('button.feature-row*=Alpha').click()
        await expect(find('h1=Alpha')).toBeVisible()
        const before = await readFile(zwei, 'utf8')

        // Im Auswahldialog neben „Session starten“ ein sichtbarer zweiter Knopf; der geänderte Prompt geht mit.
        await find('button[aria-label="Vorlage wählen …"]', card('02')).click()
        const picker = find('dialog.template-picker')
        await expect(picker).toBeVisible()
        await expect(find('button[type="submit"]', picker)).toContainText('Session starten', innerText)
        await find('textarea', picker).fill('Eigener Auftrag für #02')
        await find('button=Mit Optionen…', picker).click()
        await expect(find('dialog.template-picker')).not.toBeAttached()
        const form = find('dialog.new-session-dialog')
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue('Eigener Auftrag für #02')
        // Der Ticket-Block wie früher: Ticket, Wechsel in die Zielspalte der Vorlage, Ordner und Optionen wählbar.
        await expect(find('.ticket-path', form)).toContainText('.scratch/alpha/issues/02-zwei.md', innerText)
        await expect(find('.move-ticket', form)).toContainText('Bauen', innerText)
        await expect(find('.move-ticket input', form)).toBeChecked()
        await expect(find('.linked-notice', form)).not.toBeAttached()
        await expect(find('button.options-summary', form)).toBeVisible()
        await keys(Key.Escape)
        await expect(find('dialog.new-session-dialog')).not.toBeAttached()
        expect(await readFile(zwei, 'utf8')).toBe(before)

        // Alt+Klick auf den Start überspringt die Auswahl: derselbe Dialog mit der Standard-Vorlage; der Tooltip sagt es.
        await expect(find('button.main', card('02'))).toHaveAttribute('title', containing('Alt+Klick: mit Optionen'))
        await holdKey(Key.Alt)
        try {
          await find('button.main', card('02')).click()
        } finally {
          await releaseKey(Key.Alt)
        }
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue(containing('.scratch/alpha/issues/02-zwei.md'))
        await expect(find('.move-ticket input', form)).toBeChecked()
        await keys(Key.Escape)
        await expect(find('dialog.new-session-dialog')).not.toBeAttached()
        expect(await readFile(zwei, 'utf8')).toBe(before)

        // Eine laufende Session am Ticket: im Hintergrund, nach fünf Sekunden *frei*. Die Karte bietet Öffnen und Start.
        const live = { sessionId: '00000000-0000-4000-8000-000000000003', id: 'rueckfrage11', kind: 'background',
          status: 'idle', cwd: project, startedAt: Date.now() }
        await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), live]))
        await writeFile(zwei, `---
sessions: ["${live.sessionId}"]
---
${before}`)
        await expect(find('.state.session', card('02'))).toContainText('frei', { ...innerText, timeout: 20_000 })
        const linked = await readFile(zwei, 'utf8')
        const question = find('dialog[open]')

        // Ein Klick auf den Start fragt erst; „Abbrechen“ tut nichts und gibt den Fokus zurück.
        await find('button.main', card('02')).click()
        await expect(find('h1', question)).toHaveText('#02 hat schon eine laufende Session', innerText)
        await expect(find('button*=Zur Session wechseln', question)).toBeFocused()
        await expect(find('button*=Trotzdem neue starten', question)).toBeVisible()
        await find('button*=Abbrechen', question).click()
        await expect(find('dialog[open]')).not.toBeAttached()
        await expect(find('button.main', card('02'))).toBeFocused()
        expect(await readFile(zwei, 'utf8')).toBe(linked)

        // Dasselbe in den Details; Esc bricht ab.
        await openCard('02')
        await expect(find('h2', details())).toHaveText('#02 Zwei', innerText)
        await find('button.main', find('footer', details())).click()
        await expect(find('h1', question)).toHaveText('#02 hat schon eine laufende Session', innerText)
        await keys(Key.Escape)
        await expect(find('dialog[open]')).not.toBeAttached()
        expect(await readFile(zwei, 'utf8')).toBe(linked)

        // „Zur Session wechseln“ öffnet die laufende Session.
        await find('button.main', find('footer', details())).click()
        await find('button*=Zur Session wechseln', question).click()
        await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        await expect(backToGrid()).toHaveText('Board Alpha', innerText)
        await backToGrid().click()
        await expect(find('h1=Alpha')).toBeVisible()

        // „Trotzdem neue starten“ startet eine zweite Session am Ticket.
        await closeDetails()
        await find('button.main', card('02')).click()
        await find('button*=Trotzdem neue starten', question).click()
        await expect(find('.start-terminal')).toBeVisible()
        // Die nachgebaute CLI fragt nach dem Vertrauen: Nein. So bleibt das Ticket, wie es ist.
        await waitUntil(async () => (await inPage(() =>
          document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
        await keys('n')
        await expect(find('.start-steps li.failed')).toBeVisible()
        expect(await readFile(zwei, 'utf8')).toBe(linked)
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    test('hängt Bilder an einen neuen Bug und zeigt sie in den Details (workflow-board/42)', async () => {
      const images = [join(process.env.MINIMAP_E2E_ROOT, 'bild-rot.png'), join(process.env.MINIMAP_E2E_ROOT, 'bild-blau.png')]
      await writeFile(images[0], solidPng(160, 100, [214, 88, 64]))
      await writeFile(images[1], solidPng(120, 90, [64, 120, 214]))
      await openProject()
      await find('button*=Features').click()
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()
      await find('.board-page .new-split .more').click()
      await find('button[role="menuitem"]*=Neuer Bug', find('.board-page')).click()
      const form = find('dialog[open]')
      await expect(find('h1', form)).toHaveText('Neuer Bug', innerText)
      const startBox = find('input', find('label*=Session am Ticket starten', form))
      if (await startBox.isChecked()) await startBox.click()
      await find('input[type="text"]', form).fill('Bildfehler')
      await find('textarea', find('label*=Was passiert', form)).fill('Der Knopf ist verrutscht.')
      // „Bild auswählen …“ öffnet ein verstecktes Dateifeld; der Test füllt es direkt.
      await expect(find('button=Bild auswählen …', form)).toBeVisible()
      // Mehrere `addValue` hintereinander: ein `setInputFiles` mit allen Bildern.
      await find('input[type="file"]', form).setInputFiles(images)
      await expect(findAll('.thumbs img', form)).toHaveCount(2)
      await expect(find('.thumbs img', form)).toHaveAttribute('alt', 'Bild 1')
      // ✕ entfernt eins; das andere bleibt.
      await find('button[aria-label="Bild 2 entfernen"]', form).click()
      await expect(findAll('.thumbs img', form)).toHaveCount(1)
      await find('input[type="file"]', form).setInputFiles(images[1])
      await expect(findAll('.thumbs img', form)).toHaveCount(2)
      await find('button*=Bug anlegen', form).click()
      await expect(find('h2', details())).toHaveText('#04 Bildfehler', innerText)
      const assets = join(scratch, 'alpha', 'issues', 'assets')
      expect((await readdir(assets)).sort()).toEqual(['04-bildfehler-1.png', '04-bildfehler-2.png'])
      expect(await readFile(join(assets, '04-bildfehler-1.png'))).toEqual(await readFile(images[0]))
      const text = await readFile(ticket('04-bildfehler.md'), 'utf8')
      expect(text).toContain('## Was passiert\n\nDer Knopf ist verrutscht.\n\n![Screenshot 1](assets/04-bildfehler-1.png)\n')
      expect(text).toContain('![Screenshot 2](assets/04-bildfehler-2.png)')
      // Die Details zeigen die Bilder unter „Was passiert“, ohne die Markdown-Zeilen.
      await waitUntil(() => inPage(() =>
        [...document.querySelectorAll('aside.ticket-details img')].filter((img) => img.complete && img.naturalWidth > 0).length === 2),
      { timeoutMsg: 'Die Details zeigen die Bilder nicht.' })
      await expect(details()).not.toContainText('![Screenshot', innerText)
      // Ein Klick öffnet das Bild in der Vorschau.
      await find('img', details()).click()
      await expect(find('.file-preview')).toBeVisible()
      await expect(find('.file-preview .path')).toContainText('04-bildfehler-1.png', innerText)
    })

    test('setzt den Status über das Menü und stellt ungeklärte Tickets vor ihre Spalte (workflow-board/43, 44)', async () => {
      // #05: Eine Session setzte needs-info, `stage` nennt noch „Bauen“: Es steht trotzdem in „Klären“.
      await writeFile(ticket('05-fuenf.md'), '---\nstage: build\n---\n# 05: Fünf\n\n**Status:** needs-info — Rückfrage offen\n')
      await openProject()
      await find('button*=Features').click()
      await find('button.feature-row*=Alpha').click()
      await expect(find('.ticket-id=#05', find('section.column*=Klären'))).toBeVisible()
      await expect(find('.ticket-id=#05', find('section.column*=Bauen'))).not.toBeAttached()

      // Das Statuswort in den Details ist ein Menü.
      await find('.card-title', card('03')).click()
      await expect(find('h2', details())).toContainText('#03 Drei', innerText)
      const toggle = find('button.status-toggle', details())
      await expect(toggle).toHaveAttribute('aria-haspopup', 'menu')
      await toggle.click()
      const menu = find('[role="menu"]', details())
      await expect(menu).toBeVisible()
      const items = []
      for (const item of await findAll('[role="menuitemradio"]', menu).all()) {
        items.push([await textOf(item), await item.getAttribute('aria-checked')])
      }
      expect(items.map(([word]) => word)).toEqual(['ungeklärt', 'wartet auf Angaben', 'bereit für Agent', 'für Menschen', 'verworfen'])
      expect(items.find(([, checked]) => checked === 'true')?.[0]).toBe('wartet auf Angaben')
      await find('[role="menuitemradio"]*=bereit für Agent', menu).click()
      await waitForFile(ticket('03-drei.md'), (text) => text.includes('**Status:** ready-for-agent\n'), '#03 hat den Status nicht')
      await expect(find('.ticket-id=#03', find('section.column*=Bereit'))).toBeVisible()
      await expect(find('#ticket-column', details())).toHaveValue('ready')

      // #05: Die Wahl entfernt `stage`, der Kommentar hinter dem Status bleibt; die Karte folgt dem Status.
      await openCard('05')
      await expect(find('#ticket-column', details())).not.toBeAttached()
      await find('button.status-toggle', details()).click()
      await find('[role="menuitemradio"]*=für Menschen', find('[role="menu"]', details())).click()
      await waitForFile(ticket('05-fuenf.md'), (text) => text.includes('**Status:** ready-for-human — Rückfrage offen') &&
        !text.includes('stage:'), '#05 hat den Status nicht oder behält stage')
      await expect(find('.ticket-id=#05', find('section.column*=Nachprüfen'))).toBeVisible()
    })

  })

  test('zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel', async () => {
    const gitDir = join(project, '.git')
    const branch = () => find('.statusbar .branch')
    await openProject()
    await expect(branch()).not.toBeAttached()
    try {
      await mkdir(gitDir)
      await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/codex/anzeige\n')
      await expect(branch()).toHaveText('codex/anzeige', innerText)
      await expect(branch()).toHaveAttribute('title', 'Branch: codex/anzeige')

      await writeFile(join(gitDir, 'HEAD'), 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678\n')
      await expect(branch()).toHaveText('a1b2c3d', innerText)
    } finally {
      await rm(gitDir, { recursive: true, force: true })
    }
    await expect(branch()).not.toBeAttached()
  })

  test('zeigt den Start in einem Rahmen und lässt Claude Code dort nach dem Vertrauen fragen', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const question = () => find('.start-terminal')
    /** Was das Terminal zeigt, als Text. */
    const shown = () => inPage(() =>
      document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')
    try {
      await openProject()
      await find('button*=Neue Session').click()
      // Der Rahmen steht sofort und sieht aus wie eine Session.
      await expect(find('.fullscreen:not(.hidden) .bar .status-word')).toHaveText('startet', innerText)
      await expectLive('Session wird gestartet …')
      await expect(find('.start-steps li.done')).toContainText('Startordner geprüft', innerText)
      const before = await rectsOfSession()
      await capture('start-schritte')
      // Im Raster steht die neue Session als Kachel, ohne Meldung in der Ecke.
      await backToGrid().click()
      await expect(find('.starting-tile .status-word')).toHaveText('startet', innerText)
      await expect(find('.starting-tile .step')).toHaveText('Session wird gestartet …', innerText)
      await expect(find('.operation-stack')).not.toBeAttached()

      // Ohne Bestätigung geht es gleich ins Terminal, auch vom Raster aus, im selben Rahmen.
      await expect(question()).toBeVisible()
      await waitUntil(async () => (await shown()).includes('Vertraust du diesem Ordner?'))
      expect(await rectsOfSession()).toEqual(before)
      await expect(find('button=Befehl kopieren')).not.toBeAttached()

      // Ablehnen: keine Session, die Meldung steht am Schritt, die Bestätigung wieder zur Wahl.
      await keys('n')
      await expect(find('.start-steps li.failed')).toContainText('Session konnte nicht gestartet werden', innerText)
      await expect(find('.start-steps .failure .reason')).toContainText('ohne neue Session aufgehört', innerText)
      // Der Fehler steht genau einmal im Live-Bereich, mit seinem Schritt (T17).
      await waitUntil(async () => (await liveText()).includes('ohne neue Session aufgehört'))
      expect(await liveText()).toMatch(/^Session konnte nicht gestartet werden: /)
      expect(await timesAnnounced('ohne neue Session aufgehört')).toBe(1)
      await expect(question()).not.toBeAttached()
      await expect(find('button=Erneut versuchen', find('.start-steps'))).toBeVisible()
      expect(await rectsOfSession()).toEqual(before)
      await capture('start-gescheitert')

      await find('button=In Minimap bestätigen').click()
      await waitUntil(async () => (await shown()).includes('Vertraust du diesem Ordner?'))
      await keys('j')
      // Die neue Session öffnet sich im selben Rahmen mit ihrem Terminal.
      await expect(question()).not.toBeAttached()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await waitUntil(async () => (await readFile(agentsFile, 'utf8')).includes('vertraut1'))
      expect(await rectsOfSession()).toEqual(before)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('behält die Größe des Terminals beim Umzug zwischen Kachel und Vollbild', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'umzug', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    /** Spalten und Zeilen des Terminals an dieser Stelle. */
    const sizeAt = (selector) => inPage((where) => {
      const terminal = document.querySelector(where)?.minimapTerminal
      return terminal && { cols: terminal.cols, rows: terminal.rows }
    }, selector)
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${running.id}`)
      await waitUntil(() => readFile(fixture).then(() => true, () => false))
      await waitUntil(async () => !!(await sizeAt('article.has-live .host')))
      const inTile = await sizeAt('article.has-live .host')
      await find('article.has-live button.open-session').click()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      expect(await sizeAt('.terminal-frame .host')).toEqual(inTile)
      await backToGrid().click()
      await waitUntil(async () => !!(await sizeAt('article.has-live .host')))
      expect(await sizeAt('article.has-live .host')).toEqual(inTile)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt nach Platzhaltern und synchronisierter Ausgabe das Bild und zeichnet nach einer Größenänderung neu (Feinschliff 21)', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    // `echt` in terminal-fixture.cjs: Platzhalter, dann jedes Bild in ESC[?2026h … ESC[?2026l.
    const running = {
      sessionId: '00000000-0000-4000-8000-000000002121', id: 'echt21', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    /** Was das Terminal im Vollbild zeigt, und seine Größe. */
    const screen = () => inPage(() => {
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
    const windowSize = () => main((electron) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht'))?.getSize())
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Die Kachel dieser Session: Ihr Terminal zeigt schon ein Bild der Vorlage. Eine Kachel
      // aus dem Fall davor kann noch kurz stehen, bis die Liste der Sessions neu kommt.
      const tile = await waitUntil(() => inPage(() => [...document.querySelectorAll('article.has-live')]
        .findIndex((article) => {
          const buffer = article.querySelector('.host')?.minimapTerminal?.buffer.active
          if (!buffer) return false
          for (let row = 0; row < buffer.length; row += 1) if (buffer.getLine(row)?.translateToString(true).includes('Größe ')) return true
          return false
        })).then((index) => (index >= 0 ? index + 1 : false)), { timeout: 20_000, timeoutMsg: 'Keine Kachel zeigt das Bild der Vorlage.' })
      await find('button.open-session', findAll('article.has-live').nth(tile - 1)).click()
      await waitUntil(drawnAtSize, { timeout: 20_000 }).catch(async () => {
        const tiles = await inPage(() => [...document.querySelectorAll('article.has-live')].map((tile) => tile.querySelector('h2')?.textContent.trim()))
        throw new Error(`Das Bild nach den Platzhaltern fehlt. Terminal: ${JSON.stringify(await screen())}; Kacheln: ${JSON.stringify(tiles)}`)
      })
      const first = await screen()
      // Die Platzhalter stehen nicht mehr im Terminal, und die Fläche davor ist weg.
      expect(first.text).not.toContain('Starting background service')
      expect(first.text).not.toContain('Attaching')
      await expect(find('.terminal-frame .surface')).not.toBeAttached()

      const [width, height] = await windowSize()
      await main((electron, [w, h]) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht')).setSize(w, h), [width - 240, height - 120])
      try {
        await waitUntil(async () => (await screen()).size !== first.size, { timeoutMsg: 'Das Terminal ändert seine Größe nicht.' })
        await waitUntil(drawnAtSize, { timeoutMsg: 'Nach der Größenänderung zeichnet attach nicht neu.' })
      } finally {
        await main((electron, [w, h]) => electron.BrowserWindow.getAllWindows().find((window) => window.getTitle().includes('Nordlicht'))?.setSize(w, h), [width, height])
      }
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Feinschliff 10: Was über dem Terminal liegt, in Pixeln, bei 1200 × 800.
  test('misst die Leisten über dem Terminal im Vollbild', async () => {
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
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
      try {
        await pause(300)
        await screenshot(join(shots, `${name}.png`))
      } finally {
        await cdp('Emulation.clearDeviceMetricsOverride', {})
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Die Kachel dieser Session, am Namen erkannt. Eine Kachel aus dem Fall davor kann noch
      // kurz stehen, bis die Liste der Sessions neu kommt; sie zu öffnen scheitert.
      const tile = find(`//article[contains(@class,"has-live")][.//h2[normalize-space(.)="${sessionTitles.finished}"]]`)
      await expect(find('.live .xterm-screen', tile)).toBeAttached()
      await shoot('raster')
      await find('button.open-session', tile).click()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
      await pause(300)
      const above = await inPage(() => {
        const top = (selector) => document.querySelector(selector)?.getBoundingClientRect().top
        const window = 0
        return {
          frame: Math.round(top('.fullscreen:not(.hidden) .terminal-frame') - window),
          terminal: Math.round(top('.pane:not(.preview) .host') - window)
        }
      })
      await cdp('Emulation.clearDeviceMetricsOverride', {})
      console.log(`MESSUNG10 ${JSON.stringify(above)}`)
      // Die Angaben unter dem Namen beginnen nie mit „·“, auch ohne Statuswort.
      const lead = await inPage(() => {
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
  test('nennt eine unbenannte Session überall gleich', async () => {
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
      const tile = find(`//article[.//h2[normalize-space(.)="${name}"]]`)
      await expect(tile).toBeVisible()
      await find('button.open-session', tile).click()
      await expect(find('header.bar h1')).toHaveText(name, innerText)
      // Das eben geöffnete Terminal holt sich den Fokus nachträglich und schließt
      // dabei eine zu früh geöffnete Liste wieder: klicken, bis sie offen bleibt und
      // den Namen zeigt. Text und Sichtbarkeit in einem Schritt, sonst schließt sie dazwischen.
      let listed = ''
      await waitUntil(async () => {
        if (!(await switchPanel().isVisible())) await switchTrigger().click()
        listed = await inPage(() => document.querySelector('.context-top .switch-panel')?.textContent ?? '')
        return listed.includes(name)
      }, { timeoutMsg: 'Die Liste der Sessions ging nicht auf oder nennt die Session nicht.' })
      expect(listed).toContain(name)
      await keys(Key.Escape)
      await find('.fullscreen:not(.hidden) button.split-session').click()
      await expect(find(`.card*=${name.slice(0, 20)}`)).toBeVisible()
      // Die offene Karte nennt dazu den Grund, warum sie gesperrt ist.
      const cardTitles = []
      for (const item of await findAll('.card').all()) cardTitles.push(await item.getAttribute('title'))
      expect(cardTitles.some((title) => title.startsWith(name))).toBe(true)
      await keys(Key.Escape)
      await backToGrid().click()
    } finally {
      await writeFile(agentsFile, agents)
      await rm(transcript, { force: true })
      // Die Kachel geht, sonst zählen die Fälle danach eine zu viel.
      await waitUntil(async () => !(await exists(find(`//h2[normalize-space(.)="${name}"]`))),
        { timeoutMsg: 'Die unbenannte Session blieb im Raster.' })
    }
  })

  test('hängt zehn Sessions an, bis jede Kachel ihr Terminal zeigt', async () => {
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
      await inPage(() => {
        window.minimapEmpty = []
        window.minimapSampler = setInterval(() => {
          for (const live of document.querySelectorAll('article .live')) {
            const shown = live.querySelector('.host:not(.waiting) .xterm-screen')
            const told = live.querySelector('.surface .step')?.textContent.trim()
            if (!shown && !told) window.minimapEmpty.push(live.closest('article').querySelector('h2')?.textContent.trim())
          }
        }, 100)
      })
      await waitUntil(async () => (await findAll('article.has-live').count()) === 10)
      // Unter Windows warten einige erst, am Ende zeigt jede ihr Terminal.
      await waitUntil(
        () => inPage(() => [...document.querySelectorAll('article.has-live')].every((tile) =>
          tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      const empty = await inPage(() => { clearInterval(window.minimapSampler); return window.minimapEmpty })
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
      await waitUntil(async () => (await findAll('article.has-live').count()) === held.length,
        { timeoutMsg: 'Die Kacheln zeigen nicht genau die wartenden Sessions.' })
      await run({ release: () => Promise.all(held.map(({ id }) => writeFile(`${release}${id}-los`, ''))) })
    } finally {
      await writeFile(agentsFile, agents)
      await Promise.all(held.map(({ id }) => rm(`${release}${id}-los`, { force: true })))
    }
  }

  /** Die Kacheln, die „Wartet auf Verbindung …“ zeigen, und wie oft der Text darin steht. */
  const waitingTiles = () => inPage((text) =>
    [...document.querySelectorAll('article.has-live')]
      .map((tile) => ({ title: tile.querySelector('h2')?.textContent.trim(), times: tile.innerText.split(text).length - 1 }))
      .filter(({ times }) => times > 0), 'Wartet auf Verbindung …')

  test('zeigt auf einer wartenden Kachel einmal „Wartet auf Verbindung …“ und hängt sie an, sobald sie dran ist (Feinschliff 21)', async () => {
    test.skip(!isWindows, 'Nur unter Windows warten Kacheln auf ihre Reihe.')
    await withHeldAttaches(async ({ release }) => {
      await waitUntil(async () => (await waitingTiles()).length > 0,
        { timeoutMsg: 'Keine Kachel wartet auf ihre Reihe.' })
      // T15: Der Text steht einmal, auf der Fläche, nicht noch in der Zeile darüber.
      for (const tile of await waitingTiles()) expect(tile.times).toBe(1)
      await release()
      await waitUntil(
        () => inPage(() => [...document.querySelectorAll('article.has-live')].every((tile) =>
          tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))),
        { timeout: 20_000, timeoutMsg: 'Die wartende Kachel hängt nicht an.' })
      expect(await waitingTiles()).toEqual([])
    })
  })

  test('bewegt mit „weniger Bewegung“ nichts: kein Pulsieren, kein Überblenden, kein drehender Kreis (Feinschliff 21)', async () => {
    /** Laufende CSS-Animationen und Übergänge mit Dauer, für die Fehlermeldung benannt. */
    const moving = () => inPage(() => [
      ...document.getAnimations().map((animation) => `${animation.animationName ?? animation.transitionProperty}@${animation.effect?.target?.className}`),
      ...[...document.querySelectorAll('.host')].filter((host) => getComputedStyle(host).transitionDuration !== '0s').map(() => 'Überblenden .host')
    ])
    await withHeldAttaches(async ({ release }) => {
      // Ausdrücklich ohne die Einstellung: Wo Windows Animationen abschaltet (Server, Runner in CI),
      // meldet Chromium sie von sich aus als gesetzt.
      await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      // Dann pulsiert der Rahmen der Session, die auf dich wartet: Die Prüfung sieht Bewegung.
      await waitUntil(async () => (await moving()).length > 0, { timeoutMsg: 'Ohne „weniger Bewegung“ bewegt sich nichts; die Prüfung taugt nicht.' })
      await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      try {
        await waitUntil(async () => (await moving()).length === 0,
          { timeoutMsg: 'Mit „weniger Bewegung“ bewegt sich noch etwas.' }).catch(async (error) => {
          throw new Error(`${error.message} ${JSON.stringify(await moving())}`)
        })
        // Im Vollbild einer Session, die gerade anhängt, läuft ein Schritt: sonst mit drehendem Kreis.
        await inPage(() => [...document.querySelectorAll('article.has-live')]
          .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))?.querySelector('button.open-session')?.click())
        await expect(find('.fullscreen:not(.hidden) .running')).toBeAttached()
        // Eine vorhandene Session zeigt dieselbe Schrittliste wie ein Start, mit den letzten beiden Schritten (Windows-Terminal 06).
        expect(await findAll('.fullscreen:not(.hidden) .start-steps .steps > li').count()).toBe(2)
        expect(await moving()).toEqual([])
        await release()
        await waitUntil(
          () => inPage(() => [...document.querySelectorAll('article.has-live')].every((tile) => !tile.querySelector('.surface'))),
          { timeout: 20_000 })
        expect(await moving()).toEqual([])
      } finally {
        await cdp('Emulation.setEmulatedMedia', { features: [] })
      }
    })
  })

  test('lässt die offene Liste „Session wechseln“ im Fokus, wenn das Terminal dahinter fertig anhängt (Feinschliff 25)', async () => {
    await withHeldAttaches(async ({ release }) => {
      await inPage(() => [...document.querySelectorAll('article.has-live')]
        .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))?.querySelector('button.open-session')?.click())
      await expect(find('.fullscreen:not(.hidden) .start-steps')).toBeAttached()
      await switchTrigger().click()
      const inPanel = () => inPage(() => !!document.activeElement?.closest('.switch-panel'))
      await waitUntil(inPanel, { timeoutMsg: 'Die Liste hat nach dem Öffnen nicht den Fokus.' })
      await release()
      await waitUntil(
        () => inPage(() => !!document.querySelector('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-screen') &&
          !document.querySelector('.fullscreen:not(.hidden) .start-steps')),
        { timeout: 20_000, timeoutMsg: 'Das Terminal im Vollbild hängt nicht an.' })
      // Ein Takt für das Aktivieren des Terminals nach dem ersten Bild.
      await pause(300)
      expect(await inPanel()).toBe(true)
      await expect(switchPanel()).toBeVisible()
      await keys(Key.Escape)
    })
  })

  test('rechnet beim Ziehen am Fensterrand die Kacheln erst am Ende neu', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 10 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000004${String(index).padStart(2, '0')}`,
      id: `ziehen${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    const fits = () => inPage(() => [...document.querySelectorAll('article.has-live .host')]
      .map((host) => host.minimapFits ?? 0))
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await waitUntil(
        () => inPage(() => {
          const tiles = [...document.querySelectorAll('article.has-live')]
          return tiles.length === 10 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
        }),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      await pause(500)
      const before = await fits()
      // Wie Ziehen am Fensterrand: 30 Schritte zu je 16 ms, 8 px schmaler.
      await main(async (electron, title) => {
        const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
        const bounds = window.getBounds()
        for (let step = 1; step <= 30; step++) {
          window.setBounds({ ...bounds, width: bounds.width - step * 8 })
          await new Promise((done) => setTimeout(done, 16))
        }
      }, projectName)
      await pause(1_000)
      const after = await fits()
      const perTile = after.map((count, index) => count - before[index])
      console.log('FITS beim Ziehen je Kachel', JSON.stringify(perTile))
      if (isWindows) expect(Math.max(...perTile)).toBeLessThanOrEqual(2)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben', async () => {
    test.setTimeout(180_000)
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
      await waitUntil(
        () => inPage(() => {
          const tiles = [...document.querySelectorAll('article.has-live')]
          return tiles.length === 4 && tiles.every((tile) => tile.querySelector('.host:not(.waiting) .xterm-screen'))
        }),
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' }
      )
      // Messen: längste Aufgabe der Oberfläche, Verzögerung im Hauptprozess, IPC je Sekunde, Echo.
      await inPage((session) => {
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
      await main((electron, title) => {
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
      await inPage(() => { window.m08.echoRun = window.m08.echo() })
      // Fertig, wenn jede Flut ihr Ende gezeigt hat.
      // Aus dem Puffer gelesen: Zeilen im DOM gibt es nur unter Windows, unter macOS zeichnet WebGL.
      await waitUntil(
        () => inPage(() => [...document.querySelectorAll('article.has-live .host')].filter((host) => {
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
      await inPage(() => window.m08.echoRun)
      const ui = await inPage(() => ({
        longestTaskMs: Math.round(Math.max(0, ...window.m08.tasks)),
        tasksOver50: window.m08.tasks.filter((d) => d > 50).length,
        echoMs: window.m08.echoes.map(Math.round),
        longtask: PerformanceObserver.supportedEntryTypes.includes('longtask')
      }))
      // `main` heißt hier im Original eine Messung; umbenannt, weil `main` jetzt der Hauptprozess-Helfer ist.
      const mainStats = await main(() => {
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
        mainMaxDelayMs: mainStats.mainMaxDelayMs,
        mainP99Ms: mainStats.mainP99Ms,
        ipcDataPerSecond: Math.round(mainStats.dataMessages / mainStats.seconds),
        ipcDataTotal: mainStats.dataMessages,
        echoMedianMs: echo[Math.floor(echo.length / 2)],
        echoMaxMs: echo.at(-1)
      }))
    } finally {
      await writeFile(agentsFile, agents)
      await Promise.all(ids.slice(0, 3).map((id) => rm(`${fixture(id)}-los`, { force: true })))
    }
  })

  test('behält bei zwanzig Sessions in jeder Kachel Bild und Spaltenzahl', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 20 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000002${String(index).padStart(2, '0')}`,
      id: `zwanzig${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    /** Je Kachel: Spalten, Zeilen, Breite einer Zelle und ob WebGL zeichnet. */
    const tiles = () => inPage(() => [...document.querySelectorAll('article.has-live .host')].map((host) => {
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
      await waitUntil(async () => (await tiles()).length === 20)
      await waitUntil(async () => (await tiles()).every((tile) => tile.shown), {
        timeout: 60_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.'
      })
      // Verlorene Kontexte melden sich erst nach einem Bild.
      await pause(1_000)
      const measured = await tiles()
      console.log('ZWANZIG', JSON.stringify(measured))
      expect(new Set(measured.map(({ cols, rows }) => `${cols}x${rows}`)).size).toBe(1)
      expect(new Set(measured.map(({ cell }) => cell)).size).toBe(1)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('misst das Raster mit zwanzig Sessions bei 1920 × 1080 und 1200 × 800', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const many = (count) => Array.from({ length: count }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
      id: `raster${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    /** Spalten, sichtbare Kacheln und die schmalste Kachel bei dieser Fenstergröße. */
    const measure = async (width, height) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      try {
        await pause(400)
        return await inPage(() => {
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
        await cdp('Emulation.clearDeviceMetricsOverride', {})
      }
    }
    const shoot = async (name) => {
      const directory = process.env.MINIMAP_E2E_ASSETS
      if (!directory) return
      await mkdir(directory, { recursive: true })
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false })
      try {
        await pause(400)
        await screenshot(join(directory, `${name}.png`))
      } finally {
        await cdp('Emulation.clearDeviceMetricsOverride', {})
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(3)]))
      await openProject()
      await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 3,
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      await shoot('raster-fuenf')
      await main(() => {
        const { monitorEventLoopDelay } = process.getBuiltinModule('node:perf_hooks')
        const delay = monitorEventLoopDelay({ resolution: 10 })
        delay.enable()
        globalThis.m12 = delay
      })
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(20)]))
      await waitUntil(async () => (await findAll('article.has-live').count()) === 20, { timeout: 30_000 })
      await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 20,
        { timeout: 90_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      // `main` heißt hier im Original eine Messung; umbenannt, weil `main` jetzt der Hauptprozess-Helfer ist.
      const mainDelay = await main(() => {
        const delay = globalThis.m12
        delay.disable()
        return { mainMaxDelayMs: Math.round(delay.max / 1e6), mainP99Ms: Math.round(delay.percentile(99) / 1e6) }
      })
      const large = await measure(1920, 1080)
      const small = await measure(1200, 800)
      console.log('MESSUNG12', JSON.stringify({ large, small, main: mainDelay }))
      await shoot('raster-zwanzig')
      expect(mainDelay.mainMaxDelayMs).toBeLessThan(500)
      expect(small.columns).toBe(2)
      expect(small.shownColumns).toBeGreaterThanOrEqual(80)
      expect(large.columns).toBeGreaterThan(2)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('filtert das Raster über die Zähler, mit der Tastatur, ohne Terminals zu verlieren', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const live = { sessionId: '00000000-0000-4000-8000-000000000003', id: 'filter12', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now() }
    const shown = () => inPage(() => [...document.querySelectorAll('.overview .raster article')]
      .filter((tile) => getComputedStyle(tile).display !== 'none')
      .map((tile) => tile.querySelector('h2')?.textContent.trim()))
    const filter = (word) => find(`//ul[@aria-label="Sessions je Status"]//button[contains(., "${word}")]`)
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), live]))
      await openProject()
      await expect(find('article.has-live .host:not(.waiting) .xterm-screen')).toBeAttached()
      await inPage(() => { document.querySelector('article.has-live .xterm-screen').minimapSeen = true })
      // Erst wenn jede Kachel ihren Status hat; ohne Status bleibt eine Kachel immer sichtbar.
      await expect(filter('frei')).toContainText('1 frei', innerText)
      const all = await shown()
      expect(all).toHaveLength(3)

      // Mit der Tastatur: Fokus auf den Zähler, Eingabe filtert, Leertaste hebt auf.
      await inPage(() => document.querySelector('.count-filter')?.focus())
      await expect(filter('braucht dich')).toBeFocused()
      await keys(Key.Enter)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'true')
      expect(await shown()).toEqual([sessionTitles.review])
      await expect(find('.new-session')).toBeVisible()
      await keys(Key.Space)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      expect(await shown()).toEqual(all)
      // „Alle zeigen“ erscheint nur mit Filter; Esc im Raster hebt ihn auf (app-rahmen/21, F14).
      await expect(find('.counts .show-all')).not.toBeAttached()
      await keys(Key.Enter)
      await expect(find('.counts .show-all')).toBeVisible()
      await keys(Key.Escape)
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      await expect(filter('braucht dich')).toBeFocused()
      expect(await shown()).toEqual(all)
      await keys(Key.Enter)
      await find('.counts .show-all button').click()
      await expect(filter('braucht dich')).toHaveAttribute('aria-pressed', 'false')
      expect(await shown()).toEqual(all)
      // Das Terminal der ausgeblendeten Kachel blieb dasselbe.
      expect(await inPage(() => !!document.querySelector('article.has-live .xterm-screen')?.minimapSeen)).toBe(true)

      // Sortieren nach Status: Die Kacheln behalten ihre Größe (U6).
      const sizes = () => inPage(() => [...document.querySelectorAll('.overview .raster > article')]
        .map((tile) => `${Math.round(tile.offsetWidth)}x${Math.round(tile.offsetHeight)}`).sort())
      const before = await sizes()
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), { ...live, status: 'busy' }]))
      await waitUntil(async () => (await shown()).indexOf(sessionTitles.finished) === 1,
        { timeoutMsg: 'Die Kachel ist nicht nach vorn gerückt.' })
      expect(await sizes()).toEqual(before)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('beendet eine Session über das Quadrat auf der Kachel', async () => {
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
        const stopOnTile = find('article.has-live button[aria-label="Session beenden"]')
        await expect(stopOnTile).toBeVisible()
        // Unter Windows fragt die App nur, wenn die Kachel ihr Terminal schon
        // angehängt hat. Vorher wartet sie womöglich noch auf ihre Reihe.
        if (isWindows) {
          await waitUntil(
            () => inPage(() => !!document.querySelector('article.has-live')
              ?.querySelector('.host:not(.waiting) .xterm-screen')),
            { timeout: 30_000, timeoutMsg: 'Die Kachel zeigt ihr Terminal nicht.' }
          )
        }
        await stopOnTile.click()
        // Auf der Kachel öffnet der Klick nicht die Session.
        await expect(find('.terminal-frame')).not.toBeVisible()
        // Unter Windows hat die Kachel ein Terminal, darum fragt die App nach.
        if (isWindows) await find('button.confirm', find('dialog.stop-question')).click()
        await expect(find('.operation-stack')).toContainText('Session beendet', innerText)
        expect(await message.calls()).toEqual([])
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })
  test.describe('Rückfragen und Hinweise (Feinschliff 16)', () => {
    test('erklärt jede Berechtigung im Dialog und zeigt die gemerkte Wahl auf der Karte', async () => {
      const choicesFile = await main((electron) =>
        electron.app.getPath('userData') + '/new-session.json')
      const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await find('button.new-options').click()
        const form = find('dialog.new-session-dialog')
        await expect(form).toBeVisible()
        await expect(find('.caption=Aufwand (Effort)', form)).toBeVisible()
        // Jede Berechtigung: Name, Wert für claude in Schreibmaschinenschrift, eine Zeile Erklärung.
        const modes = []
        for (const label of await findAll('.modes label', form).all()) {
          modes.push({
            code: await exists(find('code', label)) ? await textOf(find('code', label)) : '',
            explanation: await exists(find('.mode-explanation', label)) ? await textOf(find('.mode-explanation', label)) : ''
          })
        }
        expect(modes.map(({ code }) => code))
          .toEqual(['', 'manual', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'bypassPermissions'])
        expect(modes.slice(1).every(({ explanation }) => explanation.length > 10)).toBe(true)
        // Modelle beim Namen.
        expect((await findAll('option', findAll('select', form).nth(0)).allInnerTexts()).map((text) => text.trim()))
          .toEqual(expect.arrayContaining(['Opus', 'Sonnet']))
        await assetShot('16-neue-session-de')
        await findAll('select', form).nth(0).selectOption({ value: 'opus' })
        await find('input[value="plan"]', form).click()
        // Mit diesem Auftrag gelingt der Start im Test (tests/fakes/platform.ts).
        await find('textarea', form).fill('langsamer Start')
        await find('button*=Starten', form).click()
        await expect(form).not.toBeAttached()
        await expect(find('.start-steps')).not.toBeAttached({ timeout: 15_000 })
        await backToGrid().click()
        await expect(find('.new-card .quick-choices')).toHaveText('opus · plan', innerText)
        // „Zurücksetzen“ im Dialog vergisst sie.
        await find('button.new-options').click()
        await expect(find('button.reset', form)).toBeVisible()
        await find('button.reset', form).click()
        await expect(find('.new-card .quick-choices')).not.toBeAttached()
        await expect(find('button.reset', form)).not.toBeAttached()
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()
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
      await waitUntil(() => readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${id}`)).then(() => true, () => false),
        { timeoutMsg: 'Das Terminal der Session hing nicht an.' })
      await find('button[aria-label="Session beenden"]', find(`//article[.//h2[normalize-space(.)="${title}"]]`)).click()
      if (isWindows) await find('button.confirm', find('dialog.stop-question')).click()
    }

    test('zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems', async () => {
      const title = 'Beenden scheitert'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000017', 'stopfehler17', title)
      try {
        await withDialogs(async ({ message }) => {
          await openProject()
          await stopOnTile(title, 'stopfehler17')
          const notice = find('.operation-stack .window-notice')
          await expect(notice).toContainText(`„${title}“ ließ sich nicht beenden.`, innerText)
          await expect(find('.notice-detail', notice)).toContainText('could not reach the session', innerText)
          expect(await message.calls()).toEqual([])
          await find('button=Schließen', notice).click()
          await expect(notice).not.toBeAttached()
        })
      } finally {
        await cleanUp()
      }
    })

    test('setzt eine eben beendete Session über „Fortsetzen“ im Hinweis fort', async () => {
      const title = 'Rückgängig-Probe'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000016', 'zurueck16', title)
      try {
        await openProject()
        await stopOnTile(title, 'zurueck16')
        const stack = find('.operation-stack')
        await expect(stack).toContainText('Session beendet', innerText)
        // Solange die Maus auf dem Hinweis liegt, bleibt er, auch über seine 5 s hinaus.
        await find('button.undo-stop', stack).hover()
        await pause(5600)
        await expect(find('button.undo-stop', stack)).toBeVisible()
        await find('button.undo-stop', stack).click()
        // Das Fortsetzen hängt wieder ein Terminal an: das der neuen ID.
        await waitUntil(
          () => readFile(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-weiter16')).then(() => true, () => false),
          { timeoutMsg: 'Die Session lief nicht wieder an.' })
        await expect(find('button.undo-stop')).not.toBeAttached()
      } finally {
        await cleanUp()
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-weiter16'), { force: true })
      }
    })

    test('öffnet die Rückfrage „Beenden“ mit Fokus auf „Abbrechen“; Enter beendet nicht', async () => {
      // Nur unter Windows fragt die App bei einer Kachel mit Terminal.
      test.skip(!isWindows, 'Nur unter Windows fragt die App bei einer Kachel mit Terminal.')
      const title = 'Rückfrage-Probe'
      const cleanUp = await backgroundSession('00000000-0000-4000-8000-000000000018', 'frage18', title)
      try {
        await openProject()
        await waitUntil(() => readFile(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-frage18')).then(() => true, () => false))
        await find('button[aria-label="Session beenden"]', find(`//article[.//h2[normalize-space(.)="${title}"]]`)).click()
        const question = find('dialog.stop-question')
        await expect(question).toBeVisible()
        expect(await inPage(() => document.activeElement?.classList.contains('cancel'))).toBe(true)
        await expect(find('button.confirm', question)).toContainClass('danger')
        await expect(find('button.cancel kbd', question)).toHaveText('Esc', innerText)
        await keys(Key.Enter)
        await expect(question).not.toBeAttached()
        await expect(find('.operation-stack')).not.toBeAttached()
        expect(await readFile(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), 'utf8')).toContain('frage18')
      } finally {
        await cleanUp()
      }
    })
  })

  test('zeigt das Terminal erst, wenn sein Bild steht, und gibt vorher Getipptes weiter', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    try {
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      await find('textarea', form).fill('langsamer Start')
      await find('button*=Starten', form).click()
      await expectLive('Session wird gestartet …')
      const before = await rectsOfSession()
      /** Wo die Zeilen der Schrittliste stehen: Keine kommt, geht oder rückt (T6). */
      const stepRows = () => inPage(() => [...document.querySelectorAll('.start-steps .label')]
        .map((label) => { const { top, left } = label.getBoundingClientRect(); return [top, left] }))
      const rowsBefore = await stepRows()
      expect(rowsBefore).toHaveLength(5)
      // Vor dem ersten Bild getippt: Es geht nicht verloren. Unter Linux schickt
      // der ChromeDriver „ü“ je nach Tastaturbelegung als „[“, darum dort ohne Umlaut.
      const early = process.platform === 'linux' ? 'frueh' : 'früh'
      await keys(early)
      // „Attaching…“ ist schon da, aber noch kein Bild.
      await expectLive('Claude Code wird geladen …')
      expect(await stepRows()).toEqual(rowsBefore)
      await expect(find('.terminal-frame .host.waiting')).toBeAttached()
      // Ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3).
      await find('.start-steps .steps').click()
      await keys(' klick')
      await expect(find('.start-steps .typed')).toHaveText(`${early} klick`, innerText)
      await capture('start-erstes-bild')
      await expect(find('.start-steps')).not.toBeAttached()
      // Der Abschluss steht im Live-Bereich, auch wenn die Schritte schon weg sind (T17).
      await expectLive('Session bereit')
      await expect(find('.terminal-frame .host:not(.waiting)')).toBeAttached()
      await expect(find('.fullscreen:not(.hidden) .bar .status-word')).not.toHaveText('startet', innerText)
      expect(await rectsOfSession()).toEqual(before)
      const fixture = join(process.env.MINIMAP_E2E_ROOT, 'eingabe-langsam')
      await waitUntil(async () => (await readFile(fixture, 'utf8').catch(() => '')).includes('klick'))
      expect(await readFile(fixture, 'utf8')).toContain(`\x1b[200~${early} klick\x1b[201~`)
      // Steht das Bild, liegt der Fokus im Terminal.
      expect(await inPage(() => !!document.activeElement?.closest('.terminal-frame .xterm'))).toBe(true)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt den Grund, wenn attach vor dem ersten Bild endet, und versucht es erneut', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const failing = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'scheitert01', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const alert = () => find('.start-steps .failure .reason')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), failing]))
      await openProject()
      // Genau diese Kachel: Vom Fall davor kann noch ein Terminal offen sein.
      await find('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//button[contains(@class,"open-session")]').click()
      // Der Grund aus dem Terminal steht am Schritt, ohne „Attaching…“ (T8).
      await expect(alert()).toContainText('Fehler: keine Verbindung zur Session.', innerText)
      await expect(alert()).toContainText('Später erneut versuchen.', innerText)
      await expect(alert()).not.toContainText('Attaching', innerText)
      await capture('anhaengen-gescheitert')
      // „Erneut versuchen“ zeigt wieder die Schritte (T2), dann wieder Meldung und Knopf.
      await find('button=Erneut versuchen', find('.start-steps')).click()
      await expect(alert()).not.toBeAttached()
      await expect(find('.start-steps li.running')).toBeVisible()
      await expect(alert()).toContainText('Fehler: keine Verbindung zur Session.', innerText)
      await expect(find('button=Erneut versuchen', find('.start-steps'))).toBeVisible()
    } finally {
      await writeFile(agentsFile, agents)
      // Wer das Vollbild verlässt, schließt das gescheiterte Terminal.
      if (await backToGrid().isVisible()) await backToGrid().click()
      await expect(find('//article[.//h2[normalize-space(.)="Startseite entwerfen"]][contains(@class,"has-live")]')).not.toBeAttached()
    }
  })

  test('zeigt auf der Kachel, wenn attach scheitert, und hängt über den Knopf neu an', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const failing = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'scheitert02', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${failing.id}`)
    const surface = () => find('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//div[contains(@class,"surface")]')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), failing]))
      await openProject()
      await expect(surface()).toContainText('Verbinden gescheitert', innerText)
      await expect(find('button=Erneut versuchen', surface())).toBeVisible()
      await capture('kachel-gescheitert')
      // Der Knopf hängt neu an: Das nachgebaute attach läuft wieder.
      await rm(fixture)
      await find('button=Erneut versuchen', surface()).click()
      await waitUntil(() => readFile(fixture).then(() => true, () => false),
        { timeoutMsg: 'Der Knopf hat nicht neu angehängt.' })
      // Es geht im Raster weiter, ohne ins Vollbild zu springen.
      await expect(find('.terminal-frame')).not.toBeVisible()
      await expect(surface()).toContainText('Verbinden gescheitert', innerText)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  // Nur unter Windows laufen die Terminals in einem eigenen Helfer.
  ;(isWindows ? test : test.skip)('verbindet nach einem Absturz des Helfers alle Terminals von selbst neu', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const running = Array.from({ length: 3 }, (_, index) => ({
      sessionId: `00000000-0000-4000-8000-0000000003${String(index).padStart(2, '0')}`,
      id: `helfer${index}`, kind: 'background', status: 'idle', cwd: project, startedAt: Date.now()
    }))
    const fixtures = running.map(({ id }) => join(process.env.MINIMAP_E2E_ROOT, `eingabe-${id}`))
    const allStarted = () => Promise.all(fixtures.map((file) => readFile(file).then(() => true, () => false)))
      .then((found) => found.every(Boolean))
    const allShown = () => inPage(() => {
      const tiles = [...document.querySelectorAll('article.has-live')]
      return tiles.length === 3 && tiles.every((tile) =>
        tile.querySelector('.host:not(.waiting) .xterm-screen') && !tile.querySelector('.surface'))
    })
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...running]))
      await openProject()
      await waitUntil(allStarted)
      await waitUntil(allShown, { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      await Promise.all(fixtures.map((file) => rm(file)))
      // Wie oft der Hinweis erscheint: Er soll einmal kommen, nicht je Terminal.
      await inPage(() => {
        window.minimapNotices = 0
        let shown = false
        window.minimapNoticeSampler = setInterval(() => {
          const now = !!document.querySelector('.operation-stack .window-notice')
          if (now && !shown) window.minimapNotices += 1
          shown = now
        }, 50)
      })
      const killed = await main((electron) => {
        const helper = electron.app.getAppMetrics().find((metric) => metric.name === 'Minimap ConPTY')
        if (helper) process.kill(helper.pid)
        return !!helper
      })
      expect(killed).toBe(true)
      await expect(find('.operation-stack .window-notice')).toContainText('Verbindung zu den Terminals war kurz weg', innerText)
      // Ohne Klick hängen alle drei neu an.
      await waitUntil(allStarted, { timeout: 30_000, timeoutMsg: 'Nicht alle Terminals haben neu angehängt.' })
      await waitUntil(allShown, { timeout: 30_000 }).catch(async () => {
        const state = await inPage(() => [...document.querySelectorAll('article.tile.session')].map((tile) =>
          `${tile.className} | ${tile.querySelector('h2')?.textContent.trim()} | ${tile.querySelector('.live')?.innerHTML.slice(0, 300)}`))
        throw new Error(`Nicht jede Kachel zeigt wieder ihr Terminal.\n${state.join('\n')}`)
      })
      await expect(find('button=Erneut versuchen')).not.toBeAttached()
      const notices = await inPage(() => { clearInterval(window.minimapNoticeSampler); return window.minimapNotices })
      expect(notices).toBe(1)
      await find('.operation-stack .window-notice button').click()
      await expect(find('.operation-stack .window-notice')).not.toBeAttached()
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt im Vollbild „Neu verbinden“, wenn attach mit Fehler endet, und verbindet damit neu', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    const broken = {
      sessionId: '00000000-0000-4000-8000-000000000003', id: 'kaputt06', kind: 'background',
      status: 'idle', cwd: project, startedAt: Date.now()
    }
    const fixture = join(process.env.MINIMAP_E2E_ROOT, `eingabe-${broken.id}`)
    const banner = () => find('.terminal-frame .lost')
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), broken]))
      await openProject()
      await find('//article[.//h2[normalize-space(.)="Startseite entwerfen"]]//button[contains(@class,"open-session")]').click()
      await waitUntil(() => readFile(fixture).then(() => true, () => false))
      await expect(find('.terminal-frame .host:not(.waiting)')).toBeAttached()
      await rm(fixture)
      await expect(banner()).toContainText('Code 1', innerText)
      await capture('vollbild-beendet')
      await find('button=Neu verbinden', banner()).click()
      await waitUntil(() => readFile(fixture).then(() => true, () => false),
        { timeoutMsg: '„Neu verbinden“ hat nicht neu angehängt.' })
      await expect(banner()).not.toBeAttached()
      await expect(find('.terminal-frame .host:not(.waiting)')).toBeAttached()
    } finally {
      await writeFile(agentsFile, agents)
      if (await backToGrid().isVisible()) await backToGrid().click()
    }
  })

  test('behält die startende Session im Raster an einer Stelle, auch wenn ihre ID kommt', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    /** Die Kacheln im Raster: Anzahl und Lage der markierten. */
    const grid = () => inPage(() => {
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
      await waitUntil(async () => (await grid()).count === listed,
        { timeoutMsg: 'Das Raster zeigt nicht die Sessions aus der Liste.' })
      const before = (await grid()).count
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      await find('textarea', form).fill('langsamer Start')
      await find('button*=Starten', form).click()
      await expect(find('.start-steps')).toBeVisible()
      await backToGrid().click()
      await expect(find('.starting-tile')).toBeVisible()
      await inPage(() => { document.querySelector('.starting-tile').dataset.e2e = 'start' })
      const early = await grid()
      expect(early.count).toBe(before + 1)
      expect(early.starting).toBe(1)
      // Die ID ist da, sobald die Kachel das Terminal trägt: dieselbe Kachel, an derselben Stelle.
      await waitUntil(async () => (await grid()).markedLive, { timeout: 15_000, timeoutMsg: 'Die Kachel bekam kein Terminal.' })
      const late = await grid()
      expect(late.count).toBe(before + 1)
      expect({ x: late.marked.x, y: late.marked.y }).toEqual({ x: early.marked.x, y: early.marked.y })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt Fortschritt und Ergebnis beim Beenden einer Session', async () => {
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
        await waitUntil(() => readFile(fixture).then(() => true, () => false))
        await sessionHeading(sessionTitles.finished).click()
        const stop = find('button[aria-label="Beenden"]')
        await expect(stop).toBeEnabled()
        const directory = await recordDiagnostics()
        // Die Rückfrage steht in der Oberfläche, nicht als Meldung des Systems.
        const question = find('dialog.stop-question')
        if (isWindows) {
          await stop.click()
          await expect(question).toBeVisible()
          await expect(find('h1', question)).toContainText('beenden?', innerText)
          await find('button.cancel', question).click()
          await expect(question).not.toBeAttached()
          await expect(stop).toBeEnabled()
          await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        }
        await stop.click()
        if (isWindows) await find('button.confirm', question).click()
        await expect(find('.operation-stack')).toContainText('Claude Code beendet die Session', innerText)
        await expect(find('.operation-stack')).toContainText('Session beendet', innerText)
        expect(await message.calls()).toEqual([])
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

  test('zeigt die Farben aus claude attach und stellt xterm.js auf die Plattform ein', async () => {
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
      await expect(find('article.has-live')).toBeVisible()
      await find('article.has-live').click()
      await expect(find('.pane:not(.preview)')).toBeVisible()
      /** Die Zelle mit dem „F“ der farbigen Zeile und die Einstellungen des Terminals. */
      const look = () => inPage(() => {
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
      await waitUntil(async () => !!(await look()), { timeoutMsg: 'Die farbige Zeile kam nicht an.' })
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

  const preview = () => find('[aria-label="Inhalt der Datei"]')
  const coloredCode =() => find('.code span[style*="color"]', preview())

  async function expectGrid() {
    await expect(preview()).not.toBeAttached()
    await expect(sessionHeading(sessionTitles.active)).toBeVisible()
  }

  test('zeigt Markdown und Code in der Vorschau und führt zurück ins Raster', async () => {
    await openProject()
    await explorerRow('README.md').click()
    await expect(find('h1=README.md')).toBeVisible()
    await expect(find('article h1', preview())).toHaveText('Nordlicht', innerText)
    await find('button=Quelltext').click()
    await expect(preview()).toContainText('# Nordlicht', innerText)
    await expect(coloredCode()).toBeVisible()
    await find('button=Gerendert').click()
    await expect(find('article h1', preview())).toHaveText('Nordlicht', innerText)
    await keys(Key.Escape)
    await expectGrid()

    await explorerRow('src').click()
    await explorerRow('navigation.ts').click()
    await expect(find('header .path')).toHaveText('src/navigation.ts', innerText)
    await expect(coloredCode()).toBeVisible()
    await expect(find('.code', preview())).toHaveText('export const views = ["Start", "Projekt"]', innerText)
    await backToGrid().click()
    await expectGrid()
  })

  const canvasFile = join(project, 'plan.canvas')
  const readCanvas = async () => JSON.parse(await readFile(canvasFile, 'utf8'))
  const nodeCenter = (id) => inPage((nodeId) => {
    const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
  }, id)
  async function openCanvas() {
    await openProject()
    // Fenster so klein wie im CI-Runner: Dort bricht die Stilleiste um, und Ziehen nahe am Rand schiebt den Ausschnitt.
    await main((electron, name) => {
      const window = electron.BrowserWindow.getAllWindows()
        .find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === name)
      window?.setContentSize(1008, 655)
    }, projectName)
    await explorerRow('plan.canvas').click()
    await expect(find('.canvas-view')).toBeVisible()
    await expect(find('.vue-flow__node[data-id="n3"]')).toBeVisible()
    // Das erste Einpassen läuft nach dem Zeichnen; erst danach stehen die Knoten still.
    await pause(1000)
  }

  test('Canvas: öffnen, verschieben, von außen ändern', async () => {
    try {
      await openCanvas()
      await expect(find('.vue-flow__node[data-id="n1"]')).toContainText('Eins', innerText)
      const before = (await readCanvas()).nodes.find((node) => node.id === 'n3')
      const at = await nodeCenter('n3')
      // Nach rechts oben: n3 liegt unten, Ziehen zum unteren Rand würde den Ausschnitt mitschieben.
      await pointer.move(at.x, at.y)
      await pointer.down()
      await pointer.move(at.x + 20, at.y - 10, { duration: 100 })
      await pointer.move(at.x + 80, at.y - 40, { duration: 200 })
      await pointer.up()
      await waitUntil(async () => (await readCanvas()).nodes.find((node) => node.id === 'n3').x > before.x,
        { timeout: 3000, timeoutMsg: 'Das neue x des verschobenen Knotens steht nicht in der Datei.' })
      const moved = (await readCanvas()).nodes.find((node) => node.id === 'n3')

      const standing = await nodeCenter('n3')
      const outside = (await readFile(canvasFile, 'utf8')).replace('Eins', 'Von außen geändert')
      await writeFile(canvasFile, outside)
      await waitUntil(() => inPage(() => document.querySelector('.vue-flow__node[data-id="n1"]')?.textContent.includes('Von außen geändert')),
        { timeout: 5000, timeoutMsg: 'Der von außen geänderte Text erscheint nicht.' })
      const after = await nodeCenter('n3')
      expect(Math.abs(after.x - standing.x)).toBeLessThan(3)
      expect(Math.abs(after.y - standing.y)).toBeLessThan(3)
      expect((await readCanvas()).nodes.find((node) => node.id === 'n3').x).toBe(moved.x)
    } finally {
      await writeFile(canvasFile, canvasPlan)
    }
  })

  test('Canvas: Doppelklick legt einen Textknoten mit Fokus an, Ziehen vom Griff legt eine Kante an', async () => {
    try {
      await openCanvas()
      // Eine freie Stelle der Fläche: dort liegt weder ein Knoten noch eine Leiste.
      const freeSpot = () => inPage(() => {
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
      // Versatz zur Mitte der Fläche wie bei WebdriverIO.
      await find('.vue-flow__pane').dblclick({ position: await fromCenter(find('.vue-flow__pane'), free) })
      await expect(find('.canvas-view textarea')).toBeFocused()
      await keys('Neuer Knoten')
      await keys(Key.Escape)
      await waitUntil(async () => (await readFile(canvasFile, 'utf8')).includes('Neuer Knoten'),
        { timeout: 3000, timeoutMsg: 'Der Text des neuen Knotens steht nicht in der Datei.' })
      expect((await readCanvas()).nodes).toHaveLength(4)

      // Vom rechten Griff an n3 auf die Mitte von n2. Erst die Auswahl aufheben:
      // Im schmalen Fenster bricht die Stilleiste um und verdeckt sonst n2.
      const blank = await freeSpot()
      expect(blank).not.toBeNull()
      await find('.vue-flow__pane').click({ position: await fromCenter(find('.vue-flow__pane'), blank) })
      await expect(find('.canvas-bars select')).not.toBeAttached()
      const handle = await inPage(() => {
        const box = document.querySelector('.vue-flow__node[data-id="n3"] .vue-flow__handle-right').getBoundingClientRect()
        return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
      })
      // Die Mitte von n2, oder, liegt der neue Knoten darüber, die nächste Stelle, an der n2 obenauf liegt.
      const target = await inPage((nodeId) => {
        const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
        const cx = box.x + box.width / 2
        const cy = box.y + box.height / 2
        const points = [[cx, cy]]
        for (let step = 0.1; step < 0.5; step += 0.1) {
          for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) points.push([cx + sx * step * box.width, cy + sy * step * box.height])
        }
        const top = points.find(([x, y]) => document.elementFromPoint(x, y)?.closest('.vue-flow__node')?.dataset.id === nodeId)
        return top && { x: Math.round(top[0]), y: Math.round(top[1]) }
      }, 'n2')
      expect(target).toBeTruthy()
      await pointer.move(handle.x - 30, handle.y)
      await pointer.move(handle.x, handle.y, { duration: 100 })
      await pointer.down()
      await pointer.move(handle.x + 30, handle.y - 10, { duration: 100 })
      await pointer.move(target.x, target.y, { duration: 300 })
      await pointer.up()
      await waitUntil(async () => ((await readCanvas()).edges ?? []).length === 1,
        { timeout: 3000, timeoutMsg: 'Die Kante steht nicht in der Datei.' })
      const [edge] = (await readCanvas()).edges
      expect(edge.fromNode).toBe('n3')
      expect(edge.toNode).toBe('n2')

      // Das Ende der Kante von n2 auf die Mitte von n1 umhängen: id und Anfang bleiben.
      // Ein Klick auf die freie Fläche hebt die Auswahl auf, damit die Stilleiste das Ende nicht verdeckt.
      const empty = await freeSpot()
      expect(empty).not.toBeNull()
      await find('.vue-flow__pane').click({ position: await fromCenter(find('.vue-flow__pane'), empty) })
      await expect(find('.canvas-bars select')).not.toBeAttached()
      const end = await inPage((edgeId) => {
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
      await pointer.move(end.x, end.y)
      await pointer.down()
      await pointer.move(end.x - 20, end.y - 20, { duration: 100 })
      await pointer.move(other.x, other.y, { duration: 300 })
      await pointer.up()
      await waitUntil(async () => (await readCanvas()).edges?.[0]?.toNode === 'n1',
        { timeout: 3000, timeoutMsg: 'Die umgehängte Kante steht nicht in der Datei.' })
      const edges = (await readCanvas()).edges
      expect(edges).toHaveLength(1)
      expect(edges[0]).toMatchObject({ id: edge.id, fromNode: 'n3', fromSide: edge.fromSide, toNode: 'n1' })
    } finally {
      await writeFile(canvasFile, canvasPlan)
    }
  })

  test('nutzt für Markdown die ganze Breite, auch schmal und mit Front Matter', async () => {
    const file = join(project, 'breit.md')
    const long = 'Ein langer Absatz, der ohne Lesebreite über die ganze Vorschau laufen soll. '.repeat(8)
    await writeFile(file, ['---', 'titel: Breite', '---', '', '# Überschrift', '', long, '',
      '- Punkt eins', '- Punkt zwei', '', '| A | B |', '| - | - |', '| 1 | 2 |', '',
      '```ts', 'const x = 1', '```', ''].join('\n'))
    /** Breiten von Artikel, Inhaltsbereich und den Blöcken darin. */
    const widths = () => inPage(() => {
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
      await expect(find('article h1', preview())).toHaveText('Überschrift', innerText)
      // Das Front Matter steht nicht als Fließtext im Artikel.
      await expect(find('article', preview())).not.toContainText('titel: Breite\n# ', innerText)
      await expectFullWidth()

      await cdp('Emulation.setDeviceMetricsOverride', {
        width: 650, height: 760, deviceScaleFactor: 1, mobile: false
      })
      await waitUntil(async () => (await widths()).inner < 600)
      await expectFullWidth()
    } finally {
      await cdp('Emulation.clearDeviceMetricsOverride', {})
      await rm(file, { force: true })
    }
  })

  const copyWholePreview = () => copyContents('[aria-label="Inhalt der Datei"]')

  test('bricht lange Inhalte in Markdown-Tabellen um', async () => {
    const file = 'breite-tabelle.md'
    const path = join(project, file)
    const value = 'langer-pfad/'.repeat(55)
    await writeFile(path, `| Pfad | Inhalt |\n| --- | --- |\n| Quelle | \`${value}\` |\n`)
    try {
      await openProject()
      await explorerRow(file).click()
      const cell = find('.file-preview article td:last-child')
      await expect(cell).toHaveText(value, innerText)
      expect(await inPage(() => {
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

  test('speichert eine Diagnoseaufzeichnung mit Prozesswerten und Session-Zeitmessungen', async () => {
    const directory = await recordDiagnostics()
    await openProject()
    await expect(sessionHeading(sessionTitles.review)).toBeVisible()
    const { trace, events } = await saveDiagnostics(directory)
    expect(events.some(event => event.kind === 'sample' && event.processes.length > 0)).toBe(true)
    expect(events.some(event => event.kind === 'span' && event.operation === 'sessions:list')).toBe(true)
    const chromium = await readFile(join(trace, 'chromium.pftrace'))
    expect(chromium.length).toBeGreaterThan(100)
    expect(chromium[0]).toBe(0x0a)
  })

  test('schreibt Fehler des Hauptprozesses ins Protokoll', async () => {
    const logs = await main((electron) => {
      // Absichtlich ohne catch: Die App soll die Ablehnung selbst bemerken.
      void Promise.reject(new Error('Probe für das Protokoll'))
      return electron.app.getPath('logs')
    })
    const entries = async () => {
      const text = await readFile(join(logs, 'main.log'), 'utf8').catch(() => '')
      return text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line))
    }
    await waitUntil(async () => (await entries()).some((entry) => entry.message === 'Probe für das Protokoll'), {
      timeoutMsg: 'Die Ablehnung fehlt in main.log.'
    })
    const entry = (await entries()).find((item) => item.message === 'Probe für das Protokoll')
    expect(entry.operation).toBe('Unbehandelte Ablehnung')
    expect(entry.type).toBe('Error')
  })

  test('protokolliert Fehler der Oberfläche und bietet nach einem Absturz „Neu laden“ (Feinschliff 19)', async () => {
    const logs = await main((electron) => electron.app.getPath('logs'))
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
        await expect(find('article.has-live')).toBeVisible()

        // Ein Fehler, den in der Oberfläche niemand fängt, steht im Protokoll des Hauptprozesses.
        // Würfe und Ablehnungen aus Code, den WebDriver einschleust, meldet Chromium der Seite
        // nicht (gemessen), Inline-Skripte sperrt die CSP. Darum löst der Fall die Ereignisse
        // selbst aus, wie Chromium es bei einem Fehler der App täte: Weg ab dem Listener.
        await inPage(() => {
          window.dispatchEvent(new ErrorEvent('error', { error: new Error('Probe der Oberfläche'), message: 'Probe der Oberfläche' }))
          const promise = Promise.reject(new Error('Probe einer Ablehnung'))
          promise.catch(() => {})
          window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise, reason: new Error('Probe einer Ablehnung') }))
        })
        const logged = (message) => async () => (await entries()).find((entry) => entry.message === message)
        await waitUntil(logged('Probe der Oberfläche'), { timeoutMsg: 'Der Fehler der Oberfläche fehlt in main.log.' })
        await waitUntil(logged('Probe einer Ablehnung'), { timeoutMsg: 'Die Ablehnung der Oberfläche fehlt in main.log.' })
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
        await main((electron, [name, kill]) => {
          const page = electron.BrowserWindow.getAllWindows()
            .find((window) => window.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === name).webContents
          globalThis.minimapCrashed = page
          setTimeout(() => kill ? process.kill(page.getOSProcessId(), 'SIGKILL') : page.forcefullyCrashRenderer(), 100)
        }, [projectName, process.platform === 'linux'])
        await waitForCalls(message, 1)
        const [, options] = (await message.calls())[0]
        expect(options.message).toBe('Die Ansicht ist abgestürzt')
        expect(options.buttons).toEqual(['Neu laden', 'Fenster schließen'])
        expect(options.defaultId).toBe(0)
        await waitUntil(async () => (await entries()).some((entry) => entry.operation === 'Oberfläche abgestürzt'), {
          timeoutMsg: 'Der Absturz fehlt in main.log.'
        })

        // Die neu geladene Seite liest der Fall über den Hauptprozess, der Treiber bleibt auf der Startseite.
        const terminalText = () => main(() => {
          const page = globalThis.minimapCrashed
          if (page.isDestroyed() || page.isCrashed() || page.isLoading()) return ''
          return page.executeJavaScript("(() => { const t = document.querySelector('article.has-live .host')?.minimapTerminal; if (!t) return ''; const b = t.buffer.active; let s = ''; for (let r = 0; r < b.length; r += 1) s += (b.getLine(r)?.translateToString(true) ?? '') + '\\n'; return s })()")
        }).catch(() => '')
        await waitUntil(async () => (await terminalText()).includes('Echo bereit.'), {
          timeout: 20_000,
          timeoutMsg: 'Nach dem Neuladen zeigt das Terminal nichts.'
        })
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('zeigt im Titel, wie viele Sessions dich brauchen (Feinschliff 14)', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    // Den Stand macht der Test selbst: Keine Session wartet, dann eine, dann zwei.
    const answered = JSON.parse(agents).map((agent) => agent.status === 'waiting' ? { ...agent, status: 'busy' } : agent)
    const waiting = (id, sessionId) => ({ sessionId, id, kind: 'background', status: 'waiting', cwd: project, startedAt: Date.now() })
    const titleIs = (expected, timeoutMsg) => waitUntil(async () => (await fullTitle(projectName)) === expected,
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

  test('merkt sich Größe und Lage des Fensters je Umgebung (Feinschliff 15)', async () => {
    const boundsOf = () => main((electron, wanted) => {
      const window = electron.BrowserWindow.getAllWindows().find((open) => open.getTitle().includes(wanted))
      return { bounds: window.getBounds(), minimum: window.getMinimumSize() }
    }, projectName)
    const stateFile = await main((electron) =>
      electron.app.getPath('userData') + '/window-state.json')
    try {
      await openProject()
      expect((await boundsOf()).minimum).toEqual([640, 420])
      // Innerhalb des Bildschirms, auch auf einem kleinen (Runner in CI: 1024 × 768):
      // macOS schiebt ein Fenster, das hinausragt, zurück, und die Lage wäre eine andere.
      const area = await main((electron) => electron.screen.getPrimaryDisplay().workArea)
      const wanted = { x: area.x + 40, y: area.y + 30, width: 720, height: 480 }
      await main((electron, [name, bounds]) => {
        electron.BrowserWindow.getAllWindows().find((open) => open.getTitle().includes(name)).setBounds(bounds)
      }, [projectName, wanted])
      await waitUntil(async () => (await boundsOf()).bounds.width === wanted.width)
      // Die Fensterverwaltung darf die Lage noch rücken (GNOME unter X11 schiebt
      // das Fenster unter seine Leiste): Gemerkt wird, wo das Fenster wirklich stand.
      let placed = (await boundsOf()).bounds
      await waitUntil(async () => {
        await new Promise((done) => setTimeout(done, 200))
        const now = (await boundsOf()).bounds
        const still = JSON.stringify(now) === JSON.stringify(placed)
        placed = now
        return still
      }, { timeoutMsg: 'Das Fenster kam nicht zur Ruhe.' })
      // Die Startseite hält die App offen, während das Fenster zu ist.
      startWindow = await showStartPage()
      await main((electron, name) => {
        electron.BrowserWindow.getAllWindows().find((open) => open.getTitle().includes(name)).close()
      }, projectName)
      await expectWindows(startTitle)
      await switchTo(startWindow)
      await openProject()
      expect((await boundsOf()).bounds).toEqual(placed)
      expect({ width: placed.width, height: placed.height }).toEqual({ width: wanted.width, height: wanted.height })
    } finally {
      await rm(stateFile, { force: true })
    }
  })

  test('hat ein deutsches Menü, feste Rechte und lässt nur das Kopieren zu', async () => {
    const menu = await main((electron) =>
      electron.Menu.getApplicationMenu().items.map((item) => item.label))
    // Feinschliff 15: Wörter je System, die Diagnose steht unter „Hilfe“.
    expect(menu).toEqual(process.platform === 'darwin'
      ? ['Minimap', 'Datei', 'Bearbeiten', 'Darstellung', 'Gehe zu', 'Fenster', 'Hilfe']
      : ['Datei', 'Bearbeiten', 'Ansicht', 'Gehe zu', 'Fenster', 'Hilfe'])

    const preferences = await main((electron) => {
      const { sandbox, contextIsolation, nodeIntegration } =
        electron.BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences()
      return { sandbox, contextIsolation, nodeIntegration }
    })
    expect(preferences).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false })

    expect(await inPage(() => Notification.requestPermission())).toBe('denied')

    const before = await main((electron) => electron.clipboard.readText())
    try {
      // Wie die Knöpfe „Kopieren“: nach einem echten Klick.
      await inPage(() => {
        const button = document.createElement('button')
        button.id = 'probe-kopieren'
        button.textContent = 'Probe kopieren'
        button.onclick = () => navigator.clipboard.writeText('Probe Zwischenablage').then(
          () => { button.dataset.result = 'ok' },
          (error) => { button.dataset.result = String(error) }
        )
        document.body.append(button)
      })
      await find('#probe-kopieren').click()
      await waitUntil(async () => (await find('#probe-kopieren').getAttribute('data-result')) !== null)
      expect(await find('#probe-kopieren').getAttribute('data-result')).toBe('ok')
      expect(await main((electron) => electron.clipboard.readText())).toBe('Probe Zwischenablage')
    } finally {
      await inPage(() => document.getElementById('probe-kopieren')?.remove())
      await main((electron, text) => electron.clipboard.writeText(text), before)
    }
  })

  test('schaltet ohne Neustart auf Englisch und zurück', async () => {
    /** Wählt im Menü „Ansicht → Sprache“ den Eintrag mit diesem Namen. */
    const chooseLanguage = (label) => main((electron, wanted) => {
      const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
      all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted).click()
    }, label)
    const menuLabels = () => main((electron) =>
      electron.Menu.getApplicationMenu().items.map((item) => item.label))

    const projectWindow = await openProject()
    // run.mjs nagelt Deutsch fest; das Umschalten im Menü soll hier wirken.
    await main(() => { delete process.env.MINIMAP_LANGUAGE })
    try {
      await chooseLanguage('English')
      const own = ['File', 'Edit', 'View', 'Go', 'Window', 'Help']
      expect(await menuLabels()).toEqual(process.platform === 'darwin' ? ['Minimap', ...own] : own)
      // Das offene Fenster folgt ohne Neuladen.
      await switchTo(projectWindow)
      await waitUntil(async () => (await inPage(() => document.documentElement.lang)) === 'en')
      await expect(find('[aria-label="Sessions by status"]')).toBeVisible()
      // Ein neues Fenster öffnet gleich auf Englisch.
      const known = windows()
      await main((electron) => {
        const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'File')
        file.submenu.items.find((item) => item.label === 'Home').click()
      })
      await switchToNewWindow(known, 'h1=Home')
      // Schon beim Laden, nicht erst über die Nachfrage danach: kein Aufblitzen.
      expect(await inPage(() => window.minimap.language)).toBe('en')

      await chooseLanguage('Deutsch')
      await expect(find('h1=Startseite')).toBeVisible()
      expect((await menuLabels()).at(-1)).toBe('Hilfe')
    } finally {
      await chooseLanguage('Deutsch').catch(() => undefined)
      await main(() => { process.env.MINIMAP_LANGUAGE = 'de' })
    }
  })

  test('nummeriert die Zeilen in Code und Text, aber nicht in gerendertem Markdown', async () => {
    const plain = join(project, 'zeilen.txt')
    const code = join(project, 'lang.ts')
    const markdown = join(project, 'block.md')
    const longLine = `export const lang = "${'x'.repeat(400)}"`
    await writeFile(plain, 'eins\n\ndrei\n')
    await writeFile(markdown, '# Block\n\n```ts\nconst a = 1\nconst b = 2\n```\n')
    await writeFile(code, ['// Kopf', longLine, ...Array.from({ length: 10 }, (_, i) => `const z${i} = ${i}`)].join('\n'))
    const gutter = () => find('.gutter', preview())
    try {
      await openProject()

      await explorerRow('zeilen.txt').click()
      await expect(gutter()).toHaveText('1\n2\n3', innerText)
      await expect(find('.code', preview())).toHaveText('eins\n\ndrei', innerText)
      expect((await copyWholePreview()).trim()).toBe('eins\n\ndrei')

      await explorerRow('lang.ts').click()
      await expect(coloredCode()).toBeVisible()
      await expect(gutter()).toHaveText(Array.from({ length: 12 }, (_, i) => i + 1).join('\n'), innerText)
      // Die letzte Nummer steht auf der Höhe der letzten Zeile.
      expect(await inPage(() => {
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
      const leftBefore = (await gutter().boundingBox()).x
      await inPage(() => {
        document.querySelector('[aria-label="Inhalt der Datei"]').scrollLeft = 300
      })
      expect(await inPage(() =>
        document.querySelector('[aria-label="Inhalt der Datei"]').scrollLeft)).toBeGreaterThan(0)
      expect((await gutter().boundingBox()).x).toBe(leftBefore)

      await explorerRow('block.md').click()
      await expect(find('article pre span[style*="color"]', preview())).toBeVisible()
      await expect(gutter()).not.toBeAttached()
      // Auch Code-Blöcke im gerenderten Markdown bleiben ohne Nummern.
      expect(await inPage(() => getComputedStyle(
        document.querySelector('[aria-label="Inhalt der Datei"] article .line'), '::before').content
      )).toBe('none')
      // Der Text füllt die Breite der Vorschau bis auf den Innenrand, ohne Lesebreite.
      expect(await inPage(() => {
        const body = document.querySelector('[aria-label="Inhalt der Datei"]')
        const article = body.querySelector('article')
        return { fits: article.getBoundingClientRect().width >= body.clientWidth - 2, max: getComputedStyle(article).maxWidth }
      })).toEqual({ fits: true, max: 'none' })

      await explorerRow('README.md').click()
      await expect(find('article h1', preview())).toHaveText('Nordlicht', innerText)
      await expect(gutter()).not.toBeAttached()
      await find('button=Quelltext').click()
      await expect(gutter()).toHaveText('1\n2\n3', innerText)
    } finally {
      await Promise.all([plain, code, markdown].map((file) => rm(file, { force: true })))
    }
  })

  test('führt aus Markdown und SVG nichts aus und bleibt in der App', async () => {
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
    const external = await mockMain('shell', 'openExternal')
    try {
      await external.resolveWith(undefined)
      const windowHandle = await openProject()
      const address = page().url()

      await explorerRow('Fremd.md').click()
      await expect(find('article', preview())).toContainText('<script>', innerText)
      await expect(find('article img', preview())).not.toBeAttached()
      await find('a=Dateilink', preview()).click()
      await find('a=Netzlink', preview()).click()
      await waitUntil(async () => (await external.calls()).length > 0,
        { timeoutMsg: 'Der Netzlink ging nicht an den Browser.' })
      expect(await external.calls()).toEqual([['https://example.invalid/seite']])

      // Auch ein Versuch der Seite selbst führt nicht weg.
      await inPage(() => { window.location.href = 'woanders.html' })
      // Dass nichts geschieht, lässt sich nur abwarten.
      await pause(500)
      expect(page().url()).toBe(address)
      await settleBlockedNavigation()
      // Das Fenster bleibt dabei verbunden: Die Vorschau lädt weiter neu.
      await writeFile(markdown, 'Danach noch verbunden')
      await expect(find('article', preview())).toHaveText('Danach noch verbunden', innerText)

      // Ein Selektor, der auf `.svg` endet, gälte als Bilddatei.
      await find('[role="treeitem"][title="fremd.svg"]').click()
      const image = find('img', preview())
      await expect(image).toBeVisible()
      await waitUntil(async () => (await image.evaluate((node) => node.naturalWidth)) === 40)
      // `?? null`: wdio lieferte für undefined null, Playwright liefert undefined.
      expect(await inPage(() => window.fremd ?? null)).toBe(null)
      expect(await inPage(() => performance.getEntriesByType('resource')
        .filter((entry) => entry.name.startsWith('http')).length)).toBe(0)
      expectOnlyWindows(windowHandle)
    } finally {
      await external.restore()
      await Promise.all([rm(markdown, { force: true }), rm(svg, { force: true })])
    }
  })

  test('lädt die Vorschau neu und öffnet anderes im Standardprogramm', async () => {
    const note = join(project, 'Notiz.txt')
    const binary = join(project, 'daten.pdf')
    const large = join(project, 'gross.log')
    const outside = join(project, 'draussen.txt')
    await writeFile(note, 'erste Fassung')
    await writeFile(binary, '%PDF-1.7')
    await writeFile(large, 'Zeile aus dem Protokoll\n'.repeat(60_000))
    const hasOutsideLink = await tryFileSymlink(join(process.env.MINIMAP_E2E_ROOT, 'agents.json'), outside)
    // Es startet kein Programm.
    const openPath = await mockMain('shell', 'openPath')
    try {
      await openPath.resolveWith('')
      await openProject()
      await explorerRow('Notiz.txt').click()
      await expect(find('.code', preview())).toHaveText('erste Fassung', innerText)
      await writeFile(note, 'zweite Fassung')
      await expect(find('.code', preview())).toHaveText('zweite Fassung', innerText)
      await rm(note)
      await expect(preview()).toContainText('gibt es nicht', innerText)

      await explorerRow('daten.pdf').click()
      await expect(preview()).toContainText('Keine Vorschau', innerText)
      await find('button=Im Standardprogramm öffnen').click()
      await waitUntil(async () => (await openPath.calls()).length === 1)
      expect(await openPath.calls()).toEqual([[binary]])

      await explorerRow('gross.log').click()
      await expect(find('p*=nur der Anfang')).toBeVisible()
      await expect(find('button=Im Standardprogramm öffnen')).toBeVisible()

      if (hasOutsideLink) {
        await explorerRow('draussen.txt').click()
        await expect(preview()).toContainText('außerhalb des Ordners', innerText)
        await expect(find('button=Im Standardprogramm öffnen')).not.toBeAttached()
      }
      await keys(Key.Escape)
      await expectGrid()
    } finally {
      await openPath.restore()
      await Promise.all([note, binary, large, outside].map((file) => rm(file, { force: true })))
    }
  })
  test.describe('Datei bearbeiten', () => {
    const editor = (scope = '.file-preview') => find(`${scope} [aria-label="Text der Datei"]`)
    const mark = (scope = '.file-preview') => find(`${scope} .dirty`)
    const dialog = () => find('dialog.ask-dialog')
    const choose = async (label) => {
      await expect(dialog()).toBeVisible()
      await find(`button=${label}`, dialog()).click()
      await expect(dialog()).not.toBeAttached()
    }
    const notice = () => find('.file-preview .banner[role="alert"]')
    const read = (file) => readFile(file, 'utf8')
    const isRoot = process.getuid?.() === 0
    const colored = () => find('.code span[style*="color"]', preview())

    /** Ein Eintrag im File-Menü, so wie das Kürzel ihn auslöst. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInFileMenu = (label) => main((electron, [wanted, title]) => {
      const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
      const item = file.submenu.items.find((entry) => entry.label === wanted)
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
      item.click(undefined, window)
      return [item.accelerator, item.checked]
    }, [label, projectName])
    const save = () => chooseInFileMenu('Speichern')

    /** Stellt die Schreibmarke ans Ende des Textfelds, das dabei den Fokus bekommt, und tippt. */
    // Der Parameter heißt `text`, weil `keys` die Funktion des Gerüsts ist.
    async function typeAtEnd(text, scope = '.file-preview') {
      // Eine eben geöffnete Hälfte lädt ihren Text noch: erst warten, bis das Feld da ist.
      await expect(find(`${scope} [aria-label="Text der Datei"]`)).toBeVisible()
      await inPage((selector) => {
        const field = document.querySelector(`${selector} [aria-label="Text der Datei"]`)
        field.focus()
        field.setSelectionRange(field.value.length, field.value.length)
      }, scope)
      await keys(text)
    }

    /** Beginnt, `row` zu ziehen, und bleibt über dem Rand stehen. */
    async function dragToEdge(row, side) {
      const content = await inPage(() => {
        const { x, width } = document.querySelector('.content').getBoundingClientRect()
        return { x: Math.round(x), width: Math.round(width) }
      })
      const x = side === 'left' ? content.x + 20 : content.x + content.width - 20
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
      // Wie `perform(true)`: Die Taste bleibt gedrückt, der Aufrufer lässt mit `releaseInput` los.
    }

    const waitForFile = (file, expected) => waitUntil(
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
    test.afterEach(async () => {
      await Promise.all(created.splice(0).map((file) => rm(file, { force: true })))
    })

    /** Verlässt die Vorschau und verwirft dabei alles, was noch offen ist. */
    async function leaveDiscarding() {
      await keys(Key.Escape)
      await expect(dialog()).toBeVisible()
      await find('button=Verwerfen', dialog()).click()
    }

    test.describe('Bearbeiten und Speichern', () => {
      test('ändert Text direkt in der Vorschau, zeigt ein * und speichert mit Cmd+S', async () => {
        const file = await make('bearbeiten.ts', 'const a = 1\nconst b = 2\n')
        await openProject()
        await explorerRow('bearbeiten.ts').click()
        await expect(editor()).toBeVisible()
        await expect(colored()).toBeVisible()
        await expect(mark()).not.toBeAttached()

        await typeAtEnd('// neu')
        await expect(mark()).toHaveText('*', innerText)
        // Farben und Zeilennummern bleiben beim Tippen.
        await expect(find('.gutter', preview())).toHaveText('1\n2\n3', innerText)
        await expect(find('.layer', preview())).toContainText('// neu', innerText)
        await expect(colored()).toBeVisible()
        expect(await read(file)).toBe('const a = 1\nconst b = 2\n')

        const [accelerator] = await save()
        expect(accelerator).toMatch(/\+S$/)
        await expect(mark()).not.toBeAttached()
        expect(await read(file)).toBe('const a = 1\nconst b = 2\n// neu')

        // Von Hand rückgängig gemacht, verschwindet das * ebenfalls.
        await typeAtEnd('x')
        await expect(mark()).toBeVisible()
        await keys(Key.Backspace)
        await expect(mark()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('hält die Schreibmarke beim Tippen im sichtbaren Teil und die Nummern auf Höhe der Zeilen', async () => {
        const lines = Array.from({ length: 80 }, (_, index) => `const z${index} = ${index}`)
        await make('lang-bearbeiten.ts', `${lines.join('\n')}\n`)
        await openProject()
        await explorerRow('lang-bearbeiten.ts').click()
        await expect(editor()).toBeVisible()
        await typeAtEnd(['const ende = 1', Key.Enter, 'const noch = 2'])
        await waitUntil(() => inPage(() => {
          const body = document.querySelector('[aria-label="Inhalt der Datei"]')
          return body.scrollTop > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 30
        }), { timeoutMsg: 'Die Schreibmarke ist nicht ins Bild gerückt.' })
        // Textfeld und Darstellung gleich groß: Die letzte Nummer steht neben der letzten Zeile.
        await expect(find('.gutter', preview())).toContainText('82', innerText)
        // Die Darstellung zieht nach dem Tippen einen Frame später nach: warten statt einmal messen.
        await waitUntil(() => inPage(() => {
          const field = document.querySelector('.file-preview textarea').scrollHeight
          const layer = document.querySelector('.file-preview .layer').getBoundingClientRect().height
          return Math.abs(field - layer) <= 2
        }), { timeoutMsg: 'Textfeld und Darstellung sind nicht gleich hoch.' })
        await leaveDiscarding()
        await expectGrid()
      })

      test('lässt Markdown gerendert nur lesen und im Quelltext bearbeiten, ohne Änderungen beim Umschalten zu verlieren', async () => {
        const file = await make('bearbeiten.md', '# Titel\n\nText\n')
        await openProject()
        await explorerRow('bearbeiten.md').click()
        await expect(find('article h1', preview())).toHaveText('Titel', innerText)
        await expect(editor()).not.toBeAttached()

        await find('button=Quelltext').click()
        await expect(editor()).toBeVisible()
        await typeAtEnd('mehr')
        await expect(mark()).toBeVisible()

        await find('button=Gerendert').click()
        await expect(editor()).not.toBeAttached()
        await expect(find('article', preview())).toContainText('mehr', innerText)
        await expect(mark()).toBeVisible()
        await find('button=Quelltext').click()
        await expect(editor()).toHaveValue('# Titel\n\nText\nmehr')

        await save()
        await expect(mark()).not.toBeAttached()
        expect(await read(file)).toBe('# Titel\n\nText\nmehr')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('bearbeitet nur, was die Vorschau als Text erkennt', async () => {
        await make('gross.log', 'Zeile aus dem Protokoll\n'.repeat(60_000))
        await make('daten.pdf', '%PDF-1.7')
        await openProject()
        await explorerRow('gross.log').click()
        await expect(find('p*=nur der Anfang')).toContainText('nicht bearbeiten', innerText)
        await expect(editor()).not.toBeAttached()
        await explorerRow('daten.pdf').click()
        await expect(preview()).toContainText('Keine Vorschau', innerText)
        await expect(editor()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('behält BOM, Zeilenenden und den fehlenden abschließenden Zeilenumbruch', async () => {
        const file = await make('windows.txt', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('eins\r\nzwei')]))
        await openProject()
        await explorerRow('windows.txt').click()
        await expect(editor()).toHaveValue('eins\nzwei')
        await typeAtEnd(['!', Key.Enter, 'drei'])
        await save()
        await expect(mark()).not.toBeAttached()
        const bytes = await readFile(file)
        // Das BOM als \ufeff geschrieben, damit das unsichtbare Zeichen im Quelltext nicht verloren geht.
        expect(bytes.toString('hex')).toBe(Buffer.from('\ufeffeins\r\nzwei!\r\ndrei').toString('hex'))
        await keys(Key.Escape)
        await expectGrid()
      })

      test('meldet ein gescheitertes Speichern und behält * und Text', async () => {
        test.skip(isWindows || isRoot, 'Schreibschutz greift unter Windows und als root nicht')
        const file = await make('geschuetzt.txt', 'alt')
        await chmod(file, 0o444)
        await openProject()
        await explorerRow('geschuetzt.txt').click()
        await typeAtEnd(' neu')
        await save()
        await expect(notice()).toContainText('Das Speichern ist fehlgeschlagen', innerText)
        await expect(mark()).toBeVisible()
        await expect(editor()).toHaveValue('alt neu')
        expect(await read(file)).toBe('alt')

        await chmod(file, 0o644)
        await save()
        await expect(mark()).not.toBeAttached()
        await expect(notice()).not.toBeAttached()
        expect(await read(file)).toBe('alt neu')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('schreibt nur in die aktive Hälfte', async () => {
        const left = await make('links.txt', 'links')
        const right = await make('rechts.txt', 'rechts')
        await openProject()
        await explorerRow('links.txt').click()
        await expect(editor()).toBeVisible()
        await dragToEdge(find('[role="treeitem"][title="rechts.txt"]'), 'right')
        await releaseInput()
        await expect(findAll('.file-preview')).toHaveCount(2)

        await typeAtEnd(' L', '.file-preview.at-left')
        await typeAtEnd(' R', '.file-preview.at-right')
        await expect(mark('.file-preview.at-left')).toBeVisible()
        await expect(mark('.file-preview.at-right')).toBeVisible()
        // Die rechte Hälfte ist aktiv.
        await save()
        await expect(mark('.file-preview.at-right')).not.toBeAttached()
        expect(await read(right)).toBe('rechts R')
        expect(await read(left)).toBe('links')
        await expect(mark('.file-preview.at-left')).toBeVisible()

        await typeAtEnd('!', '.file-preview.at-left')
        await save()
        await expect(mark('.file-preview.at-left')).not.toBeAttached()
        expect(await read(left)).toBe('links L!')
        await keys(Key.Escape)
        await keys(Key.Escape)
        await expectGrid()
      })

      test('macht Eingaben rückgängig, stellt sie wieder her und kopiert ohne Zeilennummern', async () => {
        await make('system.txt', 'eins\nzwei')
        await openProject()
        await explorerRow('system.txt').click()
        await typeAtEnd(' drei')
        await expect(editor()).toHaveValue('eins\nzwei drei')
        // Der Browser fasst die Eingabe in Schritten zusammen.
        await inPage(() => { for (let i = 0; i < 6; i++) document.execCommand('undo') })
        await expect(editor()).toHaveValue('eins\nzwei')
        await expect(mark()).not.toBeAttached()
        await inPage(() => { for (let i = 0; i < 6; i++) document.execCommand('redo') })
        await expect(editor()).toHaveValue('eins\nzwei drei')
        await expect(mark()).toBeVisible()

        const before = await main((electron) => electron.clipboard.readText())
        try {
          await inPage(() => {
            const field = document.querySelector('.file-preview textarea')
            field.focus()
            field.select()
            document.execCommand('copy')
          })
          const copied = await main((electron) => electron.clipboard.readText())
          expect(copied.replaceAll('\r\n', '\n')).toBe('eins\nzwei drei')
        } finally {
          await main((electron, text) => electron.clipboard.writeText(text), before)
        }
        await leaveDiscarding()
        await expectGrid()
      })
    })

    test.describe('Ungespeicherte Änderungen nicht verlieren', () => {
      test('fragt bei Esc und lässt mit „Abbrechen“ alles, wie es war', async () => {
        const file = await make('rueckfrage.txt', 'eins')
        await openProject()
        await explorerRow('rueckfrage.txt').click()
        await typeAtEnd(' zwei')
        await keys(Key.Escape)
        await expect(dialog()).toBeVisible()
        await expect(dialog()).toContainText('ungespeicherte Änderungen', innerText)
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('eins zwei')
        await expect(mark()).toBeVisible()

        // Esc im Dialog bricht ab.
        await keys(Key.Escape)
        await expect(dialog()).toBeVisible()
        await keys(Key.Escape)
        await expect(dialog()).not.toBeAttached()
        await expect(editor()).toHaveValue('eins zwei')

        // „Verwerfen“ verlässt die Datei, ohne zu schreiben.
        await keys(Key.Escape)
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

      test('fragt auch bei einer anderen Datei, und ohne Änderungen nie', async () => {
        await make('a.txt', 'a')
        await make('b.txt', 'b')
        await openProject()
        await explorerRow('a.txt').click()
        await explorerRow('b.txt').click()
        await expect(editor()).toHaveValue('b')
        await expect(dialog()).not.toBeAttached()

        await typeAtEnd('!')
        await explorerRow('a.txt').click()
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('b!')
        await explorerRow('a.txt').click()
        await choose('Verwerfen')
        await expect(editor()).toHaveValue('a')
        await keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toBeAttached()
      })

      test('fragt bei Cmd+P und beim Session-Wechsel in der Leiste', async () => {
        await make('p1.txt', 'eins')
        await make('p2.txt', 'zwei')
        await openProject()
        await explorerRow('p1.txt').click()
        await expect(editor()).toHaveValue('eins')
        await typeAtEnd('!')

        // Cmd+P: Die Datei aus der Suche öffnet sich erst nach der Rückfrage.
        const search = () => find('dialog.file-search')
        const findFile = async () => {
          await main((electron, title) => {
            const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
            const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
            file.submenu.items.find(({ label }) => label === 'Datei suchen …').click(undefined, window)
          }, projectName)
          await find('input', search()).fill('p2.txt')
          await expect(find('[role="option"][aria-selected="true"]', search())).toContainText('p2.txt', innerText)
          await keys(Key.Enter)
        }
        await findFile()
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('eins!')
        await findFile()
        await choose('Verwerfen')
        await expect(editor()).toHaveValue('zwei')

        // Session-Wechsel in der Leiste über der Vorschau.
        await typeAtEnd('?')
        const shortcut = () => find(`nav.switches .switch-shortcut[title*="${sessionTitles.review}"]`)
        await shortcut().click()
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('zwei?')
        await shortcut().click()
        await choose('Verwerfen')
        await expect(find(`h1=${sessionTitles.review}`)).toBeVisible()
        await expect(dialog()).not.toBeAttached()
      })

      test('fragt beim Schließen der Hälfte und bei „Neue Session“', async () => {
        await make('c.txt', 'c')
        await make('d.txt', 'd')
        await openProject()
        await explorerRow('c.txt').click()
        await dragToEdge(find('[role="treeitem"][title="d.txt"]'), 'right')
        await releaseInput()
        await expect(findAll('.file-preview')).toHaveCount(2)
        await typeAtEnd('!', '.file-preview.at-right')

        await find('.file-preview.at-right button[aria-label="Diese Hälfte schließen"]').click()
        await choose('Abbrechen')
        await expect(findAll('.file-preview')).toHaveCount(2)

        // Cmd+N verlässt den Hauptbereich ebenso.
        await main((electron, title) => {
          const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
          const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
          file.submenu.items.find(({ label }) => label === 'Neue Session').click(undefined, window)
        }, projectName)
        await choose('Abbrechen')
        await expect(findAll('.file-preview')).toHaveCount(2)

        await find('.file-preview.at-right button[aria-label="Diese Hälfte schließen"]').click()
        await choose('Verwerfen')
        await expect(findAll('.file-preview')).toHaveCount(1)
        await keys(Key.Escape)
        await expectGrid()
      })

      test('fragt beim Wechseln der Umgebung, bevor das alte Fenster sich schließt', async () => {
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
          await waitUntil(async () => windows().length === 2)
          await switchTo(first)
          await expect(dialog()).toBeVisible()
          await find('button=Abbrechen', dialog()).click()
          await expect(dialog()).not.toBeAttached()
          await expectWindows(projectName, 'andere-umgebung')
          await expect(editor()).toHaveValue('wechsel!')

          await switchFolder().click()
          await expect(dialog()).toBeVisible()
          // Das alte Fenster schließt sich mit der Antwort.
          await clickClosingWindow(find('button=Verwerfen', dialog()))
          await expectWindows('andere-umgebung')
        })
        expect(await read(file)).toBe('wechsel')
        await rm(folder, { recursive: true, force: true })
      })

      test('fragt beim Schließen des Fensters und beim Beenden der App', async () => {
        const file = await make('fenster.txt', 'fenster')
        await openProject()
        await explorerRow('fenster.txt').click()
        await typeAtEnd('!')
        const closeWindow = () => main((electron, title) => {
          electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title).close()
        }, projectName)

        await closeWindow()
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(editor()).toHaveValue('fenster!')

        // Cmd+Q: Die App bleibt offen.
        await main((electron) => electron.app.quit())
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(mark()).toBeVisible()

        // Unter Windows und Linux endet die App mit dem letzten Fenster.
        if (!isMac) return leaveDiscarding()
        await closeWindow()
        await expect(dialog()).toBeVisible()
        // Das Fenster schließt sich mit der Antwort.
        await clickClosingWindow(find('button=Verwerfen', dialog()))
        await expectWindows()
        expect(await read(file)).toBe('fenster')
      })
    })

    test.describe('Änderung von außen', () => {
      test('lädt ohne * still nach', async () => {
        const file = await make('still.txt', 'erste Fassung')
        await openProject()
        await explorerRow('still.txt').click()
        await expect(editor()).toHaveValue('erste Fassung')
        await writeFile(file, 'zweite Fassung')
        await expect(editor()).toHaveValue('zweite Fassung')
        await expect(notice()).not.toBeAttached()
        await expect(mark()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('behält beim stillen Nachladen Auswahl und Scrollstand', async () => {
        const text = (marker) => Array.from({ length: 120 }, (_, n) => `Zeile ${n} ${marker}`).join('\n')
        const file = await make('stand.txt', text('a'))
        await openProject()
        await explorerRow('stand.txt').click()
        await expect(editor()).toHaveValue(text('a'))
        const state = () => inPage(() => {
          const field = document.querySelector('.file-preview [aria-label="Text der Datei"]')
          const scroller = document.querySelector('.file-preview [aria-label="Inhalt der Datei"]')
          return { start: field.selectionStart, end: field.selectionEnd, top: scroller.scrollTop }
        })
        await inPage(() => {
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
        await expect(mark()).not.toBeAttached()

        // Wird der Text kürzer, bleibt die Auswahl innerhalb.
        await writeFile(file, 'kurz')
        await expect(editor()).toHaveValue('kurz')
        const after = await state()
        expect([after.start, after.end]).toEqual([4, 4])
        await keys(Key.Escape)
        await expectGrid()
      })

      test('lässt mit * die Wahl: „Meine Fassung behalten“ oder „Neu laden“', async () => {
        const file = await make('hinweis.txt', 'alt')
        await openProject()
        await explorerRow('hinweis.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'von außen')
        await expect(notice()).toContainText('Die Datei wurde außerhalb geändert.', innerText)
        await expect(editor()).toHaveValue('alt meine')

        await find('button=Meine Fassung behalten', notice()).click()
        await expect(notice()).not.toBeAttached()
        await expect(editor()).toHaveValue('alt meine')
        await expect(mark()).toBeVisible()
        // Die Wahl war eine Zustimmung: Speichern fragt nicht noch einmal.
        await save()
        await expect(mark()).not.toBeAttached()
        expect(await read(file)).toBe('alt meine')

        await typeAtEnd('!')
        await writeFile(file, 'noch einmal von außen')
        await expect(notice()).toBeVisible()
        await find('button=Neu laden', notice()).click()
        await expect(editor()).toHaveValue('noch einmal von außen')
        await expect(mark()).not.toBeAttached()
        await expect(notice()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('fragt beim Speichern nach, wenn sich die Datei geändert hat', async () => {
        const file = await make('konflikt.txt', 'alt')
        await openProject()
        await explorerRow('konflikt.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'von außen')
        await expect(notice()).toBeVisible()

        await save()
        await expect(dialog()).toBeVisible()
        await expect(dialog()).toContainText('außerhalb geändert', innerText)
        await choose('Abbrechen')
        expect(await read(file)).toBe('von außen')
        await expect(mark()).toBeVisible()

        await save()
        await choose('Überschreiben')
        await expect(mark()).not.toBeAttached()
        await expect(notice()).not.toBeAttached()
        expect(await read(file)).toBe('alt meine')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('löst durch die eigene Speicherung keinen Hinweis aus', async () => {
        const file = await make('eigen.txt', 'alt')
        await openProject()
        await explorerRow('eigen.txt').click()
        await typeAtEnd(' neu')
        await save()
        await expect(mark()).not.toBeAttached()
        // Der Wächter sieht zweimal je Sekunde nach.
        await pause(1600)
        await expect(notice()).not.toBeAttached()
        await expect(editor()).toHaveValue('alt neu')
        expect(await read(file)).toBe('alt neu')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('behält den Text, wenn die Datei verschwindet, und legt sie beim Speichern neu an', async () => {
        const file = await make('weg.txt', 'alt')
        await openProject()
        await explorerRow('weg.txt').click()
        await typeAtEnd(' meine')
        await rm(file)
        await expect(notice()).toContainText('gelöscht oder umbenannt', innerText)
        await expect(editor()).toHaveValue('alt meine')

        await save()
        await expect(mark()).not.toBeAttached()
        await expect(notice()).not.toBeAttached()
        expect(await read(file)).toBe('alt meine')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('verliert die Änderungen nicht, wenn die Datei zu groß wird', async () => {
        const file = await make('wachsend.txt', 'alt')
        await openProject()
        await explorerRow('wachsend.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'Zeile aus dem Protokoll\n'.repeat(60_000))
        await expect(notice()).toContainText('kein bearbeitbarer Text mehr', innerText)
        await expect(editor()).toHaveValue('alt meine')
        await leaveDiscarding()
        await expectGrid()
      })
    })

    test.describe('Automatisch speichern', () => {
      const settings = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')
      const toggle = () => chooseInFileMenu('Automatisch speichern')

      test.beforeAll(async () => {
        const [, checked] = await toggle()
        expect(checked).toBe(true)
      })
      test.afterAll(async () => {
        const [, checked] = await toggle()
        expect(checked).toBe(false)
      })

      test('merkt sich den Schalter in den Einstellungen der App', async () => {
        await waitUntil(async () => {
          try {
            return JSON.parse(await read(settings)).autoSave === true
          } catch {
            return false
          }
        })
      })

      test('speichert kurz nach der letzten Eingabe, und Cmd+S speichert weiter sofort', async () => {
        const file = await make('auto.txt', 'alt')
        await openProject()
        await explorerRow('auto.txt').click()
        await typeAtEnd(' neu')
        await expect(mark()).toBeVisible()
        // Während getippt wird, ändert sich die Datei nicht.
        expect(await read(file)).toBe('alt')
        await waitForFile(file, 'alt neu')
        await expect(mark()).not.toBeAttached()
        await expect(notice()).not.toBeAttached()

        await typeAtEnd('!')
        await save()
        await expect(mark()).not.toBeAttached()
        expect(await read(file)).toBe('alt neu!')
        await keys(Key.Escape)
        await expectGrid()
      })

      test('speichert beim Verlassen sofort und fragt nicht', async () => {
        const file = await make('verlassen.txt', 'alt')
        await openProject()
        await explorerRow('verlassen.txt').click()
        await typeAtEnd(' neu')
        await keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toBeAttached()
        expect(await read(file)).toBe('alt neu')
      })

      test('pausiert bei einer Änderung von außen, bis im Hinweis gewählt wurde', async () => {
        const file = await make('pause.txt', 'alt')
        await openProject()
        await explorerRow('pause.txt').click()
        await typeAtEnd(' meine')
        await writeFile(file, 'von außen')
        await expect(notice()).toBeVisible()
        await pause(2200)
        expect(await read(file)).toBe('von außen')
        await expect(mark()).toBeVisible()

        await find('button=Meine Fassung behalten', notice()).click()
        await waitForFile(file, 'alt meine')
        await expect(mark()).not.toBeAttached()
        await keys(Key.Escape)
        await expectGrid()
      })

      test('meldet ein gescheitertes Speichern und fragt dann beim Verlassen doch nach', async () => {
        test.skip(isWindows || isRoot, 'Schreibschutz greift unter Windows und als root nicht')
        const file = await make('auto-geschuetzt.txt', 'alt')
        await chmod(file, 0o444)
        await openProject()
        await explorerRow('auto-geschuetzt.txt').click()
        await typeAtEnd(' neu')
        await expect(notice()).toContainText('Das Speichern ist fehlgeschlagen', innerText)
        await expect(mark()).toBeVisible()

        await keys(Key.Escape)
        await choose('Abbrechen')
        await expect(editor()).toHaveValue('alt neu')
        await chmod(file, 0o644)
        await keys(Key.Escape)
        await expectGrid()
        await expect(dialog()).not.toBeAttached()
        expect(await read(file)).toBe('alt neu')
      })
    })
  })

  test.describe('Datei aufs Terminal ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const spaced = 'Meine Notiz (alt).md'
    // Windows lässt Steuerzeichen im Dateinamen schon beim Anlegen nicht zu.
    const hostile = isWindows ? undefined : 'boese\rrm -rf x.md'
    const hostileFolder = isWindows ? undefined : 'boeser\rordner'
    const outside = 'nach-draussen.json'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const terminal = () => find('.pane:not(.preview)')
    const tile = () => find('article.has-live')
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
    const settle = () => pause(500)

    /** Sobald es die Datei gibt, läuft das nachgebaute `attach`. */
    const attachStarted = (attachId) =>
      waitUntil(() => received(attachId).then(() => true, () => false))

    /** Ohne Abfangen von `dragover` ließe der Browser das Loslassen nicht zu. */
    const acceptsDrag = () => inPage(() => {
      const dataTransfer = new DataTransfer()
      dataTransfer.setData('application/x-minimap-file', 'x')
      const over = new DragEvent('dragover', { dataTransfer, bubbles: true, cancelable: true })
      document.querySelector('.pane:not(.preview) .host').dispatchEvent(over)
      return over.defaultPrevented
    })

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, spaced), 'alt')
      if (hostile) await writeFile(join(project, hostile), 'böse')
      if (hostileFolder) await mkdir(join(project, hostileFolder))
      hasOutsideLink = await tryFileSymlink(agentsFile, join(project, outside))
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await Promise.all([spaced, hostile, outside].filter(Boolean)
        .map((name) => rm(join(project, name), { force: true })))
      // Der Ordner ist leer: `rmdir` löscht nur so einen.
      if (hostileFolder) await rmdir(join(project, hostileFolder))
    })

    test('fügt den Pfad ins Terminal im Vollbild ein, ohne abzuschicken', async () => {
      await runInBackground('demo0003')
      await openProject()
      await expect(tile()).toBeVisible()
      await attachStarted('demo0003')

      // Auf die Kachel im Raster: nichts.
      await fileRow('README.md').dragTo(tile())
      await settle()
      expect(await received('demo0003')).toBe('')

      await tile().click()
      await expect(terminal()).toBeVisible()
      expect(await acceptsDrag()).toBe(true)
      await fileRow('README.md').dragTo(terminal())
      const first = '\x1b[200~@README.md \x1b[201~'
      await waitUntil(async () => (await received('demo0003')).includes('README'))
      expect(await received('demo0003')).toBe(first)
      // Danach lässt sich gleich weitertippen.
      expect(await inPage(() => document.activeElement.className))
        .toBe('xterm-helper-textarea')

      await fileRow(spaced).dragTo(terminal())
      await waitUntil(async () => (await received('demo0003')).includes('Notiz'))
      const both = `${first}\x1b[200~@"${spaced}" \x1b[201~`
      expect(await received('demo0003')).toBe(both)

      // Ein Ordner lässt sich ziehen und fügt seinen Pfad ein, wie eine Datei.
      await expect(fileRow('docs')).toHaveAttribute('draggable', 'true')
      await fileRow('docs').dragTo(terminal())
      const withFolder = `${both}\x1b[200~@docs \x1b[201~`
      await waitUntil(async () => (await received('demo0003')) === withFolder)

      // Verweise nach außen und gefährliche Namen lassen sich nicht ziehen.
      if (hasOutsideLink) await expect(explorerRow(outside)).toHaveAttribute('draggable', 'false')
      if (hostile) {
        const evil = explorerRow('rm -rf x.md')
        await expect(evil).toHaveAttribute('draggable', 'false')
        await evil.dragTo(terminal())
      }
      if (hostileFolder) {
        await expect(find(`[role="treeitem"][title^="boeser"]`)).toHaveAttribute('draggable', 'false')
      }

      // Fremdes beim Loslassen: Text, der etwas abschicken würde, ein
      // nachgemachter Zug aus dem Baum und eine Adresse.
      await inPage(() => {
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
      const content = await inPage(() => {
        const rect = document.querySelector('.content').getBoundingClientRect()
        return { x: rect.x, width: rect.width }
      })
      await pointer.moveTo(fileRow('docs'))
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(content.x + content.width - 20, 300)
      await pause(300)
      // Wie `perform(true)`: Die Taste bleibt gedrückt, bis `releaseInput`.
      await expect(find('[data-zone="right"]')).not.toBeAttached()
      await releaseInput()
      await settle()
      await expect(findAll('.file-preview')).toHaveCount(0)
      // Losgelassen über dem Terminal: Der Ordner landet dort wie jeder Zug aufs Terminal.
      await waitUntil(async () => (await received('demo0003')) !== withFolder)
      expect(await received('demo0003')).toBe(`${withFolder}[200~@docs [201~`)
    })

    test('fügt über „In Session einfügen“ im Rechtsklick-Menü ein', async () => {
      await runInBackground('menue003')
      await openProject()
      await expect(tile()).toBeVisible()
      await attachStarted('menue003')
      try {
        // Im Raster gibt es kein Terminal, das Eintrag und Menü bleiben sonst.
        const grid = await menuOf(fileRow('README.md'))
        expect(grid).toContainEqual([insertLabel, false])
        expect(grid.map(([label]) => label)).toContain('Pfad kopieren')

        await tile().click()
        await expect(terminal()).toBeVisible()
        await waitUntil(async () =>
          (await menuOf(fileRow('README.md'))).some(([l, enabled]) => l === insertLabel && enabled))
        await chooseInEntryMenu(insertLabel)
        const first = '\x1b[200~@README.md \x1b[201~'
        await waitUntil(async () => (await received('menue003')) === first)
        // Danach lässt sich gleich weitertippen.
        expect(await inPage(() => document.activeElement.className))
          .toBe('xterm-helper-textarea')

        // Ein Ordner geht wie beim Ziehen mit seinem Pfad.
        expect(await menuOf(fileRow('docs'))).toContainEqual([insertLabel, true])
        await chooseInEntryMenu(insertLabel)
        const both = `${first}\x1b[200~@docs \x1b[201~`
        await waitUntil(async () => (await received('menue003')) === both)

        // Verweise nach außen und gefährliche Namen: wie beim Ziehen gesperrt.
        if (hasOutsideLink) {
          expect(await menuOf(explorerRow(outside))).toContainEqual([insertLabel, false])
        }
        if (hostile) {
          expect(await menuOf(explorerRow('rm -rf x.md'))).toContainEqual([insertLabel, false])
        }

        // Eine Datei-Vorschau im Vollbild nimmt nichts an.
        await fileRow('README.md').click()
        await expect(find('.file-preview')).toBeVisible()
        expect(await menuOf(fileRow(spaced))).toContainEqual([insertLabel, false])
        await settle()
        expect(await received('menue003')).toBe(both)
      } finally {
        await restoreMenus()
      }
    })

    test('fügt über das Menü nichts ein, wenn das Terminal beim Wählen nicht mehr bedienbar ist', async () => {
      await runInBackground('kaputt05')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeVisible()
      await attachStarted('kaputt05')
      try {
        await waitUntil(async () =>
          (await menuOf(fileRow('README.md'))).some(([l, enabled]) => l === insertLabel && enabled))
        // Das Menü bleibt offen, währenddessen endet attach.
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-kaputt05'))
        await waitUntil(async () => !(await acceptsDrag()))
        await chooseInEntryMenu(insertLabel)
        await settle()
        // Es entstand keine Eingabe mehr: nichts wurde eingefügt.
        // (`present` statt `exists`: so heißt eine Funktion des Gerüsts.)
        let present = true
        await received('kaputt05').catch(() => { present = false })
        expect(present).toBe(false)
      } finally {
        await restoreMenus()
      }
    })

    test('öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog mit der Datei im Prompt (session-templates/08)', async () => {
      const newSessionLabel = 'Neue Session mit Datei…'
      await openProject()
      // Erst im Fenster der Umgebung: Ein Locator gehört zu dem Fenster, in dem er entsteht.
      const picker = find('dialog.template-picker')
      const form = find('dialog.new-session-dialog')
      try {
        // Nur Dateien: Ordner haben den Eintrag nicht.
        expect(await menuOf(fileRow('README.md'))).toContainEqual([newSessionLabel, true])
        expect((await menuOf(fileRow('docs'))).map(([label]) => label)).not.toContain(newSessionLabel)

        // „Keine Vorlage“ steht zuerst und ist gewählt: nur die Erwähnung, wie beim Ziehen.
        await menuOf(fileRow(spaced))
        await chooseInEntryMenu(newSessionLabel)
        await expect(find('h1', picker)).toHaveText('Neue Session mit Vorlage', innerText)
        await expect(picker).toContainText(`Mit der Datei ${spaced}.`, innerText)
        const names = (await findAll('.option-name', picker).allInnerTexts()).map((name) => name.trim())
        expect(names).toEqual(['Keine Vorlage', 'Grilling ohne Ticket', 'Idee zu Feature', 'Recherche ohne Ticket', 'Worktree vorbereiten'])
        await expect(find('input[type="radio"]:checked', picker)).toBeFocused()
        const mention = `@"${spaced}"`
        // Mit Leerzeichen zum Weiterschreiben.
        await expect(find('textarea', picker)).toHaveValue(`${mention} `)
        // Ohne Platzhalter am Anfang, mit {{datei}} an dessen Stelle (hinter dem Skill).
        await find('label*=Idee zu Feature', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing('Ich habe eine Idee'))
        expect((await find('textarea', picker).inputValue()).startsWith(`${mention}\n\nIch habe eine Idee`)).toBe(true)
        await find('label*=Grilling ohne Ticket', picker).click()
        await expect(find('textarea', picker)).toHaveValue(/^\/grilling @"Meine Notiz \(alt\)\.md"\n\n/)
        await keys(Key.Escape)
        await expect(picker).not.toBeAttached()
        await expect(form).not.toBeAttached()

        // „Weiter“ öffnet „Neue Session“ mit dem Prompt; Ordner und Modell bleiben wählbar.
        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu(newSessionLabel)
        await find('label*=Recherche ohne Ticket', picker).click()
        await find('button*=Weiter', picker).click()
        await expect(picker).not.toBeAttached()
        await expect(form).toBeVisible()
        await expect(find('textarea', form)).toHaveValue(/^\/research @README\.md\n\n/)
        await expect(find('.caption=Startordner', form)).toBeVisible()
        await expect(findAll('select', form).nth(0)).toBeVisible()
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()

        await menuOf(fileRow('README.md'))
        await chooseInEntryMenu(newSessionLabel)
        await find('button*=Weiter', picker).click()
        await expect(find('textarea', form)).toHaveValue('@README.md ')
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()
      } finally {
        await restoreMenus()
      }
    })

    test('nimmt bei „Neue Session mit Datei…“ alle markierten Dateien in Baumreihenfolge mit (session-templates/10)', async () => {
      const extra = 'zz-mehrfach-extra.md'
      await writeFile(join(project, extra), '# extra\n')
      const toggleKey = isMac ? Key.Meta : Key.Ctrl
      const selectedRows = () => inPage(() =>
        [...document.querySelectorAll('#environment-explorer [role="treeitem"][aria-selected="true"]')].map((item) => item.title.split('\n')[0]))
      const labels = async (row) => (await menuOf(row)).map(([label]) => label)
      // Im Baum steht die Notiz vor README.md, gewählt wird andersherum; dazu ein Ordner.
      const mentions = `@"${spaced}" @README.md`
      await openProject()
      // Erst im Fenster der Umgebung: Ein Locator gehört zu dem Fenster, in dem er entsteht.
      const picker = find('dialog.template-picker')
      const form = find('dialog.new-session-dialog')
      try {
        await expect(fileRow(extra)).toBeVisible()
        await fileRow('README.md').click()
        // Klick mit gedrückter Taste, wie ihn das System schickt.
        await fileRow(spaced).click({ modifiers: [toggleKey] })
        await fileRow('docs').click({ modifiers: [toggleKey] })
        await waitUntil(async () => (await selectedRows()).length === 3, { timeoutMsg: 'Die Mehrfachauswahl entstand nicht.' })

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
        await expect(picker).toContainText('Mit 2 Dateien.', innerText)
        await expect(picker).toContainText('Nur die Dateien im Prompt.', innerText)
        // Ohne Vorlage: alle Erwähnungen in Baumreihenfolge, mit Leerzeichen zum Weiterschreiben.
        await expect(find('textarea', picker)).toHaveValue(`${mentions} `)
        // Ohne Platzhalter am Anfang, mit {{datei}} an dessen Stelle.
        await find('label*=Idee zu Feature', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing('Ich habe eine Idee'))
        expect((await find('textarea', picker).inputValue()).startsWith(`${mentions}\n\nIch habe eine Idee`)).toBe(true)
        await find('label*=Grilling ohne Ticket', picker).click()
        await expect(find('textarea', picker)).toHaveValue(containing(`/grilling ${mentions}\n\n`))
        await find('button*=Weiter', picker).click()
        await expect(form).toBeVisible()
        expect((await find('textarea', form).inputValue()).startsWith(`/grilling ${mentions}\n\n`)).toBe(true)
        await keys(Key.Escape)
        await expect(form).not.toBeAttached()

        // Eine Datei außerhalb der Auswahl gewählt: nur sie im Prompt.
        await menuOf(fileRow(extra))
        await chooseInEntryMenu('Neue Session mit Datei…')
        await expect(picker).toContainText(`Mit der Datei ${extra}.`, innerText)
        await expect(find('textarea', picker)).toHaveValue(`@${extra} `)
        await keys(Key.Escape)
        await expect(picker).not.toBeAttached()
      } finally {
        await rm(join(project, extra), { force: true })
        await restoreMenus()
        // Ein Klick ohne Taste hebt die Auswahl auf.
        await fileRow('README.md').click()
      }
    })

    // Unter macOS fügt Cmd+V über das Menü ein, dort bleibt alles wie es war.
    ;(isWindows ? test : test.skip)('fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile', async () => {
      await runInBackground('tasten03')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeVisible()
      await attachStarted('tasten03')
      const before = await main((electron) => electron.clipboard.readText())
      try {
        await main((electron) => electron.clipboard.writeText('aus der Ablage'))
        await waitUntil(() => inPage(() => document.activeElement.className === 'xterm-helper-textarea'))
        await keys(Key.Ctrl, 'v')
        const pasted = '\x1b[200~aus der Ablage\x1b[201~'
        await waitUntil(async () => (await received('tasten03')) === pasted, {
          timeoutMsg: 'Strg+V hat den Text nicht als Eingefügtes geschickt.'
        })
        await keys(Key.Shift, Key.Enter)
        await waitUntil(async () => (await received('tasten03')) === `${pasted}\n`, {
          timeoutMsg: 'Umschalt+Enter hat keine neue Zeile geschickt.'
        })
      } finally {
        await main((electron, text) => electron.clipboard.writeText(text), before)
      }
    })

    // Wie aus dem Snipping Tool (nur Bild) und dem Explorer (Dateien), über .NET gesetzt.
    ;(isWindows ? test : test.skip)('fügt mit Strg+V Bild, Dateien und nichts Einfügbares richtig ein (T14)', async () => {
      const windowsClipboard = (script) => execFileSync('powershell', [
        '-NoProfile', '-STA', '-Command',
        `Add-Type -AssemblyName System.Windows.Forms, System.Drawing; ${script}`
      ])
      await runInBackground('tasten09')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeVisible()
      await attachStarted('tasten09')
      const before = await main((electron) => electron.clipboard.readText())
      const notice = () => find('.pane:not(.preview) .paste-notice')
      try {
        await waitUntil(() => inPage(() => document.activeElement.className === 'xterm-helper-textarea'))
        windowsClipboard('$b = New-Object System.Drawing.Bitmap 4,4; [System.Windows.Forms.Clipboard]::SetImage($b)')
        await keys(Key.Ctrl, 'v')
        await waitUntil(async () => (await received('tasten09')) === '\x1bv', {
          timeoutMsg: 'Strg+V hat bei einem Bild kein Alt+V geschickt.'
        })
        windowsClipboard([
          '$c = New-Object System.Collections.Specialized.StringCollection',
          "[void]$c.Add('C:\\Ordner mit Leerzeichen\\a.txt'); [void]$c.Add('C:\\b.txt')",
          '[System.Windows.Forms.Clipboard]::SetFileDropList($c)'
        ].join('; '))
        await keys(Key.Ctrl, 'v')
        const paths = '\x1b[200~"C:\\Ordner mit Leerzeichen\\a.txt" C:\\b.txt \x1b[201~'
        await waitUntil(async () => (await received('tasten09')) === `\x1bv${paths}`, {
          timeoutMsg: 'Strg+V hat kopierte Dateien nicht als Pfade eingefügt.'
        })
        await main((electron) => electron.clipboard.clear())
        await keys(Key.Ctrl, 'v')
        await expect(notice()).toBeVisible()
        await expect(notice()).toContainText('Nichts zum Einfügen', innerText)
        expect(await received('tasten09')).toBe(`\x1bv${paths}`)
        await notice().waitFor({ state: 'hidden', timeout: 5_000 })
      } finally {
        await main((electron, text) => electron.clipboard.writeText(text), before)
      }
    })

    // Claude Code fügt im Mausmodus bei einem gemeldeten Rechtsklick selbst ein: Das gäbe es doppelt.
    ;(isWindows ? test : test.skip)('fügt mit Rechtsklick einmal ein und meldet die rechte Taste nicht im Mausmodus (T14)', async () => {
      await runInBackground('maus09')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeVisible()
      await attachStarted('maus09')
      await waitUntil(() => inPage(() =>
        !!document.querySelector('.fullscreen:not(.hidden) .xterm.enable-mouse-events')))
      const before = await main((electron) => electron.clipboard.readText())
      try {
        await main((electron) => electron.clipboard.writeText('rechts'))
        await waitUntil(() => inPage(() => !document.querySelector('.start-steps')))
        await find('.pane:not(.preview) .host').click({ button: 'right' })
        // Bewegungen ohne Taste (SGR: Bit 32 und Taste 3, mit Umschalt usw.) darf claude sehen, Tasten nicht.
        const withoutMoves = async () => (await received('maus09'))
          // oxlint-disable-next-line no-control-regex -- Mausmeldungen sind Steuerfolgen.
          .replace(/\x1b\[<(\d+);\d+;\d+M/g, (report, code) => ((code & 35) === 35 ? '' : report))
        await waitUntil(async () => (await withoutMoves()).includes('rechts'))
        // Etwas Zeit für eine verspätete Meldung der Maus.
        await pause(300)
        expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')

        // Umschalt+Ziehen markiert „Farbe“. Danach geht die Maus weiter, wie zum Rechtsklick.
        const row = await inPage(() => {
          const rect = document.querySelector('.pane:not(.preview) .xterm-rows > div > span').getBoundingClientRect()
          return { x: Math.round(rect.left + 2), right: Math.round(rect.right - 2), y: Math.round(rect.top + rect.height / 2) }
        })
        // Früher zwei parallele Ketten (Taste und Maus); hier in zeitlicher Reihenfolge:
        // Umschalt ist von der ersten Mausbewegung bis nach dem Loslassen gedrückt.
        await holdKey(Key.Shift)
        await pointer.move(row.x, row.y)
        await pointer.down({ button: 0 })
        await pointer.move(row.right, row.y, { duration: 100 })
        await pointer.up({ button: 0 })
        await pause(10)
        await releaseKey(Key.Shift)
        await pointer.move(row.right + 40, row.y + 30, { duration: 100 })
        await pointer.move(row.right + 40, row.y + 30)
        await pointer.down({ button: 2 })
        await pointer.up({ button: 2 })
        await waitUntil(async () =>
          (await main((electron) => electron.clipboard.readText())) === 'Farbe', {
          timeoutMsg: 'Nach dem Bewegen der Maus kopierte der Rechtsklick die Markierung nicht.'
        })
        await pause(300)
        expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')
      } finally {
        await main((electron, text) => electron.clipboard.writeText(text), before)
      }
    })

    test('nimmt nach einem gescheiterten attach keine Datei an', async () => {
      await runInBackground('kaputt03')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeVisible()
      await attachStarted('kaputt03')
      // Solange es läuft, nimmt das Terminal Dateien an.
      await waitUntil(acceptsDrag)
      await rm(join(process.env.MINIMAP_E2E_ROOT, 'eingabe-kaputt03'))
      await waitUntil(async () => !(await acceptsDrag()), {
        timeoutMsg: 'Nach dem Ende von attach nimmt das Terminal noch Dateien an.'
      })
    })
  })

  test.describe('Links und Öffnen absichern (Feinschliff 18)', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) => readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    let agents

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
    })

    /** Die Mitte eines Textes im Terminal, in Koordinaten des Fensters. */
    // Lokal, verdeckt den Import `centerOf` (Element) aus dem Gerüst nur in diesem Block.
    const centerOf = (text) => inPage((wanted) => {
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
      await waitUntil(async () => {
        point = await centerOf(text)
        // Erst auf eine leere Zelle derselben Zeile: xterm meldet das Darüberfahren nur beim Wechsel der Zelle.
        await pointer.move(point.x + 300, point.y)
        await pause(50)
        await pointer.move(point.x, point.y)
        await pause(150)
        return exists(find('.link-tip'))
      }, { timeout: 10000, interval: 300 })
      return point
    }

    /** Klickt an der Stelle, in einer Folge mit der Bewegung: xterm will Drücken und Loslassen auf demselben Link. */
    const clickAt = async (point) => {
      await pointer.move(point.x, point.y)
      await pause(100)
      await pointer.down()
      await pause(50)
      await pointer.up()
    }

    test('fragt vor einem Link, dessen Text ein anderes Ziel nennt, und öffnet einen ehrlichen direkt', async () => {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), {
        sessionId: '00000000-0000-4000-8000-000000000003', id: 'link18', kind: 'background',
        status: 'idle', cwd: project, startedAt: Date.now()
      }]))
      const external = await mockMain('shell', 'openExternal')
      try {
        await external.resolveWith(undefined)
        await openProject()
        await find('article.has-live').click()
        await waitUntil(() => received('link18').then(() => true, () => false))
        await waitUntil(async () => !!(await centerOf('docs.example.com/hilfe')))

        // Über dem Link steht sein echtes Ziel.
        const hidden = await hoverAndClick('docs.example.com/hilfe')
        await expect(find('.link-tip')).toHaveText('https://evil.example.net/x', innerText)
        await clickAt(hidden)
        const question = find('dialog.link-question')
        await expect(question).toBeVisible()
        await expect(find('code.address', question)).toHaveText('https://evil.example.net/x', innerText)
        await expect(find('button.cancel', question)).toBeFocused()
        await capture('link-rueckfrage')
        // Bis „Öffnen“ geht nichts an den Browser.
        await pause(300)
        expect(await external.calls()).toEqual([])
        // Esc lehnt ab: nichts öffnet, der Fokus ist zurück im Terminal.
        await keys('Escape')
        await expect(question).not.toBeAttached()
        await expect(find('.pane:not(.preview) .xterm-helper-textarea')).toBeFocused()
        expect(await external.calls()).toEqual([])

        await clickAt(await hoverAndClick('docs.example.com/hilfe'))
        await expect(question).toBeVisible()
        await find('button.confirm', question).click()
        await waitForCalls(external, 1)
        expect(await external.calls()).toEqual([['https://evil.example.net/x']])
        await expect(question).not.toBeAttached()

        // Nennt der Text das Ziel, öffnet der Klick ohne Rückfrage.
        await clickAt(await hoverAndClick('https://example.com/gleich'))
        await waitForCalls(external, 2)
        expect((await external.calls())[1]).toEqual(['https://example.com/gleich'])
        await expect(find('dialog.link-question')).not.toBeAttached()
      } finally {
        await external.restore()
        await writeFile(agentsFile, agents)
        if (await backToGrid().isVisible()) await backToGrid().click()
      }
    })

    test('fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe', async () => {
      const script = join(project, 'start18.bat')
      await writeFile(script, '@echo off\r\necho Hallo\r\n')
      const openPath = await mockMain('shell', 'openPath')
      const showItem = await mockMain('shell', 'showItemInFolder')
      try {
        await openPath.resolveWith('')
        await withDialogs(async ({ message }) => {
          await openProject()
          // Abbrechen: nichts startet, nichts wird gezeigt.
          await message.resolveWith({ response: 2 })
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(message, 1)
          const [, options] = (await message.calls())[0]
          expect(options.message).toBe('„start18.bat“ kann ein Programm starten. Trotzdem öffnen?')
          expect(options.buttons).toEqual([showInFolder, 'Öffnen', 'Abbrechen'])
          expect(options.defaultId).toBe(0)
          expect(options.cancelId).toBe(2)
          await pause(300)
          expect(await openPath.calls()).toEqual([])
          expect(await showItem.calls()).toEqual([])

          // Die Vorgabe zeigt die Datei im Ordner, statt sie zu starten.
          await message.resolveWith({ response: 0 })
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(showItem, 1)
          expect(await openPath.calls()).toEqual([])

          // Erst „Öffnen“ startet sie.
          await message.resolveWith({ response: 1 })
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(openPath, 1)
          expect((await openPath.calls())[0][0]).toMatch(/start18\.bat$/)
        })
      } finally {
        await restoreMenus()
        await openPath.restore()
        await showItem.restore()
        await rm(script, { force: true })
      }
    })
  })

  test.describe('Datei neben das Vollbild ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const second = 'zweite-notiz.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const terminalHost = () => find('.pane:not(.preview) .host')
    const tile = () => find('article.has-live')
    const closeButtons = () => findAll('button[aria-label="Diese Hälfte schließen"]')
    const zone = (side) => find(`[data-zone="${side}"]`)
    const previews = () => findAll('.file-preview')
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
      waitUntil(() => received(attachId).then(() => true, () => false))

    /** Breite und Lage des Hauptbereichs, damit „halbiert“ messbar ist. */
    const rects = () => inPage(() => {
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
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
    }

    const release = () => releaseInput()

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, second), 'zweite')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await rm(join(project, second), { force: true })
    })

    test('fügt über das Menü nur in die aktive Hälfte ein', async () => {
      await runInBackground('geteilt8')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt8')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(previews()).toHaveCount(1)
      try {
        // Aktiv ist die Datei in der zweiten Hälfte: kein Terminal, ausgegraut.
        expect(await menuOf(fileRow(second))).toContainEqual(['In Session einfügen', false])
        // Ein Klick in die Session macht sie aktiv.
        await terminalHost().click()
        await waitUntil(async () =>
          (await menuOf(fileRow(second))).some(([l, enabled]) => l === 'In Session einfügen' && enabled))
        await chooseInEntryMenu('In Session einfügen')
        await waitUntil(async () => (await received('geteilt8')).includes(second))
        expect(await received('geteilt8')).toBe(`\x1b[200~@${second} \x1b[201~`)
      } finally {
        await restoreMenus()
      }
    })

    test('teilt beim Ziehen an den Rand und stellt das Vollbild bei Abbruch wieder her', async () => {
      await runInBackground('geteilt3')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt3')
      // Ohne Ziehen gibt es keine Randzonen.
      await expect(zone('right')).not.toBeAttached()
      const before = await rects()
      expect(before.session.width).toBe(before.content.width)

      await dragToEdge(fileRow('README.md'), 'right')
      // Schon beim Ziehen: Die Session ist halb und links, die freie Hälfte rechts das Ziel.
      await expect(zone('right')).toBeVisible()
      const now = await rects()
      expect(isHalf(now.session, now.content, 'left')).toBe(true)
      expect(await textOf(zone('right'))).toContain('Hier öffnen')
      expect(await previews().count()).toBe(0)

      // Zone verlassen: wieder Vollbild.
      await pointer.move(before.content.x + before.content.width / 4, 300)
      await waitUntil(async () => (await rects()).session.width === before.content.width)
      // Auf die linke Seite: halbiert nach rechts.
      await pointer.move(before.content.x + 20, 300)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return isHalf(session, content, 'right')
      })
      // Abbruch: außerhalb loslassen, im Baum, der nichts annimmt.
      await pointer.moveTo(find('.explorer'))
      await release()
      await waitUntil(async () => (await rects()).session.width === before.content.width)
      await expect(zone('left')).not.toBeAttached()
      expect(await previews().count()).toBe(0)
      // Auch die Eingabe des Terminals ist unberührt.
      expect(await received('geteilt3')).toBe('')
    })

    test('öffnet die Datei beim Loslassen, hält genau eine Hälfte aktiv und schreibt nur dorthin', async () => {
      await runInBackground('geteilt4')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt4')

      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(find('.file-preview')).toBeVisible()
      const split = await rects()
      expect(isHalf(split.session, split.content, 'left')).toBe(true)
      expect(isHalf(split.previews[0], split.content, 'right')).toBe(true)
      // Das Terminal hat seine Größe an die Hälfte angepasst.
      expect(split.terminal.width).toBeLessThan(split.content.width / 2)
      // Jede Hälfte hat ein ✕. Die Datei ist aktiv, nicht die Session.
      expect(await closeButtons().count()).toBe(2)
      await expect(find('.file-preview.current')).toBeAttached()
      await expect(find('.fullscreen.current')).not.toBeAttached()
      // Der Pfad wurde nicht ins Terminal eingefügt.
      expect(await received('geteilt4')).toBe('')

      // Ist schon geteilt, bewirkt das Ziehen an den Rand nichts.
      await dragToEdge(fileRow(second), 'left')
      await expect(zone('left')).not.toBeAttached()
      // Losgelassen wird im Baum, der nichts annimmt: Am linken Rand läge jetzt das
      // Terminal der Session, und ein echtes Loslassen dort fügte den Pfad ein.
      await pointer.moveTo(find('.explorer'))
      await release()
      expect(await previews().count()).toBe(1)

      // Tastatur nur an die aktive Hälfte: erst die Datei, dann die Session.
      await keys('abc')
      await pause(300)
      expect(await received('geteilt4')).toBe('')
      await terminalHost().click()
      await expect(find('.fullscreen.current')).toBeAttached()
      await keys('x')
      await waitUntil(async () => (await received('geteilt4')).includes('x'))
      expect(await received('geteilt4')).not.toContain('abc')

      // Ein Klick im Baum ersetzt nur die aktive Hälfte, hier die Session: Datei + Datei.
      await fileRow(second).click()
      await waitUntil(async () => (await previews().count()) === 2)
      await expect(find('.fullscreen:not(.hidden)')).not.toBeAttached()
    })

    test('schließt eine Hälfte mit ✕, und die andere wird wieder Vollbild', async () => {
      await runInBackground('geteilt5')
      await openProject()
      await tile().click()
      await attachStarted('geteilt5')

      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect(find('.file-preview')).toBeVisible()
      // ✕ der Datei: Die Session ist wieder Vollbild, auch das Terminal ist wieder voll.
      await closeButtons().nth(1).click()
      await waitUntil(async () => (await rects()).previews.length === 0)
      let now = await rects()
      expect(now.session.width).toBe(now.content.width)
      expect(await closeButtons().count()).toBe(0)

      // ✕ der Session: Die Datei wird Vollbild, die Session bleibt angehängt.
      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect(find('.file-preview')).toBeVisible()
      await closeButtons().nth(0).click()
      await waitUntil(async () => (await rects()).previews.length === 1)
      now = await rects()
      expect(now.previews[0].width).toBe(now.content.width)
      await backToGrid().click()
      await expect(tile()).toBeVisible()
    })

    test('verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt', async () => {
      await runInBackground('geteilt6')
      await openProject()
      await tile().click()
      await attachStarted('geteilt6')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(find('.file-preview')).toBeVisible()

      await backToGrid().click()
      await expect(tile()).toBeVisible()
      expect(await previews().count()).toBe(0)
      // Dieselbe Session öffnet sich wieder im Vollbild, ohne Teilung.
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      const now = await rects()
      expect(now.session.width).toBe(now.content.width)
      expect(await previews().count()).toBe(0)
    })

    test('verschiebt den Teiler bis höchstens 15 % und beginnt jede Teilung bei 50/50', async () => {
      const divider = () => find('[role="separator"]')
      /** Zieht den Teiler zu `share` der Breite des Hauptbereichs und lässt los. */
      async function dragDivider(share) {
        const { content } = await rects()
        await pointer.moveTo(divider())
        await pointer.down()
        await pointer.moveBy(-10, 0)
        await pointer.move(Math.round(content.x + content.width * share), 300)
        await pointer.up()
      }
      /** Die Breite im Verhältnis zum Hauptbereich, auf ein Prozent genau. */
      const share = (box, content) => Math.round((box.width / content.width) * 100)

      await runInBackground('geteilt7')
      await openProject()
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      await attachStarted('geteilt7')
      // Ohne Teilung gibt es keinen Teiler.
      await expect(divider()).not.toBeAttached()
      await dragToEdge(fileRow('README.md'), 'right')
      // Auch nicht, solange die freie Hälfte erst das Ziel ist.
      await expect(divider()).not.toBeAttached()
      await release()
      await expect(find('.file-preview')).toBeVisible()
      await expect(divider()).toBeVisible()

      // Teiler auf 30 %: Die Session links schmaler, die Datei rechts breiter.
      await dragDivider(0.3)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 30
      })
      let now = await rects()
      expect(share(now.previews[0], now.content)).toBe(70)
      expect(Math.abs(now.previews[0].x - (now.content.x + now.content.width * 0.3))).toBeLessThanOrEqual(2)
      // Das Terminal passt seine Größe an. Rahmen und Innenabstand nehmen 42px.
      await waitUntil(async () => {
        const { terminal, session } = await rects()
        return terminal.width < session.width && terminal.width > session.width - 50
      })
      // Der Teiler macht keine Hälfte aktiv, und nichts kam in der Session an.
      await expect(find('.file-preview.current')).toBeAttached()
      await expect(find('.fullscreen.current')).not.toBeAttached()
      expect(await received('geteilt7')).toBe('')
      // Hat die Session die Tastatur, behält sie sie nach dem Ziehen am Teiler.
      await terminalHost().click()
      await expect(find('.fullscreen.current')).toBeAttached()
      await dragDivider(0.4)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 40
      })
      // Eine Taste, die auf QWERTY und QWERTZ gleich liegt.
      await keys('w')
      await waitUntil(async () => (await received('geteilt7')).includes('w'), {
        timeoutMsg: 'Nach dem Ziehen am Teiler kam die Eingabe nicht in der Session an.'
      })

      // Über die Grenze hinaus: Der Teiler bleibt bei 15 % stehen, auf beiden Seiten.
      await dragDivider(0.02)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 15
      })
      expect(share((await rects()).previews[0], now.content)).toBe(85)
      await dragDivider(0.99)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 85
      })
      expect(share((await rects()).previews[0], now.content)).toBe(15)

      // Tastatursteuerung behält den Fokus am Teiler, auch neben einem Terminal.
      await inPage(() => document.querySelector('[role="separator"]').focus())
      await keys(Key.Home)
      await expect(divider()).toHaveAttribute('aria-valuenow', '15')
      await keys(Key.ArrowRight)
      await expect(divider()).toHaveAttribute('aria-valuenow', '18')
      await expect(divider()).toBeFocused()

      // Eine neue Teilung beginnt wieder bei 50/50.
      await closeButtons().nth(1).click()
      await expect(divider()).not.toBeAttached()
      await dragToEdge(fileRow('README.md'), 'left')
      await release()
      await expect(find('.file-preview')).toBeVisible()
      now = await rects()
      expect(isHalf(now.session, now.content, 'right')).toBe(true)
      expect(isHalf(now.previews[0], now.content, 'left')).toBe(true)
    })

    test('teilt auch Datei + Datei', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(find('.file-preview')).toBeVisible()
      await dragToEdge(fileRow(second), 'right')
      await release()
      await waitUntil(async () => (await previews().count()) === 2)
      const now = await rects()
      expect(isHalf(now.previews[0], now.content, 'left')).toBe(true)
      expect(isHalf(now.previews[1], now.content, 'right')).toBe(true)
      expect(await closeButtons().count()).toBe(2)
    })
  })

  test.describe('Mit der Tastatur durch die App (Feinschliff 13)', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const tile = () => find('article.has-live')
    const terminalFocused = () => waitUntil(() =>
      inPage(() => document.activeElement?.className === 'xterm-helper-textarea'),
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
      waitUntil(() => received(attachId).then(() => true, () => false))

    /**
     * Ein echter Tastendruck im Fenster der Umgebung, wie von der Tastatur: Er
     * geht erst an die Seite und nur, wenn sie ihn nicht abfängt, ans Menü.
     */
    const press = (keyCode, modifiers) => main((electron, [title, keyCode, modifiers]) => {
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
      window.focus()
      window.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers })
      window.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers })
    }, [projectName, keyCode, modifiers])
    const ctrlShift = ['control', 'shift']

    async function backToTerminal() {
      if (await find('h1=Sessions').isVisible()) await tile().click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await find('.pane:not(.preview) .host').click()
      await terminalFocused()
    }

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
    })

    // Unter macOS gilt Cmd, das xterm.js nicht anfasst; echte Tasten erreichen
    // das Menü von macOS im Test nicht. Die Werte prüft dort `menu-template.test.ts`.
    ;(isWindows ? test : test.skip)('führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt', async () => {
      await runInBackground('kuerzel13')
      await openProject()
      await tile().click()
      await attachStarted('kuerzel13')
      await backToTerminal()
      const before = await received('kuerzel13')
      await withDialogs(async ({ choose }) => {
        // Strg+Umschalt+G: zurück ins Raster.
        await press('G', ctrlShift)
        await expect(find('h1=Sessions')).toBeVisible()
        await expect(find('.pane:not(.preview) .host')).not.toBeVisible()

        // Strg+Umschalt+S: die Liste oben auf, der Fokus darin.
        await backToTerminal()
        await press('S', ctrlShift)
        await expect(find('.switch-panel')).toBeVisible()
        await waitUntil(() => inPage(() => !!document.activeElement?.closest('.switch-panel')),
          { timeoutMsg: 'Der Fokus steht nicht in der Liste.' })
        await keys(Key.Escape)
        await expect(find('.switch-panel')).not.toBeVisible()

        // Strg+Umschalt+D: das Popup „Session daneben öffnen“.
        await backToTerminal()
        await press('D', ctrlShift)
        await expect(find('h2=Session daneben öffnen')).toBeVisible()
        await keys(Key.Escape)
        await expect(find('h2=Session daneben öffnen')).not.toBeAttached()

        // Strg+Umschalt+O: die Ordnerauswahl (Strg+O allein bleibt bei claude).
        await backToTerminal()
        await press('O', ctrlShift)
        await waitForCalls(choose, 1)

        // Strg+Umschalt+A: die Session, die dich braucht.
        await backToTerminal()
        await press('A', ctrlShift)
        await expect(find('h1.title')).toContainText(sessionTitles.review, innerText)
      })
      // Nichts davon kam als Zeichen bei claude an.
      await pause(300)
      expect(await received('kuerzel13')).toBe(before)

      // Gegenprobe: Strg+O ohne Umschalt geht weiter an claude (^O).
      await press('G', ctrlShift)
      await expect(find('h1=Sessions')).toBeVisible()
      await backToTerminal()
      await press('O', ['control'])
      await waitUntil(async () => (await received('kuerzel13')) === `${before}\x0f`,
        { timeoutMsg: 'Strg+O kam nicht bei claude an.' })
    })

    test('öffnet eine Datei über „Daneben öffnen“ im Kontextmenü in der zweiten Hälfte', async () => {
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
        await expect(findAll('.file-preview')).toHaveCount(1)
        await expect(find('.pane:not(.preview) .host')).toBeVisible()
        const { content, preview } = await inPage(() => {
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
        const folder = await menuOf(find('[role="treeitem"][aria-expanded]'))
        expect(folder).toContainEqual(['Daneben öffnen', false])

        // Dasselbe Menü über ⋯ in der Kopfzeile der Vorschau.
        await find('.file-preview button[aria-label="Weitere Aktionen für die Datei"]').click()
        await waitUntil(() => main(() => !!globalThis.minimapMenu))
        const header = await main(() =>
          globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled]))
        expect(header.map(([label]) => label)).toEqual(['In Session einfügen', 'Daneben öffnen', 'Im Standardprogramm öffnen',
          showInFolder, 'Pfad kopieren', '', 'Löschen …'])
        expect(header).toContainEqual(['Daneben öffnen', false])
      } finally {
        await restoreMenus()
        await find('.context-top button.back').click()
      }
    })

    test('zeigt die Kürzel in den Tooltips', async () => {
      await runInBackground('tooltip13')
      await openProject()
      const mod = isMac ? 'Cmd' : 'Ctrl'
      await expect(find('.new-session')).toHaveAttribute('title',
        `Klick oder ${mod}+N startet sofort, Alt+Klick oder ${mod}+Shift+N öffnet die Optionen`)
      await expect(find('button.switch-folder')).toHaveAttribute('title',
        `Ordner wechseln (${isMac ? 'Cmd+O' : 'Ctrl+Shift+O'})`)
      await tile().click()
      await expect(find('.context-top button.back')).toHaveAttribute('title', `Zurück zu den Sessions (${mod}+Shift+G)`)
      await expect(find('.switch-trigger')).toHaveAttribute('title', `Session wechseln (${mod}+Shift+S)`)
      await expect(find('button[aria-label="Daneben"]')).toHaveAttribute('title', containing(`(${mod}+Shift+D)`))
      await find('.context-top button.back').click()

      // Auf Englisch dieselben Kürzel.
      const chooseLanguage = (label) => main((electron, wanted) => {
        const all = (items) => items.flatMap((item) => [item, ...(item.submenu ? all(item.submenu.items) : [])])
        all(electron.Menu.getApplicationMenu().items).find((item) => item.type === 'radio' && item.label === wanted).click()
      }, label)
      const fixed = await main(() => process.env.MINIMAP_LANGUAGE)
      await main(() => { delete process.env.MINIMAP_LANGUAGE })
      try {
        await chooseLanguage('English')
        await expect(find('.new-session')).toHaveAttribute('title',
          `Click or press ${mod}+N to start right away. Alt+click or ${mod}+Shift+N opens the options.`)
        await tile().click()
        await expect(find('.context-top button.back')).toHaveAttribute('title', `Back to sessions (${mod}+Shift+G)`)
        await find('.context-top button.back').click()
      } finally {
        await chooseLanguage('Deutsch')
        await main((_electron, value) => { process.env.MINIMAP_LANGUAGE = value }, fixed)
      }
    })
  })
  test.describe('Session aus dem Raster-Popup daneben ziehen', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const card = (number) => find(`[data-session="${idOf(number)}"]`)
    const popup = () => find('[role="dialog"][aria-label="Session daneben öffnen"]')
    const pickerButtons = () => findAll('button.split-session')
    const secondHalf = () => find('.second-half')
    const zone = (side) => find(`[data-zone="${side}"]`)
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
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
      waitUntil(() => received(attachId).then(() => true, () => false))

    const rects = () => inPage(() => {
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
      await pointer.moveTo(card(number))
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
    }

    const release = () => releaseInput()

    async function openFirst() {
      await runInBackground()
      await openProject()
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await attachStarted('popup03')
    }

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
    })

    test('öffnet das Popup über den Knopf; Esc und Klick daneben schließen es', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await expect(popup()).toBeVisible()
      await keys(Key.Escape)
      await expect(popup()).not.toBeAttached()
      // Esc ging nicht an die Session.
      expect(await received('popup03')).toBe('')

      await pickerButtons().nth(0).click()
      await expect(popup()).toBeVisible()
      await inPage(() => document.querySelector('.backdrop').click())
      await expect(popup()).not.toBeAttached()
    })

    test('graut die offene Session aus und lässt sie nicht ziehen', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await expect(card(3)).toHaveAttribute('aria-disabled', 'true')
      await expect(card(3)).toHaveAttribute('draggable', 'false')
      await expect(card(1)).toHaveAttribute('aria-disabled', 'false')

      await dragCardToEdge(3, 'right')
      await expect(zone('right')).not.toBeAttached()
      const now = await rects()
      expect(now.first.width).toBe(now.content.width)
      await release()
      await expect(secondHalf()).not.toBeAttached()
      await keys(Key.Escape)
    })

    test('teilt zwei Sessions und aktiviert über den Session-Wechsel die andere Hälfte', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(1, 'right')
      // Das Popup ist weg, die offene Ansicht schon halbiert und die freie Hälfte das Ziel.
      await expect(popup()).not.toBeVisible()
      await expect(zone('right')).toBeVisible()
      const hovering = await rects()
      expect(isHalf(hovering.first, hovering.content, 'left')).toBe(true)
      await release()

      await expect(secondHalf()).toBeVisible()
      await expect(popup()).not.toBeAttached()
      await attachStarted('popup01')
      const split = await rects()
      expect(isHalf(split.first, split.content, 'left')).toBe(true)
      expect(isHalf(split.second, split.content, 'right')).toBe(true)
      // Der Knopf ist in beiden Kopfzeilen ausgegraut, bleibt aber erreichbar und nennt den Grund (U25).
      const buttons = pickerButtons()
      await expect(buttons).toHaveCount(2)
      for (const button of await buttons.all()) {
        await expect(button).toHaveAttribute('aria-disabled', 'true')
        const reason = await button.evaluate((element) =>
          document.getElementById(element.getAttribute('aria-describedby'))?.textContent ?? '')
        expect(reason).toBe('Es sind bereits zwei Hälften geöffnet.')
      }

      // Die neue Hälfte ist aktiv.
      await expect(find('.second-half.current')).toBeAttached()
      await keys('x')
      await waitUntil(async () => (await received('popup01')).includes('x'))
      expect(await received('popup03')).toBe('')
      // Die bereits daneben geöffnete Session bleibt in ihrer Hälfte.
      await switchTrigger().click()
      const otherHalf = find('button*=Nebenan geöffnet', switchPanel())
      await expect(otherHalf).toContainText(sessionTitles.finished, innerText)
      await otherHalf.click()
      await expect(find('.fullscreen.current:not(.second-half)')).toBeAttached()
      await expect(secondHalf()).toBeVisible()
      await expect(switchPanel()).not.toBeVisible()
      expect(await rects()).toEqual(split)
      await keys('k')
      await waitUntil(async () => (await received('popup03')).includes('k'))
      expect(await received('popup01')).not.toContain('k')

      // ✕ der zweiten Hälfte: Die erste ist wieder Vollbild, die andere bleibt angehängt.
      await findAll('button[aria-label="Diese Hälfte schließen"]').nth(1).click()
      await expect(secondHalf()).not.toBeAttached()
      const whole = await rects()
      expect(whole.first.width).toBe(whole.content.width)
      await backToGrid().click()
      await expect(find('.live', tileOf(sessionTitles.review))).toBeAttached()
    })

    test('teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht', async () => {
      await runInBackground()
      await openProject()
      await fileRow('README.md').click()
      await expect(find('.file-preview')).toBeVisible()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(3, 'left')
      await release()
      await expect(secondHalf()).toBeVisible()
      await attachStarted('popup03')
      let now = await rects()
      expect(isHalf(now.preview, now.content, 'right')).toBe(true)
      expect(isHalf(now.second, now.content, 'left')).toBe(true)
      await backToGrid().click()

      // Session 2 läuft in einem fremden Terminal: Leseansicht.
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(2, 'right')
      await release()
      await expect(find('.reading')).toBeVisible()
      now = await rects()
      expect(isHalf(now.reading, now.content, 'right')).toBe(true)
      expect(isHalf(now.first, now.content, 'left')).toBe(true)
    })
  })

  test.describe('Herkunft', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const transcriptOf = (number) =>
      join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${idOf(number)}.jsonl`)
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const originals = new Map()

    /** Schreibt den `entrypoint` in jede Nachricht des Transkripts, wie Claude Code es tut. */
    async function startedFrom(number, entrypoint) {
      const lines = originals.get(number).trimEnd().split('\n').map((line) => {
        const entry = JSON.parse(line)
        return entry.type === 'user' || entry.type === 'assistant' ? { ...entry, entrypoint } : entry
      })
      await writeFile(transcriptOf(number), `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
    }

    test.beforeAll(async () => {
      for (const number of [1, 2, 3]) originals.set(number, await readFile(transcriptOf(number), 'utf8'))
      originals.set('agents', await readFile(agentsFile, 'utf8'))
    })

    test.afterEach(async () => {
      for (const number of [1, 2, 3]) await writeFile(transcriptOf(number), originals.get(number))
      await writeFile(agentsFile, originals.get('agents'))
    })

    test('zeigt ohne Herkunft im Transkript nichts auf der Kachel, in der Kopfzeile „–“ und „Herkunft unbekannt.“ (sessions/40)', async () => {
      const background = { sessionId: idOf(3), id: 'origin03u', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(originals.get('agents')), background]))
      await openProject()
      // Die Kachel zeigt die Herkunft nur, wenn sie bekannt ist; die Fußzeile bleibt.
      await expect(tileOf(sessionTitles.review)).toBeVisible()
      await expect(find('.location', tileOf(sessionTitles.review))).not.toBeAttached()
      await expect(find('.location', tileOf(sessionTitles.finished))).not.toBeAttached()
      await expect(find('.tile-meta', tileOf(sessionTitles.finished))).toBeAttached()
      // Kopfzeile im Vollbild: weiter „–“ mit Tooltip.
      await tileOf(sessionTitles.finished).click()
      const origin = find('span[title="Herkunft unbekannt."]', find('header.bar .facts'))
      await expect(origin).toBeVisible()
      await expect(origin).toHaveText('–', innerText)
    })

    test('zeigt die Herkunft in Kachel, Kopfzeile, Session-Auswahl und Umschalter', async () => {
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
      const tile = (title) => find('.location', tileOf(title))
      await expect(tile(sessionTitles.review)).toHaveText('App', innerText)
      await expect(tile(sessionTitles.review)).toHaveAttribute('title',
        'Herkunft: in der Claude-Desktop-App gestartet.')
      await expect(tile(sessionTitles.active)).toHaveText('VS Code', innerText)
      await expect(tile(sessionTitles.active)).toHaveAttribute('title',
        'Herkunft: in der VS-Code-Erweiterung gestartet.')
      await expect(tile(sessionTitles.finished)).toHaveText('CLI', innerText)
      await expect(tile(sessionTitles.finished)).toHaveAttribute('title', 'Herkunft: im Terminal gestartet.')
      const icons = await inPage((titles) => titles.map((title) => {
        const card = [...document.querySelectorAll('article')]
          .find((article) => article.querySelector('h2')?.textContent.trim() === title)
        return card?.querySelector('.location svg path')?.getAttribute('d')
      }), [sessionTitles.review, sessionTitles.active, sessionTitles.finished])
      expect(new Set(icons).size).toBe(3)
      expect(icons.every(Boolean)).toBe(true)

      // Kopfzeile im Vollbild.
      await tileOf(sessionTitles.finished).click()
      const facts = find('header.bar .facts')
      await expect(facts).toBeVisible()
      const origin = find('span[title^="Herkunft"]', facts)
      await expect(origin).toHaveText('CLI', innerText)
      await expect(origin).toHaveAttribute('title', 'Herkunft: im Terminal gestartet.')

      // Umschalter: neben dem Modell. Die wartende Session zeigt dort ihre letzte Nachricht.
      await switchTrigger().click()
      const activeRow = find(`.switch-row[data-session-id="${idOf(2)}"] .row-detail`, switchPanel())
      await expect(activeRow).toHaveText('VS Code · claude-sonnet-5-5', innerText)
      await keys(Key.Escape)
      await expect(switchPanel()).not.toBeVisible()

      // Session-Auswahl für die zweite Hälfte.
      await findAll('button.split-session').nth(0).click()
      const popup = find('[role="dialog"][aria-label="Session daneben öffnen"]')
      await expect(popup).toBeVisible()
      const factsOf = (number) => find(`[data-session="${idOf(number)}"] .facts`, popup)
      await expect(factsOf(1)).toContainText('App', innerText)
      await expect(factsOf(2)).toContainText('VS Code', innerText)
      await keys(Key.Escape)
      await expect(popup).not.toBeVisible()
    })
  })

  test.describe('Subagents', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const projectFolder = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
    const folder = join(projectFolder, sessionId, 'subagents')
    const transcript = join(projectFolder, `${sessionId}.jsonl`)
    const hostile = '<img src=x onerror="document.title=1">'
    const tile = () => find(`//article[.//h2[normalize-space(.)="${sessionTitles.finished}"]]`)
    const tileList = () => find('.subagents', tile())
    const fullscreenRow = () => find('.subagents.row')
    const header = () => find('header.bar')
    let agents
    let original

    const writeMeta = (id, meta) =>
      writeFile(join(folder, `agent-${id}.meta.json`), JSON.stringify(meta))

    /** Jede Zeile als „Name | Status | Farbe | Schrift“. */
    const lines = (selector) => inPage((wanted) =>
      Array.from(document.querySelectorAll(`${wanted} li`), (li) => {
        const state = li.querySelector('.state')
        const { color, fontStyle } = getComputedStyle(state)
        return [li.querySelector('.name').textContent, state.textContent.trim(), color, fontStyle]
          .join(' | ')
      }), selector)

    const waitForText = (element, text) =>
      expect(element()).toContainText(text, innerText)

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      original = await readFile(transcript, 'utf8')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await writeFile(transcript, original)
      await rm(join(projectFolder, sessionId), { recursive: true, force: true })
    })

    test('zeigt Name und Status in Kachel und Vollbild, live', async () => {
      // Beendete Sessions haben keine Kachel: Die Session läuft im Hintergrund.
      const running = { sessionId, id: 'demo0031', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), running]))
      await openProject()
      // Ohne Subagents zeigt die Kachel keine Liste, auch kein „keine Subagents“ (sessions/40).
      await expect(tile()).toBeVisible()
      await expect(tileList()).not.toBeAttached()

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
      await expect(find('img', tile())).not.toBeAttached()

      // Gegenprobe: Das Eltern-Transkript nennt das Ende, meta.json nicht.
      await appendFile(transcript, `${JSON.stringify({
        type: 'queue-operation',
        operation: 'enqueue',
        timestamp: new Date().toISOString(),
        content: '<task-notification>\n<task-id>a1</task-id>\n<status>killed</status>\n' +
          '<summary>x</summary>\n</task-notification>'
      })}\n`)
      // Wie `getText()`: fehlt das Element, wirft es und die Bedingung gilt als nicht erfüllt (kurzes Timeout statt Warten).
      await waitUntil(async () => !(await tileList().innerText({ timeout: 1000 })).includes('läuft'))
    })

    test('verändert mit vielen Subagents weder Terminal noch seine Größe', async () => {
      await rm(folder, { recursive: true, force: true })
      await mkdir(folder, { recursive: true })
      await writeFile(transcript, original)
      const agent = { sessionId, id: 'demo0032', kind: 'background', status: 'busy',
        cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
      await openProject()
      await expect(find('.live .xterm-screen', tile())).toBeAttached()
      await expect(tileList()).not.toBeAttached()

      /** Das Terminal der Kachel: seine Größe und ob es noch dasselbe Element ist. */
      const terminalState = () => inPage(() => {
        const host = document.querySelector('.pane .host')
        const screen = host.querySelector('.xterm-screen')
        const same = !!screen.minimapSeen
        screen.minimapSeen = true
        return { host: [host.offsetWidth, host.offsetHeight],
          screen: [screen.offsetWidth, screen.offsetHeight], same }
      })
      const liveHeight = () => inPage(() =>
        document.querySelector('article.has-live .live').offsetHeight)
      await pause(500)
      const before = await terminalState()
      const roomBefore = await liveHeight()

      await Promise.all(Array.from({ length: 30 }, (_, n) => writeMeta(`b${n}`,
        { agentType: 'general-purpose', description: `Aufgabe ${n} ${'lang '.repeat(40)}`,
          ...(n === 29 ? {} : { finished: true }) })))
      await waitUntil(async () => (await lines('article.has-live')).length === 30)
      // Die laufenden stehen oben.
      expect((await lines('article.has-live'))[0]).toContain('| läuft | rgb(162, 191, 255)')
      expect(await terminalState()).toEqual({ ...before, same: true })
      // Die Liste ist begrenzt, dem Terminal bleibt Platz.
      expect(roomBefore - await liveHeight()).toBeLessThanOrEqual(48)
      expect(await liveHeight()).toBeGreaterThan(80)
      const overflow = await inPage(() => {
        const card = document.querySelector('article.has-live')
        // Die Fußzeile mit Herkunft und Subagents. Ohne bekannte Herkunft fehlt `.location`.
        const footer = card.querySelector('.tile-meta').getBoundingClientRect()
        return footer.bottom - card.getBoundingClientRect().bottom
      })
      expect(overflow).toBeLessThanOrEqual(0)

      await find('.live', tile()).click()
      // Keine eigene Zeile (L4, U5): Die Subagents stehen in der Kopfzeile, Namen im Tooltip.
      await waitForText(header, '30 Subagents')
      await expect(fullscreenRow()).not.toBeAttached()
      const listed = await find('.subagent-count', header()).getAttribute('title')
      expect(listed.split('\n')).toHaveLength(30)
      expect(listed.split('\n')[0]).toMatch(/^general-purpose · Aufgabe 29 .* · läuft$/)
      expect(await terminalState()).toEqual({ ...before, same: true })
      const layout = await inPage(() => {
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
      await expect(header()).not.toContainText('Subagent', innerText)
      await expect(find('.fullscreen:not(.hidden) .subagents')).not.toBeAttached()
      expect(await terminalState()).toEqual({ ...before, same: true })
    })
  })

  test.describe('Datei suchen', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const search = () => find('dialog.file-search')
    const field = () => find('input', search())
    const hits = () => findAll('[role="option"]', search())
    const firstHit = () => find('[role="option"][aria-selected="true"]', search())

    /** „Datei suchen“ im Menü. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInMenu = () => main((electron, title) => {
      const file = electron.Menu.getApplicationMenu().items.find((item) => item.label === 'Datei')
      const item = file.submenu.items.find(({ label }) => label === 'Datei suchen …')
      const window = electron.BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\(\d+\) /, '').replace(/ – Minimap$/, '') === title)
      item.click(undefined, window)
      return item.accelerator
    }, projectName)

    /** Die markierte Zeile des Baums, wenn sie ganz im sichtbaren Teil liegt. */
    const markedRowInView = () => inPage(() => {
      const row = document.querySelector('[role="treeitem"][aria-selected="true"]')
      if (!row) return undefined
      const view = row.closest('[role="tree"]').parentElement.parentElement.getBoundingClientRect()
      const { top, bottom } = row.getBoundingClientRect()
      return top >= view.top && bottom <= view.bottom ? row.title : undefined
    })

    const waitForMarkedRow = (path) =>
      waitUntil(async () => (await markedRowInView()) === path, {
        timeoutMsg: `„${path}“ ist im Baum nicht markiert zu sehen.`
      })

    // Die Dateien bleiben liegen. Der Testordner verschwindet nach dem Lauf.
    test.beforeAll(async () => {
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

    test('zeigt einen Namen aus dem Projekt vor demselben aus node_modules (Feinschliff 13)', async () => {
      // Länger als der Pfad in node_modules: Ohne Rangfolge stünde dieser vorn.
      const deep = join(project, 'tief', 'tiefer', 'am-tiefsten')
      await mkdir(deep, { recursive: true })
      await writeFile(join(deep, 'tief-im-paket.js'), '')
      try {
        await openProject()
        await find('button[aria-label="Datei suchen"]').click()
        await field().fill('tief-im-paket')
        await waitUntil(async () => (await hits().count()) === 2, { timeoutMsg: 'Es sind nicht zwei Treffer.' })
        const texts = (await hits().allInnerTexts()).map((text) => text.trim())
        expect(texts[0]).toContain('tief/tiefer/am-tiefsten')
        expect(texts[1]).toContain('node_modules/paket')
        await keys(Key.Escape)
      } finally {
        await rm(join(project, 'tief'), { recursive: true, force: true })
      }
    })

    test('öffnet mit der Lupe, zeigt bei Enter die Datei und scrollt im Baum zu ihr', async () => {
      await openProject()
      await find('button[aria-label="Datei suchen"]').click()
      await expect(field()).toBeFocused()
      await field().fill('zulziel')
      await expect(firstHit()).toHaveText('zuletzt-ziel.txt', innerText)
      await keys(Key.Enter)
      await expect(search()).not.toBeAttached()
      await expect(find('header .path')).toHaveText('viele/zuletzt-ziel.txt', innerText)
      await waitForMarkedRow('viele/zuletzt-ziel.txt')
    })

    test('graut einen versteckten Ordner und die Einträge darin aus', async () => {
      await openProject()
      await expect(explorerRow('.git')).toBeVisible()
      await explorerRow('.git').click()
      await expect(explorerRow('HEAD')).toBeVisible()
      const hiddenHint = 'Versteckt: Der Name oder ein Ordner darüber beginnt mit einem Punkt.'
      expect(await inPage(() => {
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
      await expect(find('[role="tree"]')).toBeFocused()
      await keys(Key.ArrowRight)
      await keys(Key.Enter)
      await expect(find('header .path')).toHaveText('.git/HEAD', innerText)
      await find('button[aria-label="Alle zuklappen"]').click()
      await expect(explorerRow('HEAD')).not.toBeAttached()
    })

    test('findet auch in .git und node_modules und zeigt den Pfad nur bei gleichen Namen', async () => {
      await openProject()
      // Electron zeigt es je System als Strg+P bzw. ⌘P.
      expect(await chooseInMenu()).toBe(isMac ? 'Command+P' : 'Control+P')
      // Die Oberfläche schreibt es selbst so wie das Menü.
      expect(await inPage(() => document.querySelector('.search-trigger kbd')?.textContent))
        .toBe(isMac ? 'Cmd+P' : 'Ctrl+P')
      await field().fill('tiefimpaket')
      await expect(firstHit()).toHaveText('tief-im-paket.js', innerText)
      await field().fill('HEAD')
      await expect(firstHit()).toHaveText('HEAD', innerText)
      await field().fill('readme')
      await expect(hits()).toHaveCount(2)
      const texts = []
      for (const hit of await hits().all()) texts.push((await textOf(hit)).replace(/\s+/g, ' '))
      expect(texts).toEqual(['README.md ./', 'README.md viele/unter'])
      // Pfeil und Enter wählen den zweiten Treffer.
      await keys(Key.ArrowDown)
      await keys(Key.Enter)
      await expect(find('header .path')).toHaveText('viele/unter/README.md', innerText)
      await waitForMarkedRow('viele/unter/README.md')
      // Der Inhalt der Dateien zählt nicht.
      await chooseInMenu()
      await field().fill('Beispielprojekt')
      await expect(search()).toContainText('Keine Datei passt.', innerText)
    })

    test('schließt mit Esc nur die Suche', async () => {
      await openProject()
      await explorerRow('README.md').click()
      await expect(find('h1=README.md')).toBeVisible()
      await chooseInMenu()
      await expect(field()).toBeFocused()
      // Der Hinweis nennt auch Esc (dateien/23).
      await expect(find('.search-footer', search())).toContainText('Esc schließen', innerText)
      // Auch ein Klick auf den Hinweis nimmt dem Feld nicht den Fokus.
      await find('.search-footer', search()).click()
      await expect(field()).toBeFocused()
      await keys(Key.Escape)
      await expect(search()).not.toBeAttached()
      await expect(find('h1=README.md')).toBeVisible()
      await keys(Key.Escape)
      await expect(find('h1=README.md')).not.toBeAttached()
    })

    test('öffnet sich nicht über einem Dialog', async () => {
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      await expect(find('dialog[open] h1')).toHaveText('Neue Session', innerText)
      await chooseInMenu()
      // Dass nichts geschieht, lässt sich nur abwarten.
      await pause(500)
      await expect(search()).not.toBeAttached()
      await keys(Key.Escape)
    })

    test('hält die Markierung in der Trefferliste sichtbar', async () => {
      const selectedInView = () => inPage(() => {
        const view = document.querySelector('dialog.file-search .results').getBoundingClientRect()
        const { top, bottom } = document
          .querySelector('dialog.file-search [aria-selected="true"]').getBoundingClientRect()
        return top >= view.top - 1 && bottom <= view.bottom + 1
      })
      await openProject()
      await chooseInMenu()
      await field().fill('eintrag')
      await expect(firstHit()).toHaveText('eintrag-0.txt', innerText)
      // Einmal nach oben ist der letzte Treffer.
      await keys(Key.ArrowUp)
      await waitUntil(selectedInView)
      // Eine neue Eingabe markiert wieder den ersten.
      await keys('.')
      await expect(firstHit()).toHaveText('eintrag-0.txt', innerText)
      await waitUntil(selectedInView)
      await keys(Key.Escape)
    })

    test('liegt über dem Terminal, das Esc erst nach dem Schließen wieder bekommt', async () => {
      const agents = await readFile(agentsFile, 'utf8')
      const received = () => readFile(join(root, 'eingabe-demo0035'), 'utf8')
      const focusedClass = () => inPage(() => document.activeElement.className)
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
        await expect(find('article.has-live')).toBeVisible()
        await waitUntil(() => received().then(() => true, () => false))
        await find('article.has-live').click()
        await waitUntil(async () => (await focusedClass()) === 'xterm-helper-textarea')

        await chooseInMenu()
        await expect(field()).toBeFocused()
        await keys('nav')
        await expect(firstHit()).toHaveText('navigation.ts', innerText)
        await keys(Key.Escape)
        await expect(search()).not.toBeAttached()
        await waitUntil(async () => (await focusedClass()) === 'xterm-helper-textarea')
        await pause(300)
        expect(await received()).toBe('')

        await keys(Key.Escape)
        await waitUntil(async () => (await received()) !== '')
        expect(await received()).toBe('\x1b')
        await expect(find('.pane:not(.preview)')).toBeVisible()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })
  })

  test.describe('Umbenennen', () => {
    const root = process.env.MINIMAP_E2E_ROOT
    const agentsFile = join(root, 'agents.json')
    const sessionId = '00000000-0000-4000-8000-000000000003'
    const transcript = join(root, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'),
      `${sessionId}.jsonl`)
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const pencilOf = (title) => find('.rename', tileOf(title))
    const nameField = () => find('.rename-dialog input')
    const received = () => readFile(join(root, 'eingabe-umbenennen'), 'utf8')
    let agents
    let history

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      history = await readFile(transcript, 'utf8')
    })

    test.afterEach(async () => {
      await writeFile(agentsFile, agents)
      await writeFile(transcript, history)
    })

    async function enterName(name) {
      await expect(nameField()).toBeFocused()
      // Der alte Titel ist markiert. Tippen ersetzt ihn.
      await keys(name)
      await keys(Key.Enter)
      await expect(find('.rename-dialog')).not.toBeAttached()
    }

    test('sperrt ✎ bei einer Session im Terminal mit Hinweis', async () => {
      await openProject()
      const pencil = pencilOf(sessionTitles.review)
      await expect(pencil).toHaveAttribute('title', 'Im Terminal /rename tippen.')
      await expect(pencil).toHaveAttribute('aria-disabled', 'true')
      // Playwright klickt nichts mit aria-disabled an; WebDriver tat es, und der Fall prüft genau das.
      await pencil.click({ force: true })
      // Dass nichts geschieht, lässt sich nur abwarten.
      await pause(500)
      // Weder der Dialog noch die Session darunter geht auf.
      await expect(find('.rename-dialog')).not.toBeAttached()
      await expect(find(environmentReady)).toBeVisible()
    })

    test('zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎', async () => {
      await openProject()
      // Das native Menü lässt sich nicht bedienen: Der Hauptprozess merkt es sich.
      await main((electron) => {
        globalThis.minimapPopup ??= electron.Menu.prototype.popup
        electron.Menu.prototype.popup = function () { globalThis.minimapMenu = this }
      })
      const menuOf = async (title) => {
        await main(() => { globalThis.minimapMenu = undefined })
        await tileOf(title).click({ button: 'right' })
        await waitUntil(() => main(() => !!globalThis.minimapMenu))
        return main(() =>
          globalThis.minimapMenu.items.map(({ label, enabled }) => [label, enabled]))
      }
      try {
        expect(await menuOf(sessionTitles.review))
          .toContainEqual(['Umbenennen: Im Terminal /rename tippen.', false])
      } finally {
        await main((electron) => {
          electron.Menu.prototype.popup = globalThis.minimapPopup
        })
      }
    })

    test('schreibt den Titel einer beendeten Session über das Agent SDK', async () => {
      await openProject()
      // Sie steht in der Liste „Beendet“. Erst die Abfrage sagt, dass sie nirgends läuft.
      await endedButton().click()
      const pencil = find('button.rename', listEntry(sessionTitles.finished))
      await expect(pencil).toHaveAttribute('aria-disabled', 'false')
      await pencil.click()
      await expect(nameField()).toHaveValue(sessionTitles.finished)
      await enterName('Startseite fertig')
      await expect(listEntry('Startseite fertig')).toBeVisible()
      expect(await readFile(transcript, 'utf8'))
        .toContain('"customTitle":"Startseite fertig"')
    })

    test('tippt /rename in das Terminal der App, aus Kopfzeile und Kachel', async () => {
      const label = 'Startseite entwerfen'
      await writeFile(join(root, 'eingabeumbenennen.json'),
        JSON.stringify([join(root, 'eingabe-umbenennen'), transcript, agentsFile, label]))
      const agent = { sessionId, id: 'eingabeumbenennen', name: label, kind: 'background',
        status: 'idle', cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
      await openProject()
      await find('.live', tileOf(sessionTitles.finished)).click()
      const pencil = find('header .rename')
      // *frei* gilt erst nach fünf Sekunden.
      await expect(pencil).toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 })
      await pencil.click()
      await enterName('Aus der Kopfzeile')
      await expect(find('h1=Aus der Kopfzeile')).toBeVisible()
      expect(await received()).toBe('/rename Aus der Kopfzeile\r')

      await backToGrid().click()
      await expect(pencilOf('Aus der Kopfzeile'))
        .toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 })
      await pencilOf('Aus der Kopfzeile').click()
      await enterName('Aus der Kachel')
      await expect(sessionHeading('Aus der Kachel')).toBeVisible()
      expect(await received())
        .toBe('/rename Aus der Kopfzeile\r/rename Aus der Kachel\r')
    })
  })

  test.describe('Projekt einrichten (app-rahmen/22)', () => {
    const folder = (name) => join(process.env.MINIMAP_E2E_ROOT, name)
    const setupDialog = () => find('dialog[open].setup-dialog')
    const planRow = (path) => find(`.//ul[contains(@class, "plan")]/li[code[normalize-space(.)="${path}"]]`, setupDialog())
    /** Klappt „… schon da, ohne Änderung“ auf (app-rahmen/23). */
    const showUnchanged = async () => {
      const summary = find('details.unchanged summary', setupDialog())
      await expect(summary, 'Die unveränderten Einträge fehlen').toBeVisible()
      if ((await find('details.unchanged', setupDialog()).getAttribute('open')) === null) await summary.click()
    }
    /** Öffnet einen Ordner über „Ordner öffnen“ mit ersetzter Auswahl. */
    const openOther = async (path) => {
      await startPage()
      await withDialogs(async ({ choose }) => {
        await pick(choose, path)
        await openFolder().click()
      })
      return switchToNewWindow([startWindow], environmentReady)
    }
    /** Datei → Projekt einrichten …, an das Fenster dieses Ordners. */
    const setupFromMenu = (name) => main((electron, wanted) => {
      const window = electron.BrowserWindow.getAllWindows().find((one) => one.getTitle().includes(wanted))
      electron.Menu.getApplicationMenu().getMenuItemById('project-setup').click(undefined, window)
    }, name)
    const submit = () => find('button[type="submit"]', setupDialog())
    const confirm = async () => {
      await expect(submit(), '„Einrichten“ bleibt gesperrt').toBeEnabled()
      await submit().click()
      await expect(find('.outcome', setupDialog())).toContainText('Eingerichtet.', innerText)
    }
    /** Der Haken „Danach eine Einrichtungs-Session starten“ (app-rahmen/23). */
    const sessionToggle = () => find('.session-choice input[type="checkbox"]', setupDialog())
    const withoutSession = async () => {
      await expect(sessionToggle()).toBeChecked()
      await sessionToggle().click()
      await expect(sessionToggle()).not.toBeChecked()
    }
    const settingsFile = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')
    /** Schaltet in `settings.json` das Öffnen von selbst ein oder aus; die übrigen Einstellungen bleiben. */
    const autoOffer = async (on) => {
      const settings = JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}'))
      await writeFile(settingsFile, JSON.stringify({ ...settings, setupAutoOffer: on }))
    }
    test.beforeAll(() => autoOffer(true))
    test.afterAll(() => autoOffer(false))

    test('richtet einen leeren Ordner erst nach der Bestätigung ein und blendet danach den Hinweis aus', async () => {
      const empty = folder('Ostlicht')
      await rm(empty, { recursive: true, force: true })
      await mkdir(empty, { recursive: true })
      await openOther(empty)
      // Beim ersten Öffnen geht der Dialog von selbst auf, einmal je Ordner (app-rahmen/23).
      await expect(setupDialog()).toBeVisible()
      await expect(find('.setup-hint')).toBeVisible()
      await waitUntil(async () => (JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}')).setupOffered ?? [])
        .some((path) => path.endsWith('Ostlicht')), { timeoutMsg: 'Das Angebot steht nicht in settings.json' })
      await withoutSession()
      await expect(find('#setup-root')).toHaveValue('.scratch')
      await expect(planRow('AGENTS.md')).toContainText('wird angelegt', innerText)
      await expect(planRow('CLAUDE.md')).toContainText('wird angelegt', innerText)
      // Der Ticket-Ordner wird wie der Basisordner des Boards geprüft.
      await find('#setup-root').fill('../draußen')
      await expect(find('#setup-root-state')).toHaveText('Der Pfad führt aus dem Ordner hinaus.', innerText)
      await expect(submit()).toBeDisabled()
      await find('#setup-root').fill('tickets')
      await expect(planRow('tickets/')).toContainText('wird angelegt', innerText)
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
      await expect(find('.start-terminal')).not.toBeAttached()
      // Die Startvorlagen aus session-templates/04.
      expect((await readdir(join(empty, '.minimap', 'templates'))).length).toBeGreaterThan(0)
      expect(JSON.parse(await readFile(join(empty, '.minimap', 'workflow.json'), 'utf8')).prompt).toBeUndefined()
      await expect(find('.setup-hint')).not.toBeAttached()

      await find('button=Schließen', setupDialog()).click()
      await expect(setupDialog()).not.toBeAttached()
      // Eingerichtet: Der Dialog sagt es, statt etwas anzubieten.
      await setupFromMenu('Ostlicht')
      await expect(find('.outcome', setupDialog())).toContainText('schon eingerichtet', innerText)
    })

    test('ergänzt eine vorhandene CLAUDE.md und lässt den Hinweis für den Ordner ausblenden', async () => {
      const withClaude = folder('Westwind')
      await rm(withClaude, { recursive: true, force: true })
      await mkdir(withClaude, { recursive: true })
      await writeFile(join(withClaude, 'CLAUDE.md'), '# Regeln\n')
      await writeFile(join(withClaude, 'GLOSSARY.md'), '# Eigenes Glossar\n')
      await openOther(withClaude)
      // Von selbst aufgegangen; „Abbrechen“ schreibt nichts.
      await find('button*=Abbrechen', setupDialog()).click()
      await expect(setupDialog()).not.toBeAttached()
      expect((await readdir(withClaude)).sort()).toEqual(['CLAUDE.md', 'GLOSSARY.md'])
      await find('button[aria-label="Hinweis für diesen Ordner ausblenden"]', find('.setup-hint')).click()
      await expect(find('.setup-hint')).not.toBeAttached()
      // Gemerkt im Benutzerdatenordner, nicht im Ordner.
      const settings = join(await main((electron) => electron.app.getPath('userData')), 'settings.json')
      await waitUntil(async () => (JSON.parse(await readFile(settings, 'utf8').catch(() => '{}')).setupHintDismissed ?? [])
        .some((path) => path.endsWith('Westwind')), { timeoutMsg: 'Das Ausblenden steht nicht in settings.json' })

      // Ohne Hinweis über das Menü.
      await setupFromMenu('Westwind')
      await expect(planRow('CLAUDE.md')).toContainText('bekommt den Minimap-Abschnitt', innerText)
      // Was bleibt, liegt eingeklappt unter der Liste.
      await expect(planRow('GLOSSARY.md')).not.toBeVisible()
      await showUnchanged()
      await expect(planRow('GLOSSARY.md')).toContainText('ist da, bleibt unverändert', innerText)
      await expect(planRow('AGENTS.md')).not.toBeAttached()
      await withoutSession()
      await confirm()
      expect(await readFile(join(withClaude, 'CLAUDE.md'), 'utf8')).toMatch(/^# Regeln\n\n<!-- minimap:start -->\n[\s\S]*docs\/agents\/[\s\S]*<!-- minimap:end -->\n$/)
      expect(await readFile(join(withClaude, 'GLOSSARY.md'), 'utf8')).toBe('# Eigenes Glossar\n')
      await expect(access(join(withClaude, 'AGENTS.md'))).rejects.toThrow()
      const setup = JSON.parse(await readFile(join(withClaude, '.minimap', 'setup.json'), 'utf8'))
      expect(setup.agentFile).toBe('CLAUDE.md')
      expect(setup.files['CLAUDE.md'].mode).toBe('section')
      expect(setup.files['GLOSSARY.md'].mode).toBe('skipped')
      await find('button=Schließen', setupDialog()).click()
    })

    test('nennt nach einem Fehler, was schon angelegt ist, und setzt beim nächsten Versuch fort', async () => {
      const broken = folder('Suedwind')
      await rm(broken, { recursive: true, force: true })
      await mkdir(broken, { recursive: true })
      // Eine Datei `docs` lässt `docs/agents/` nicht entstehen.
      await writeFile(join(broken, 'docs'), 'kein Ordner')
      await openOther(broken)
      await expect(setupDialog()).toBeVisible()
      await withoutSession()
      await expect(submit(), '„Einrichten“ bleibt gesperrt').toBeEnabled()
      await submit().click()
      const failure = find('.outcome.failed', setupDialog())
      await expect(failure).toContainText('Die Einrichtung ist bei docs/agents/issue-tracker.md gescheitert', innerText)
      await expect(failure).toContainText('AGENTS.md', innerText)
      await expect(failure).toContainText('Ein neuer Versuch setzt fort', innerText)
      await expect(access(join(broken, '.minimap', 'setup.json'))).rejects.toThrow()
      await expect(find('.setup-hint')).toBeVisible()
      // Was schon da ist, steht jetzt als angelegt in der Liste.
      await showUnchanged()
      await expect(planRow('AGENTS.md')).toContainText('schon angelegt', innerText)
      const agents = await readFile(join(broken, 'AGENTS.md'), 'utf8')

      await rm(join(broken, 'docs'))
      await find('#setup-root').fill('.scratch')
      await confirm()
      expect(await readFile(join(broken, 'AGENTS.md'), 'utf8')).toBe(agents)
      expect(JSON.parse(await readFile(join(broken, '.minimap', 'setup.json'), 'utf8')).files['AGENTS.md'].mode).toBe('file')
      await find('button=Schließen', setupDialog()).click()
    })

    test('startet nach dem Einrichten die Einrichtungs-Session (app-rahmen/23)', async () => {
      const fresh = folder('Nordwind')
      await rm(fresh, { recursive: true, force: true })
      await mkdir(fresh, { recursive: true })
      await openOther(fresh)
      await expect(setupDialog()).toBeVisible()
      await expect(sessionToggle()).toBeChecked()
      await expect(submit(), '„Einrichten“ bleibt gesperrt').toBeEnabled()
      await submit().click()
      // Der Dialog schließt sich, und die Session startet mit der Vorlage „init-session“.
      await expect(setupDialog()).not.toBeAttached()
      await expect(find('.start-terminal')).toBeVisible()
      await access(join(fresh, '.minimap', 'setup.json'))
      await waitUntil(async () => (await inPage(() =>
        document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes('Vertraust du diesem Ordner?'))
      await keys('j')
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      // Die Session hängt am Ticket „Einrichtung prüfen“; die Spalte bleibt.
      const ticket = join(fresh, '.scratch', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md')
      await waitUntil(async () => {
        const text = await readFile(ticket, 'utf8')
        return /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:')
      }, { timeoutMsg: 'Session fehlt am Ticket „Einrichtung prüfen“' })
      await expect(find('.bar .ticket-link')).toContainText('#01', innerText)
    })
  })

  test.describe('Ordner öffnen und wechseln', () => {
    const otherName = 'Suedlicht'
    const other = join(process.env.MINIMAP_E2E_ROOT, otherName)
    const missing = join(process.env.MINIMAP_E2E_ROOT, 'gibt-es-nicht')
    const cannotOpen = 'Dieser Ordner lässt sich nicht öffnen.'

    test.beforeAll(() => mkdir(other, { recursive: true }))
    // Alle Fälle hier beginnen auf der Startseite.
    test.beforeEach(() => startPage())

    // Dass nichts geschieht, lässt sich nur abwarten. Bis dahin ist die Wahl
    // auch verarbeitet, und der nächste Klick öffnet die Auswahl wieder.
    const settle = () => pause(500)

    test('öffnet nach der Ordnerwahl die Umgebung und schließt die Startseite', async () => {
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, project)
        await openFolder().click()
        await switchToProjectWindow()
        expect(await message.calls()).toEqual([])
      })
    })

    test('lässt die Startseite bei Abbruch und Fehler offen', async () => {
      await withDialogs(async ({ choose, message }) => {
        await openFolder().click()
        await waitForCalls(choose, 1)
        await settle()
        await expectWindows(startTitle)

        await pick(choose, missing)
        await openFolder().click()
        // Als Hinweis auf der Startseite, nicht als Dialog des Systems (Feinschliff 16, U8).
        await expect(find('.start .window-notice')).toContainText(cannotOpen, innerText)
        expect(await message.calls()).toEqual([])
        await expectWindows(startTitle)
        await expect(find('h1=Startseite')).toBeVisible()
      })
    })

    test('wechselt den Ordner ohne Rückfrage und schließt das alte Fenster', async () => {
      const first = await openProject()
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        await switchToNewWindow([first, startWindow], environmentReady)
        await expectWindows(otherName)
        expect(await message.calls()).toEqual([])
      })
    })

    test('entfernt eine Umgebung aus der Liste der Startseite, nicht den Ordner', async () => {
      await withDialogs(async ({ choose }) => {
        await pick(choose, other)
        await openFolder().click()
        await switchToNewWindow([startWindow], environmentReady)
      })
      startWindow = await showStartPage()
      await expect(find(`button*=${otherName}`)).toBeVisible()

      await find(`button[aria-label="${otherName} aus der Liste entfernen"]`).click()
      await expect(find(`button*=${otherName}`)).not.toBeAttached()
      await expect(projectCard()).toBeVisible()
      await access(other)
      // Ein Klick nimmt das Entfernen zurück (U19).
      await expect(find('.undo')).toContainText(`${otherName} aus der Liste entfernt.`, innerText)
      await find('button=Rückgängig', find('.undo')).click()
      await expect(find(`button*=${otherName}`)).toBeVisible()
      await find(`button[aria-label="${otherName} aus der Liste entfernen"]`).click()
      await expect(find(`button*=${otherName}`)).not.toBeAttached()
    })

    test('zeigt einen gelöschten Ordner an seiner Karte, ohne System-Dialog', async () => {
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
        await find(`button*=${goneName}`).click()
        const card = find(`//div[contains(@class,"missing")][.//*[normalize-space(.)="${goneName}"]]`)
        await expect(card).toContainText('Ordner nicht gefunden', innerText)
        await settle()
        expect(await message.calls()).toEqual([])
        await assetShot('ordner-fehlt')
        await find('button=Aus der Liste entfernen', card).click()
        await expect(card).not.toBeAttached()
      })
    })

    test('sagt in einem leeren Ordner den nächsten Schritt, auch im Explorer', async () => {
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
        await expect(find('.empty-raster')).toHaveText(
          'Noch keine Session in diesem Ordner. Starte hier eine, oder schicke eine laufende mit /bg in den Hintergrund.', innerText)
        await expect(find('[aria-label="Sessions je Status"]')).not.toBeAttached()
        await explorerRow('leer').click()
        await expect(find('span=Ordner ist leer', find('.row.note'))).toBeVisible()
        await assetShot('ordner-leer')
        startWindow = await showStartPage()
        await find(`button[aria-label="${emptyName} aus der Liste entfernen"]`).click()
        await expect(find(`button*=${emptyName}`)).not.toBeAttached()
      } finally {
        await rm(empty, { recursive: true, force: true })
      }
    })

    test('behält das Fenster bei Abbruch, Fehler und demselben Ordner', async () => {
      const first = await openProject()
      await withDialogs(async ({ choose, message }) => {
        await switchFolder().click()
        await waitForCalls(choose, 1)
        await settle()
        expectOnlyWindows(first)

        await pick(choose, project)
        await switchFolder().click()
        await waitForCalls(choose, 2)
        await settle()
        expectOnlyWindows(first)
        expect(await message.calls()).toEqual([])

        await pick(choose, missing)
        await switchFolder().click()
        await expect(find('.operation-stack .window-notice')).toContainText(cannotOpen, innerText)
        expect(await message.calls()).toEqual([])
        expectOnlyWindows(first)
        await expectWindows(projectName)
      })
    })

    test('holt eine offene Umgebung nach vorn und schließt das Herkunftsfenster', async () => {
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
      await switchTo(first)
      expectOnlyWindows(first)
    })

    test('öffnet auch bei schnellen Doppelklicks nur ein Fenster', async () => {
      await inPage((path) => {
        void window.minimap.environments.open(path)
        void window.minimap.environments.open(path)
      }, project)
      const first = await switchToProjectWindow()

      await withDialogs(async ({ choose }) => {
        // Die Auswahl bleibt kurz offen, wie beim echten Dialog.
        await choose.implement(async () => {
          await new Promise((done) => setTimeout(done, 500))
          return { canceled: true, filePaths: [] }
        })
        await inPage(() => {
          void window.minimap.environments.choose()
          void window.minimap.environments.choose()
        })
        // Länger als der Dialog offen ist: Ein zweiter wäre bis dahin gezählt.
        await pause(1000)
        expect((await choose.calls()).length).toBe(1)
        // Danach geht die Auswahl wieder auf.
        await switchFolder().click()
        await waitForCalls(choose, 2)
      })
      expectOnlyWindows(first)
    })

    test('zeigt unter macOS die Startseite nach der letzten Umgebung erst auf Verlangen', async () => {
      test.skip(process.platform !== 'darwin', 'Nur unter macOS.')
      await openProject()
      await main((electron) => {
        for (const window of electron.BrowserWindow.getAllWindows()) window.close()
      })
      await expectWindows()
      // Dass nichts geschieht, lässt sich nur abwarten.
      await pause(500)
      await expectWindows()
      // So meldet macOS den Klick auf das Symbol im Dock.
      await main((electron) => electron.app.emit('activate'))
      await expectWindows(startTitle)
      startWindow = await switchToNewWindow([], 'h1=Startseite')
    })
  })
})
