import { access, appendFile, chmod, mkdir, readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { tryFileSymlink } from '../file-symlink.ts'
import { canvasPlan, lastReply, liveFilename, projectName, sessionTitles } from './fixtures.mjs'
import {
  Key, clickClosingWindow, closeCurrentWindow, containing, defaultTimeout, ensureClaude, exists, expect, expectOnlyWindows, find, findAll,
  fromCenter, holdKey, inPage, innerText, keys, page, pause, pointer, releaseInput, releaseKey,
  screenshot, settleBlockedNavigation, switchTo, test, textOf, waitUntil, windows
} from './support/harness.mjs'
import { host } from './support/driver.mjs'

const project = join(process.env.MINIMAP_E2E_ROOT, projectName)
const projectCard = () => find(`button*=${projectName}`)
const explorerRow = (name) => find(`[role="treeitem"]*=${name}`)
const sessionHeading = (title) => find(`h2=${title}`)
/**
 * Gehe zu › … im Menü, für das aktuelle Fenster, wie das Kürzel es auslöst. Synthetische
 * Tasten erreichen die Kürzel des Menüs nicht.
 */
const goTo = (command) => host.menu.clickIdOnPage(`go-${command}`, page())
/**
 * „Zurück zu den Sessions“ (Strg+Umschalt+G): aus dem Vollbild dorthin, wo es geöffnet wurde,
 * sonst ins Raster. Die Leiste mit dem Knopf über dem Vollbild gibt es nicht mehr.
 */
const backToGrid = () => goTo('backToGrid')
/** „Gehe zu → Feature Backlog“, wie der Eintrag „Feature Backlog“ über dem Session-Baum. */
const showFeatures = () => goTo('features')
/** Der Knopf zurück ins Raster auf den Seiten „Beendet“ und „Archiv“. */
const listBack = () => find('.session-list button.back')
/** Ein Reiter der Seitenleiste. Er gilt je Ordner: Wer „Sessions“ wählt, stellt danach den Explorer wieder ein. */
const sidebarTab = (name) => find(`#sidebar-tab-${name}`)
/** Eine Zeile im Session-Baum der Seitenleiste. */
const treeRow = (title) => find(`#session-tree li[aria-label^="${title}, "]`)
/** Lage und Größe von Kopfzeile und Terminal-Rahmen der Session im Vollbild. */
const rectsOfSession = () => inPage(() =>
  ['.fullscreen:not(.hidden) .bar', '.fullscreen:not(.hidden) .terminal-frame'].map((selector) => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
    return { selector, x, y, width, height }
  }))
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
const endedButton = () => find('button*=Beendet (')
/**
 * Ordner wechseln im Fenster des Projekts: „Datei → Ordner öffnen …“ ersetzt das Fenster.
 * Den Knopf in der Seitenleiste gibt es seit app-rahmen/31 nicht mehr; der Umschalter
 * der Titelzeile (29) öffnet daneben, statt zu ersetzen.
 */
const switchFolder = () => ({
  click: () => host.menu.click(['Datei', 'Ordner öffnen …'], { window: projectName })
})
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
  await host.contextMenu.capture()
  // Eine ausgegraute Zeile (aria-disabled) lässt Playwright sonst nicht anklicken; die Maus kann es.
  await row.click({ button: 'right', force: true })
  await waitUntil(() => host.contextMenu.captured())
  return host.contextMenu.items()
}
/** Wählt im zuletzt abgefangenen Menü einen Eintrag. */
const chooseInEntryMenu = (label) => host.contextMenu.choose(label)
const restoreMenus = () => host.contextMenu.restore()

/**
 * Markiert den Inhalt des ersten Elements zu `selector`, kopiert ihn über die
 * echte Zwischenablage und gibt den Text zurück. Die Zwischenablage ist danach
 * wieder wie vorher.
 */
async function copyContents(selector) {
  const before = await host.clipboard.read()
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
    const text = await host.clipboard.read()
    return isWindows ? text.replaceAll('\r\n', '\n') : text
  } finally {
    await host.clipboard.write(before)
  }
}

/**
 * Die offenen Fenster, aus dem Hauptprozess: Startseite „Minimap“, sonst der
 * Name der Umgebung, ohne „(2) “ davor und „ – Minimap“ dahinter.
 */
const windowTitles = () => host.window.titles()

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
  await host.window.countFocus(title)
  return () => waitUntil(
    async () => (await host.window.focusCalls()) > 0,
    { timeoutMsg: `Das Fenster „${title}“ wurde nicht nach vorn geholt.` }
  )
}

/** Wechselt in das Fenster, das nicht zu `known` gehört, und wartet auf `ready`. */
async function switchToNewWindow(known, ready) {
  const isNew = (candidate) => !candidate.isClosed() && !known.includes(candidate)
  // Ohne `await` dazwischen: Ein Fenster, das zwischen beiden Zeilen entstünde, meldet Playwright erst danach.
  const handle = windows().find(isNew) ?? await host.window
    .next({ predicate: isNew, timeout: defaultTimeout })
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
  await host.menu.click(['Datei', 'Startseite'])
  return switchToNewWindow(known, 'h1=Startseite')
}

/** Führt `run` mit ersetzter Ordnerauswahl und ersetzten Meldungen aus. */
async function withDialogs(run) {
  const choose = await host.mockDialog('chooseFolder')
  const message = await host.mockDialog('message')
  try {
    await choose.resolveWith(null)
    await message.resolveWith(0)
    await run({ choose, message })
  } finally {
    await choose.restore()
    await message.restore()
  }
}

const pick = (choose, path) => choose.resolveWith(path)

async function waitForCalls(mock, count) {
  await waitUntil(async () => (await mock.calls()).length >= count,
    { timeoutMsg: `Erwartet waren ${count} Aufrufe.` })
}

const diagnosticsReady = (action) => host.menu.enabled(action)

async function recordDiagnostics() {
  await host.menu.clickId('diagnostics-start')
  const directory = await host.paths.userData()
  await waitUntil(() => diagnosticsReady('diagnostics-stop'))
  return directory
}

async function saveDiagnostics(directory) {
  await host.menu.clickId('diagnostics-stop')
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
  await host.viewport.set(1200, 800)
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
    await host.viewport.clear()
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
  test('zeigt gleich die Startseite, unten rechts eine Warnung; die Fehlerbehebung nennt den Befehl und prüft erneut (app-rahmen/32)', async () => {
    const flag = join(process.env.MINIMAP_E2E_ROOT, 'claude-fehlt')
    const dialog = find('dialog.claude-troubleshoot')
    try {
      // Die Startseite wartet nicht auf die Prüfung.
      await expect(find('h1=Startseite')).toBeVisible()
      const warning = find('button.claude-warning')
      await expect(warning).toHaveText('Claude Code nicht verfügbar', innerText)
      // Neben der Warnung kein Fehler: Ohne `claude` fehlen nur Status und Sessions-Start.
      await expect(find('.start .notice.error')).not.toBeAttached()
      await expect(find('.start .overview-failed')).not.toBeAttached()
      await warning.click()
      await expect(find('h1=Claude Code ist nicht bereit', dialog)).toBeVisible()
      // Unter Windows gehört der Befehl in PowerShell (U18).
      const shell = isWindows ? 'in PowerShell' : 'im Terminal'
      await expect(dialog).toContainText(`Installieren mit diesem Befehl ${shell}:`, innerText)
      await expect(dialog).toContainText(isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash', innerText)
      await expect(find('a=Hilfe zur Installation', dialog)).toHaveAttribute('href', 'https://code.claude.com/docs/en/setup')
      await host.clipboard.write('')
      await find('button=Kopieren', dialog).click()
      await expect(find('button=Kopiert', dialog)).toBeVisible()
      await waitUntil(async () =>
        (await host.clipboard.read()) ===
          (isWindows ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'),
      { timeoutMsg: 'Der Befehl kam nicht in die Zwischenablage.' })
      await assetShot('claude-fehlt')
    } finally {
      await rm(flag, { force: true })
    }
    await find('button=Erneut prüfen', dialog).click()
    await expect(dialog).not.toBeAttached()
    await expect(find('button.claude-warning')).not.toBeAttached()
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
    await ensureClaude()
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
    const reusable = await host.window.isOnlyAndUsable(projectName).catch(() => false)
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
        await host.viewport.clear()
        await host.media.emulate({ reducedMotion: null })
        // Neu laden beendet, was die Seite im Hauptprozess hielt (`page/window-scope.ts`), und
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
      seen = JSON.stringify(await inPage(async () => (await window.minimap.sessions.list()).sessions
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
      await host.window.closeAllExcept(startTitle)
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
    // Unter macOS geht das Fenster mit der Karte gelegentlich noch während des Klicks zu.
    await clickClosingWindow(projectCard())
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
    await host.viewport.set(650, 760)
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

      // Die Suche steht in der Titelzeile (app-rahmen/28), die bei offener Schublade `inert` ist: Das Kürzel (der Eintrag im Menü) öffnet sie.
      await host.menu.click(['Datei', 'Datei suchen …'], { window: projectName })
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys(Key.Escape)
      await expect(toggle()).toHaveAttribute('aria-expanded', 'true')

      // Eine Datei im Feld ist ausgegraut (aria-disabled): Playwright klickt sie nur mit `force`, die Maus kann es (app-rahmen/39).
      await explorerRow('README.md').click({ force: true })
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()
      await toggle().click()
      await explorerRow('README.md').click({ force: true })
      await expect(toggle()).toHaveAttribute('aria-expanded', 'false')
      await expect(preview()).toBeFocused()

      await backToGrid()
      const archive = () => find('button*=Archiv (')
      await archive().click()
      await expect(find('.archive h1')).toBeFocused()
      await listBack().click()
      await expect(archive()).toBeFocused()
    } finally {
      await host.viewport.clear()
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
    const external = await host.mockShell('openUrl')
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

    await backToGrid()
    // Mit Zahl; ein Eintrag öffnet die Leseansicht (U13).
    await find('button=Archiv (1)').click()
    await expect(find('h1=Archiv')).toBeVisible()
    await find('button.title', listEntry(sessionTitles.archived)).click()
    await expect(find(`h1=${sessionTitles.archived}`)).toBeVisible()
    await expect(find('[aria-label="Verlauf"]')).toContainText('Die Skizze hält die Ansichten', innerText)
    await backToGrid()
    await expect(sessionHeading(sessionTitles.active)).toBeVisible()
  })

  test('schließt mit Esc nur die Rückfrage zum Beenden, die Leseansicht bleibt (app-rahmen/34)', async () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const agents = await readFile(agentsFile, 'utf8')
    try {
      // Die arbeitende Session läuft im Hintergrund statt in einem Terminal: Nur dann fragt Beenden.
      const sessionId = '00000000-0000-4000-8000-000000000002'
      const background = { sessionId, id: 'demo0034', kind: 'background', status: 'busy', cwd: project, startedAt: Date.now() }
      await writeFile(agentsFile, JSON.stringify([
        ...JSON.parse(agents).filter((agent) => agent.sessionId !== sessionId), background]))
      await openProject()
      await endedButton().click()
      await find('button.title', listEntry(sessionTitles.finished)).click()
      await expect(find(`h1=${sessionTitles.finished}`)).toBeVisible()
      // Der Hauptprozess liest `agents.json` nur alle 2 s; ein wiederverwendetes Fenster kennt noch den alten Stand.
      // Das Fenster hängt sich gleich selbst an (stores/terminals.ts, syncWithSessions): Dann heißt der Ort `app`.
      // Für die Rückfrage zählt beides (shared/session.ts, runsInBackground).
      await waitUntil(() => inPage(async (id) => (await window.minimap.sessions.list()).sessions
        .some((session) => session.id === id && session.status === 'running' &&
          (session.location === 'background' || session.location === 'app')), sessionId),
      { timeoutMsg: 'Der Hauptprozess sieht die Session nicht im Hintergrund laufen.' })
      await host.quit()
      const question = find('dialog.quit-question')
      await expect(question).toBeVisible()
      await keys(Key.Escape)
      await expect(question).not.toBeAttached()
      await expectWindows(projectName)
      await expect(find(`h1=${sessionTitles.finished}`)).toBeVisible()
      await expect(find('[aria-label="Verlauf"]')).toContainText(lastReply, innerText)
      await backToGrid()
    } finally {
      await writeFile(agentsFile, agents)
    }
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
    const lines = /** @type {object[]} */ (Array.from({ length: count }, (_, index) => ({
      ...origin,
      type: 'assistant',
      message: {
        role: 'assistant',
        model: 'claude-sonnet-5-5',
        content: [{ type: 'text', text: `## Abschnitt ${index + 1}\n\nText\n\n- eins\n- zwei\n\n` +
          '```ts\nconst wert = 1\n```' }]
      }
    })))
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
      // Weder im Raster noch in den Wegen zu einer anderen Session aus dem Vollbild.
      await expect(sessionHeading(sessionTitles.finished)).not.toBeAttached()
      await expect(endedButton()).toHaveText('Beendet (1)', innerText)
      await sessionHeading(sessionTitles.active).click()
      await expect(find('header.bar')).toBeVisible()
      // „Session daneben öffnen“ bietet nur die Sessions des Rasters an.
      await find('.fullscreen:not(.hidden) button.split-session').click()
      const picker = find('[role="dialog"][aria-label="Session daneben öffnen"]')
      await expect(find('[data-session="00000000-0000-4000-8000-000000000001"]', picker)).toBeVisible()
      await expect(find(`[data-session="${finishedId}"]`, picker)).not.toBeAttached()
      await keys(Key.Escape)
      await expect(picker).not.toBeAttached()
      // Zur wartenden Session über den Session-Baum der Seitenleiste; die beendete steht dort nicht offen.
      await sidebarTab('sessions').click()
      await expect(treeRow(sessionTitles.review)).toBeVisible()
      await expect(treeRow(sessionTitles.finished)).not.toBeAttached()
      await treeRow(sessionTitles.review).click()
      await expect(find(`h1=${sessionTitles.review}`)).toBeVisible()
      await expect(treeRow(sessionTitles.review)).toHaveAttribute('aria-current', 'true')
      await sidebarTab('explorer').click()
      await backToGrid()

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
      await listBack().click()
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
    await find('#sidebar-panel-explorer button[aria-label="Alle zuklappen"]').click()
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

  test('springt im Baum per Tippen, mit „Datei suchen“ über dem Baum und ohne Fußleiste (dateien/23)', async () => {
    await openProject()
    await expect(find('#environment-explorer footer')).not.toBeAttached()
    // Von oben nach unten: „Datei suchen“, dann der Baum. Die Suche steht im Explorer statt
    // in der Titelzeile; der Ordnerwechsel bleibt in der Titelzeile (app-rahmen/31).
    const order = await inPage(() => {
      const top = (selector) => document.querySelector(selector).getBoundingClientRect().top
      return [top('#environment-explorer .search-trigger'), top('#environment-explorer [role="tree"]')]
    })
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    const searchTrigger = find('#sidebar-panel-explorer button.search-trigger')
    await expect(searchTrigger).toBeVisible()
    await expect(searchTrigger).toHaveAttribute('aria-label', 'Datei suchen')
    await expect(find('kbd', searchTrigger)).toHaveText(isMac ? 'Cmd+P' : 'Ctrl+P', innerText)
    await expect(find('header.title-bar button.search')).not.toBeAttached()
    await expect(find('#environment-explorer .switch-folder')).not.toBeAttached()
    // Nur im Reiter „Explorer“.
    await sidebarTab('sessions').click()
    await expect(searchTrigger).not.toBeVisible()
    await sidebarTab('explorer').click()
    await expect(searchTrigger).toBeVisible()

    // Tippen springt zum ersten Eintrag mit diesem Anfang; nach einer Pause beginnt ein neues Wort.
    const cursor = () => inPage(() => document.querySelector('#environment-explorer .row.cursor')?.title.split('\n')[0] ?? '')
    const expectCursor = (path) => waitUntil(async () => (await cursor()) === path,
      { timeoutMsg: `Der Cursor steht nicht auf ${path}.` })
    await inPage(() => document.querySelector('#environment-explorer [role="tree"]').focus())
    // Auch die erste Taste direkt nach dem Neuladen springt (dateien/27).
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
      const rows = [...document.querySelectorAll('#sidebar-panel-explorer [role="treeitem"]')].map((row) => row.title.split('\n')[0])
      return [rows[0], rows.at(-1)]
    })
    await keys(Key.PageUp)
    await expectCursor(firstRow)
    await keys(Key.PageDown)
    await expectCursor(lastRow)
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
      await row('loeschen-2.md').click({ force: true })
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
      trash = await host.mockShell('trash')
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
      await showFeatures()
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
      await find('main input[type="search"]').fill('zwei')
      await expect(find('.result-count')).toHaveText('1 von 3 Tickets', innerText)
      // Leeren per Tastatur: `clearValue` löst kein `input` aus.
      await find('main input[type="search"]').click()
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
      const settingsFile = join(await host.paths.userData(), 'settings.json')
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
      await find('main input[type="search"]').click()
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
      await host.viewport.set(1200, 800)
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
        await host.viewport.clear()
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
      const [width, height] = await host.window.size({ containing: 'Nordlicht' })
      const resize = (w, h) => host.window.resize({ containing: 'Nordlicht' }, w, h)
      try {
        // 1200 × 800 mit offenem Ticket: „Neue Session“ und „Neues Ticket“ bleiben in einer Zeile (workflow-board/28).
        // Die Bildschirme der CI-Runner sind kleiner als 1200 × 800: die Größe emulieren, nicht das Fenster ändern.
        await host.viewport.set(1200, 800)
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
          await host.viewport.clear()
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
        await showFeatures()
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
        await backToGrid()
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
        await backToGrid()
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
        // Wohin „Zurück“ aus dieser Session führt (ins Board Alpha, workflow-board/38), prüft der Fall zu „Mit Optionen…“.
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

    test('speichert Basisordner und Spalten je Umgebung und liest nach dem Wiederöffnen vom neuen Ort', async () => {
      await mkdir(join(project, 'docs', 'features', 'gamma', 'issues'), { recursive: true })
      await writeFile(join(project, 'docs', 'features', 'gamma', 'issues', '01-g.md'), '# 01: G\n\n**Status:** claimed\n')
      try {
        await openProject()
        await showFeatures()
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
        await host.window.closeAllExcept(startTitle)
        await expectWindows(startTitle)
        await openProject()
        await showFeatures()
        await find('button.feature-row*=Gamma').click()
        await expect(find('.ticket-id=#01', find('section.column*=Umsetzen'))).toBeVisible()
      } finally {
        // Zurücksetzen für die anderen Fälle.
        await rm(join(process.env.MINIMAP_E2E_ROOT, 'profile', 'workflow.json'), { force: true })
      }
    })

    test('merkt sich „Danach gleich eine Session starten“ je Dialog und zeigt die gestartete Session (workflow-board/39, 53)', async () => {
      // Mit diesem Auftrag gelingt `claude --bg` in der nachgebauten Plattform ohne Rückfrage (tests/fakes/platform.ts).
      await mkdir(minimapDir, { recursive: true })
      await writeFile(join(minimapDir, 'workflow.json'), JSON.stringify({ version: 1, prompt: 'langsamer Start' }))
      await openProject()
      const settingsFile = join(await host.paths.userData(), 'settings.json')
      await showFeatures()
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

      // „Neues Ticket“ mit Session: Die Session kommt ins Vollbild, Zurück führt ins Board mit dem Ticket (workflow-board/53).
      await openTicketDialog()
      await setBox(true)
      await find('dialog[open] input[type="text"]').fill('Direkt')
      // Der Pfeil öffnet die Auswahl über dem Dialog; Esc führt zurück in „Neues Ticket“ (session-templates/05).
      await find('button[aria-label="Vorlage wählen …"]', find('dialog[open]')).click()
      await expect(find('dialog.template-picker')).toBeVisible()
      await expect(find('dialog.template-picker')).toContainText('Für das neue Ticket', innerText)
      await expect(find('dialog.template-picker textarea')).toHaveValue(containing('langsamer Start'))
      await keys(Key.Escape)
      await expect(find('dialog.template-picker')).not.toBeAttached()
      await expect(find('dialog[open] h1')).toHaveText('Neues Ticket', innerText)
      await expect(find('dialog[open] input[type="text"]')).toHaveValue('Direkt')
      await find('button*=Anlegen + Ticket bearbeiten', find('dialog[open]')).click()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await expect(find('h1=Alpha')).not.toBeVisible()
      await waitForFile(ticket('04-direkt.md'), (text) => text.includes('sessions: ["00000000-0000-4000-8000-000000000009"]'),
        'Die Session hängt nicht am Ticket.')
      await expect(find('.bar .ticket-link')).toContainText('#04', innerText)
      await backToGrid()
      await expect(find('h1=Alpha')).toBeVisible()
      await expect(find('h2', details())).toHaveText('#04 Direkt', innerText)
      await expect(find('.state.session', card('04'))).toBeVisible()
      // Neue Tickets stehen ohne `stage` in der Spalte von needs-triage (workflow-board/44).
      expect(await readFile(ticket('04-direkt.md'), 'utf8')).not.toContain('stage:')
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
        await showFeatures()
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
        // Zurück (Strg+Umschalt+G) führt ins Board, aus dem die Session kam, nicht ins Raster (workflow-board/38).
        await backToGrid()
        await expect(find('h1=Alpha')).toBeVisible()
        await expect(find('h1=Sessions')).not.toBeVisible()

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
      await backToGrid()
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
      await backToGrid()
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
    const windowSize = () => host.window.size({ containing: 'Nordlicht' })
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
      await host.window.resize({ containing: 'Nordlicht' }, width - 240, height - 120)
      try {
        await waitUntil(async () => (await screen()).size !== first.size, { timeoutMsg: 'Das Terminal ändert seine Größe nicht.' })
        await waitUntil(drawnAtSize, { timeoutMsg: 'Nach der Größenänderung zeichnet attach nicht neu.' })
      } finally {
        await host.window.resize({ containing: 'Nordlicht' }, width, height)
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
      await host.viewport.set(1200, 800)
      try {
        await pause(300)
        await screenshot(join(shots, `${name}.png`))
      } finally {
        await host.viewport.clear()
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
      await host.viewport.set(1200, 800)
      await pause(300)
      const above = await inPage(() => {
        const top = (selector) => document.querySelector(selector)?.getBoundingClientRect().top
        const window = 0
        return {
          frame: Math.round(top('.fullscreen:not(.hidden) .terminal-frame') - window),
          terminal: Math.round(top('.pane:not(.preview) .host') - window)
        }
      })
      await host.viewport.clear()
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
      // Der Session-Baum der Seitenleiste nennt sie genauso, als die offene Session.
      await sidebarTab('sessions').click()
      await expect(treeRow(name)).toBeVisible()
      await expect(treeRow(name)).toHaveAttribute('aria-current', 'true')
      await sidebarTab('explorer').click()
      await find('.fullscreen:not(.hidden) button.split-session').click()
      await expect(find(`.card*=${name.slice(0, 20)}`)).toBeVisible()
      // Die offene Karte nennt dazu den Grund, warum sie gesperrt ist.
      const cardTitles = []
      for (const item of await findAll('.card').all()) cardTitles.push(await item.getAttribute('title'))
      expect(cardTitles.some((title) => title.startsWith(name))).toBe(true)
      await keys(Key.Escape)
      await backToGrid()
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

  test('bewegt mit „weniger Bewegung“ nichts: kein Pulsieren, kein Überblenden, kein drehender Kreis (Feinschliff 21)', async () => {
    /** Laufende CSS-Animationen und Übergänge mit Dauer, für die Fehlermeldung benannt. */
    const moving = () => inPage(() => [
      ...document.getAnimations().map((animation) => `${animation.animationName ?? animation.transitionProperty}@${animation.effect?.target?.className}`),
      ...[...document.querySelectorAll('.host')].filter((host) => getComputedStyle(host).transitionDuration !== '0s').map(() => 'Überblenden .host')
    ])
    await withHeldAttaches(async ({ release }) => {
      // Ausdrücklich ohne die Einstellung: Wo Windows Animationen abschaltet (Server, Runner in CI),
      // meldet Chromium sie von sich aus als gesetzt.
      await host.media.emulate({ reducedMotion: 'no-preference' })
      // Dann pulsiert der Rahmen der Session, die auf dich wartet: Die Prüfung sieht Bewegung.
      await waitUntil(async () => (await moving()).length > 0, { timeoutMsg: 'Ohne „weniger Bewegung“ bewegt sich nichts; die Prüfung taugt nicht.' })
      await host.media.emulate({ reducedMotion: 'reduce' })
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
        await host.media.emulate({ reducedMotion: null })
      }
    })
  })

  test('lässt die Session-Suche der Seitenleiste im Fokus, wenn das Terminal dahinter fertig anhängt (Feinschliff 25)', async () => {
    await withHeldAttaches(async ({ release }) => {
      await inPage(() => [...document.querySelectorAll('article.has-live')]
        .find((tile) => !tile.innerText.includes('Wartet auf Verbindung'))?.querySelector('button.open-session')?.click())
      await expect(find('.fullscreen:not(.hidden) .start-steps')).toBeAttached()
      // Strg+F: die Session-Suche, auch aus dem Vollbild.
      const field = find('#sidebar-panel-sessions input[type="search"]')
      try {
        await keys(isMac ? Key.Meta : Key.Control, 'f')
        await expect(field).toBeFocused()
        await release()
        await waitUntil(
          () => inPage(() => !!document.querySelector('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-screen') &&
            !document.querySelector('.fullscreen:not(.hidden) .start-steps')),
          { timeout: 20_000, timeoutMsg: 'Das Terminal im Vollbild hängt nicht an.' })
        // Ein Takt für das Aktivieren des Terminals nach dem ersten Bild.
        await pause(300)
        await expect(field).toBeFocused()
      } finally {
        await sidebarTab('explorer').click()
      }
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
      await host.window.narrowStepwise(projectName, { steps: 30, by: 8, every: 16 })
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
          .observe(/** @type {*} */ ({ type: 'longtask' }))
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
      await host.measure.terminalTraffic.start(projectName)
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
        longtask: /** @type {*} */ (PerformanceObserver).supportedEntryTypes.includes('longtask')
      }))
      // `main` heißt hier im Original eine Messung; umbenannt, weil `main` früher der Hauptprozess-Helfer war.
      const mainStats = await host.measure.terminalTraffic.stop()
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
      await host.viewport.set(width, height)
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
        await host.viewport.clear()
      }
    }
    const shoot = async (name) => {
      const directory = process.env.MINIMAP_E2E_ASSETS
      if (!directory) return
      await mkdir(directory, { recursive: true })
      await host.viewport.set(1920, 1080)
      try {
        await pause(400)
        await screenshot(join(directory, `${name}.png`))
      } finally {
        await host.viewport.clear()
      }
    }
    try {
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(3)]))
      await openProject()
      await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 3,
        { timeout: 30_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      await shoot('raster-fuenf')
      await host.measure.eventLoopDelay.start()
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), ...many(20)]))
      await waitUntil(async () => (await findAll('article.has-live').count()) === 20, { timeout: 30_000 })
      await waitUntil(async () => (await findAll('article.has-live .host:not(.waiting)').count()) === 20,
        { timeout: 90_000, timeoutMsg: 'Nicht jede Kachel zeigt ihr Terminal.' })
      // `main` heißt hier im Original eine Messung; umbenannt, weil `main` früher der Hauptprozess-Helfer war.
      const mainDelay = await host.measure.eventLoopDelay.stop()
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
      const choicesFile = await host.paths.userData() + '/new-session.json'
      const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      try {
        await openProject()
        await find('button.new-options').click()
        const form = find('dialog.new-session-dialog')
        await expect(form).toBeVisible()
        await expect(find('.caption=Aufwand (Effort)', form)).toBeVisible()
        // Jede Berechtigung im Dropdown; die gewählte zeigt darunter den Wert für claude in
        // Schreibmaschinenschrift und eine Zeile Erklärung.
        const modeSelect = find('select[aria-describedby="permission-mode-note"]', form)
        const codes = []
        for (const option of await findAll('option', modeSelect).all()) codes.push(await option.getAttribute('value'))
        expect(codes).toEqual(['', 'manual', 'acceptEdits', 'plan', 'auto', 'dontAsk', 'bypassPermissions'])
        await expect(find('.mode-note', form)).not.toBeAttached()
        for (const code of codes.slice(1)) {
          await modeSelect.selectOption({ value: code })
          await expect(find('.mode-note code', form)).toHaveText(code)
          expect((await textOf(find('.mode-note', form))).length).toBeGreaterThan(code.length + 10)
        }
        await modeSelect.selectOption({ value: '' })
        // Modelle beim Namen.
        expect((await findAll('option', findAll('select', form).nth(0)).allInnerTexts()).map((text) => text.trim()))
          .toEqual(expect.arrayContaining(['Opus', 'Sonnet']))
        await assetShot('16-neue-session-de')
        await findAll('select', form).nth(0).selectOption({ value: 'opus' })
        await modeSelect.selectOption({ value: 'plan' })
        // Mit diesem Auftrag gelingt der Start im Test (tests/fakes/platform.ts).
        await find('textarea', form).fill('langsamer Start')
        await find('button*=Starten', form).click()
        await expect(form).not.toBeAttached()
        await expect(find('.start-steps')).not.toBeAttached({ timeout: 15_000 })
        await backToGrid()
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
      await backToGrid()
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
      const killed = await host.process.kill('Minimap ConPTY')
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
      await backToGrid()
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
        // Beenden steht im ⋯-Menü der Kopfzeile (app-rahmen/38).
        const more = find('header.bar button.pane-more')
        const stop = find('[role="menuitem"]=Beenden')
        await more.click()
        await expect(stop).toBeEnabled()
        await keys(Key.Escape)
        const directory = await recordDiagnostics()
        // Die Rückfrage steht in der Oberfläche, nicht als Meldung des Systems.
        const question = find('dialog.stop-question')
        if (isWindows) {
          await more.click()
          await stop.click()
          await expect(question).toBeVisible()
          await expect(find('h1', question)).toContainText('beenden?', innerText)
          await find('button.cancel', question).click()
          await expect(question).not.toBeAttached()
          await more.click()
          await expect(stop).toBeEnabled()
          await keys(Key.Escape)
          await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
        }
        await more.click()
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
    await backToGrid()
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
    await host.window.resizeContent(projectName, 1008, 655)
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

  test('Canvas: mehrere Dateiknoten zeigen alle ihre Vorschau (technik/122)', async () => {
    const board = join(project, 'vorschau.canvas')
    const names = ['vorschau-1.md', 'vorschau-2.md', 'vorschau-3.md']
    const node = (index) => `{"id":"f${index + 1}","type":"file","file":"${names[index]}","x":${index * 420},"y":0,"width":400,"height":300}`
    try {
      await Promise.all(names.map((name, index) => writeFile(join(project, name), `Inhalt der Vorschau ${index + 1}\n`)))
      await writeFile(board, `{"nodes":[${names.map((_, index) => node(index)).join(',')}],"edges":[]}`)
      await openProject()
      await host.window.resizeContent(projectName, 1008, 655)
      await explorerRow('vorschau.canvas').click()
      await expect(find('.canvas-view')).toBeVisible()
      await expect(find('.vue-flow__node[data-id="f3"]')).toBeVisible()
      // Das erste Einpassen läuft nach dem Zeichnen; gemeldet werden die Dateien im Ausschnitt.
      await pause(1000)
      // Der Hauptprozess meldet je Datei ein eigenes Ereignis; am Ende zeigt jeder Knoten seine Vorschau.
      for (const [index] of names.entries()) {
        await expect(find(`.vue-flow__node[data-id="f${index + 1}"] .file-body`)).toHaveText(`Inhalt der Vorschau ${index + 1}`, innerText)
      }
    } finally {
      for (const file of [board, ...names.map((name) => join(project, name))]) await rm(file, { force: true })
    }
  })

  test('Canvas: Doppelklick legt einen Textknoten mit Fokus an, Ziehen vom Griff legt eine Kante an', async () => {
    try {
      await openCanvas()
      // Eine freie Stelle der Fläche: dort liegt weder ein Knoten noch eine Leiste. Mit `room` ist
      // auch rundherum Platz für einen neuen Knoten, der dann nicht an den Griff von n3 stößt:
      // Sonst gewänne er beim Ziehen unten gegen den Griff (Knoten unter dem Zeiger, 5300671).
      const freeSpot = (room = false) => inPage((room) => {
        const pane = document.querySelector('.vue-flow__pane').getBoundingClientRect()
        const cx = pane.x + pane.width / 2
        const cy = pane.y + pane.height / 2
        const around = room ? [-80, 0, 100, 220].flatMap((ox) => [-50, 0, 50, 110].map((oy) => [ox, oy])) : [[0, 0]]
        const isPane = (x, y) => document.elementFromPoint(x, y)?.classList.contains('vue-flow__pane')
        for (const [dx, dy] of [[0, 150], [0, -150], [250, 100], [-250, 100], [250, -100], [-250, -100], [-250, 0], [250, 0]]) {
          if (around.every(([ox, oy]) => isPane(cx + dx + ox, cy + dy + oy))) return { x: dx, y: dy }
        }
        return null
      }, room)
      const free = await freeSpot(true)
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
      // Die Mitte von n2, oder, liegt der neue Knoten oder eine Leiste darüber, die nächste Stelle, an der n2 obenauf liegt.
      const topmostPoint = (nodeId) => inPage((nodeId) => {
        const box = document.querySelector(`.vue-flow__node[data-id="${nodeId}"]`).getBoundingClientRect()
        const cx = box.x + box.width / 2
        const cy = box.y + box.height / 2
        const points = [[cx, cy]]
        for (let step = 0.1; step < 0.5; step += 0.1) {
          for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) points.push([cx + sx * step * box.width, cy + sy * step * box.height])
        }
        const top = points.find(([x, y]) => document.elementFromPoint(x, y)?.closest('.vue-flow__node')?.dataset.id === nodeId)
        return top && { x: Math.round(top[0]), y: Math.round(top[1]) }
      }, nodeId)
      expect(await topmostPoint('n2')).toBeTruthy()
      await pointer.move(handle.x - 30, handle.y)
      await pointer.move(handle.x, handle.y, { duration: 100 })
      await pointer.down()
      await pointer.move(handle.x + 30, handle.y - 10, { duration: 100 })
      // Erst jetzt das Ziel: Das Ziehen wählt n3, und dessen Stilleiste kann über n2 liegen.
      const target = await topmostPoint('n2')
      expect(target).toBeTruthy()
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

      await host.viewport.set(650, 760)
      await waitUntil(async () => (await widths()).inner < 600)
      await expectFullWidth()
    } finally {
      await host.viewport.clear()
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

  test('schreibt beim Start genau eine Zeile start mit den Abschnitten ins Protokoll (technik/151)', async () => {
    const logs = await host.paths.logs()
    const starts = async () => {
      const text = await readFile(join(logs, 'main.log'), 'utf8').catch(() => '')
      return text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((entry) => entry.operation === 'start')
    }
    await waitUntil(async () => (await starts()).length > 0, { timeoutMsg: 'Die Zeile start fehlt in main.log.' })
    const lines = await starts()
    expect(lines).toHaveLength(1)
    for (const section of ['ready', 'window', 'first-paint', 'usable']) {
      expect(Number.isFinite(lines[0][section]), section).toBe(true)
      expect(lines[0][section], section).toBeGreaterThanOrEqual(0)
    }
    expect(lines[0].window).toBeGreaterThanOrEqual(lines[0].ready)
  })

  test('protokolliert Fehler der Oberfläche und bietet nach einem Absturz „Neu laden“ (Feinschliff 19)', async () => {
    const logs = await host.paths.logs()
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
        await host.window.crash(projectName, { kill: process.platform === 'linux' })
        await waitForCalls(message, 1)
        const [, options] = (await message.calls())[0]
        expect(options.message).toBe('Die Ansicht ist abgestürzt')
        expect(options.buttons).toEqual(['Neu laden', 'Fenster schließen'])
        expect(options.defaultId).toBe(0)
        await waitUntil(async () => (await entries()).some((entry) => entry.operation === 'Oberfläche abgestürzt'), {
          timeoutMsg: 'Der Absturz fehlt in main.log.'
        })

        // Die neu geladene Seite liest der Fall über den Hauptprozess, der Treiber bleibt auf der Startseite.
        const terminalText = () => host.window.evaluateCrashed("(() => { const t = document.querySelector('article.has-live .host')?.minimapTerminal; if (!t) return ''; const b = t.buffer.active; let s = ''; for (let r = 0; r < b.length; r += 1) s += (b.getLine(r)?.translateToString(true) ?? '') + '\\n'; return s })()")
          .catch(() => '')
        await waitUntil(async () => (await terminalText()).includes('Echo bereit.'), {
          timeout: 20_000,
          timeoutMsg: 'Nach dem Neuladen zeigt das Terminal nichts.'
        })
      })
    } finally {
      await writeFile(agentsFile, agents)
    }
  })

  test('hat ein deutsches Menü, feste Rechte und lässt nur das Kopieren zu', async () => {
    const menu = await host.menu.labels()
    // Feinschliff 15: Wörter je System, die Diagnose steht unter „Hilfe“.
    expect(menu).toEqual(process.platform === 'darwin'
      ? ['Minimap', 'Datei', 'Bearbeiten', 'Darstellung', 'Gehe zu', 'Fenster', 'Hilfe']
      : ['Datei', 'Bearbeiten', 'Ansicht', 'Gehe zu', 'Fenster', 'Hilfe'])

    const preferences = await host.window.webPreferences()
    expect(preferences).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false })

    expect(await inPage(() => Notification.requestPermission())).toBe('denied')

    const before = await host.clipboard.read()
    try {
      // Die Seite hat kein Recht auf die Zwischenablage (Kopieren geht über den Vertrag).
      await inPage(() => {
        const button = document.createElement('button')
        button.id = 'probe-kopieren'
        button.textContent = 'Probe kopieren'
        button.onclick = () => /** @type {*} */ (navigator).clipboard.writeText('Probe Zwischenablage').then(
          () => { button.dataset.result = 'ok' },
          (error) => { button.dataset.result = String(error) }
        )
        document.body.append(button)
      })
      await find('#probe-kopieren').click()
      await waitUntil(async () => (await find('#probe-kopieren').getAttribute('data-result')) !== null)
      expect(await find('#probe-kopieren').getAttribute('data-result')).not.toBe('ok')
      expect(await host.clipboard.read()).toBe(before)
    } finally {
      await inPage(() => document.getElementById('probe-kopieren')?.remove())
      await host.clipboard.write(before)
    }
  })

  test('schaltet ohne Neustart auf Englisch und zurück', async () => {
    /** Wählt im Menü „Ansicht → Sprache“ den Eintrag mit diesem Namen. */
    const chooseLanguage = (label) => host.menu.chooseRadio(label)
    const menuLabels = () => host.menu.labels()

    const projectWindow = await openProject()
    // run.mjs nagelt Deutsch fest; das Umschalten im Menü soll hier wirken.
    await host.language.unset()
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
      await host.menu.click(['File', 'Home'])
      await switchToNewWindow(known, 'h1=Home')
      // Schon beim Laden, nicht erst über die Nachfrage danach: kein Aufblitzen.
      expect(await inPage(() => window.minimap.language)).toBe('en')

      await chooseLanguage('Deutsch')
      await expect(find('h1=Startseite')).toBeVisible()
      expect((await menuLabels()).at(-1)).toBe('Hilfe')
    } finally {
      await chooseLanguage('Deutsch').catch(() => undefined)
      await host.language.set('de')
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
    const external = await host.mockShell('openUrl')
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
    const colored = () => find('.code span[style*="color"]', preview())

    /** Ein Eintrag im File-Menü, so wie das Kürzel ihn auslöst. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInFileMenu = (label) => host.menu.click(['Datei', label], { window: projectName })
      .then(({ accelerator, checked }) => [accelerator, checked])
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
      // In der Randzone des Feldes, innerhalb des äußeren Streifens von 28 px (app-rahmen/38).
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
      // Wie `perform(true)`: Die Taste bleibt gedrückt, der Aufrufer lässt mit `releaseInput` los.
    }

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

      test('schreibt nur in das aktive Feld', async () => {
        const left = await make('links.txt', 'links')
        const right = await make('rechts.txt', 'rechts')
        await openProject()
        await explorerRow('links.txt').click()
        await expect(editor()).toBeVisible()
        await dragToEdge(find('[role="treeitem"][title="rechts.txt"]'), 'right')
        await releaseInput()
        await expect(findAll('.file-preview')).toHaveCount(2)

        await typeAtEnd(' L', 'section.field:nth-of-type(1) .file-preview')
        await typeAtEnd(' R', 'section.field:nth-of-type(2) .file-preview')
        await expect(mark('section.field:nth-of-type(1) .file-preview')).toBeVisible()
        await expect(mark('section.field:nth-of-type(2) .file-preview')).toBeVisible()
        // Das rechte Feld ist aktiv.
        await save()
        await expect(mark('section.field:nth-of-type(2) .file-preview')).not.toBeAttached()
        expect(await read(right)).toBe('rechts R')
        expect(await read(left)).toBe('links')
        await expect(mark('section.field:nth-of-type(1) .file-preview')).toBeVisible()

        await typeAtEnd('!', 'section.field:nth-of-type(1) .file-preview')
        await save()
        await expect(mark('section.field:nth-of-type(1) .file-preview')).not.toBeAttached()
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

        const before = await host.clipboard.read()
        try {
          await inPage(() => {
            const field = document.querySelector('.file-preview textarea')
            field.focus()
            field.select()
            document.execCommand('copy')
          })
          const copied = await host.clipboard.read()
          expect(copied.replaceAll('\r\n', '\n')).toBe('eins\nzwei drei')
        } finally {
          await host.clipboard.write(before)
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
        await backToGrid()
        await choose('Speichern')
        await expectGrid()
        expect(await read(file)).toBe('eins!')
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
        const closeWindow = () => host.window.close(projectName)

        await closeWindow()
        await choose('Abbrechen')
        await expectWindows(projectName)
        await expect(editor()).toHaveValue('fenster!')

        // Cmd+Q: Die App bleibt offen.
        await host.quit()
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
        await fileRow('README.md').click({ force: true })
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
        // Ein Klick ohne Taste hebt die Auswahl auf (die Datei steht im Feld: ausgegraut, daher `force`).
        await fileRow('README.md').click({ force: true })
      }
    })

    // Unter macOS fügt Cmd+V über das Menü ein, dort bleibt alles wie es war.
    ;(isWindows ? test : test.skip)('fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile', async () => {
      await runInBackground('tasten03')
      await openProject()
      await tile().click()
      await expect(terminal()).toBeVisible()
      await attachStarted('tasten03')
      const before = await host.clipboard.read()
      try {
        await host.clipboard.write('aus der Ablage')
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
        await host.clipboard.write(before)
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
      const before = await host.clipboard.read()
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
        await host.clipboard.clear()
        await keys(Key.Ctrl, 'v')
        await expect(notice()).toBeVisible()
        await expect(notice()).toContainText('Nichts zum Einfügen', innerText)
        expect(await received('tasten09')).toBe(`\x1bv${paths}`)
        await notice().waitFor({ state: 'hidden', timeout: 5_000 })
      } finally {
        await host.clipboard.write(before)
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
      const before = await host.clipboard.read()
      try {
        await host.clipboard.write('rechts')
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
          (await host.clipboard.read()) === 'Farbe', {
          timeoutMsg: 'Nach dem Bewegen der Maus kopierte der Rechtsklick die Markierung nicht.'
        })
        await pause(300)
        expect(await withoutMoves()).toBe('\x1b[200~rechts\x1b[201~')
      } finally {
        await host.clipboard.write(before)
      }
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
      const external = await host.mockShell('openUrl')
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
        await backToGrid()
      }
    })

    test('fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe', async () => {
      const script = join(project, 'start18.bat')
      await writeFile(script, '@echo off\r\necho Hallo\r\n')
      const openPath = await host.mockShell('openPath')
      const showItem = await host.mockShell('reveal')
      try {
        await openPath.resolveWith(null)
        await withDialogs(async ({ message }) => {
          await openProject()
          // Abbrechen: nichts startet, nichts wird gezeigt.
          await message.resolveWith(2)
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
          await message.resolveWith(0)
          await menuOf(explorerRow('start18.bat'))
          await chooseInEntryMenu('Im Standardprogramm öffnen')
          await waitForCalls(showItem, 1)
          expect(await openPath.calls()).toEqual([])

          // Erst „Öffnen“ startet sie.
          await message.resolveWith(1)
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
    const closeButtons = () => findAll('button[aria-label="Feld schließen"]')
    /** Die Randzone des ersten Feldes; beim Ziehen hat jedes Feld vier (app-rahmen/38). */
    const zone = (side) => find(`[data-zone="${side}"]`)
    /** Die Vorschau über dem Feld: Hier entstünde das neue. */
    const zoneTarget = (side) => find(`.zone-target[data-target="${side}"]`)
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

    /**
     * Beginnt, `row` zu ziehen, und bleibt über der Randzone des Feldes stehen, innerhalb
     * des äußeren Streifens von 28 px. Loslassen kommt später.
     */
    async function dragToEdge(row, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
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

    test('zeigt beim Ziehen an den Rand eine Vorschau und lässt das Vollbild bei Abbruch, wie es war', async () => {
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
      // Beim Ziehen: vier Zonen am Feld, die Vorschau rechts liegt darüber; die Session bleibt ganz.
      await expect(zone('right')).toBeVisible()
      await expect(zone('top')).toBeAttached()
      await expect(zone('bottom')).toBeAttached()
      await expect(zoneTarget('right')).toBeVisible()
      expect(await textOf(zoneTarget('right'))).toContain('Rechts öffnen')
      const now = await rects()
      expect(now.session.width).toBe(before.content.width)
      expect(await previews().count()).toBe(0)

      // Zone verlassen (Mitte des Terminals): keine Vorschau mehr.
      await pointer.move(before.content.x + before.content.width / 2, 300)
      await expect(find('.zone-target')).not.toBeAttached()
      // Auf die linke Seite: die Vorschau links.
      await pointer.move(before.content.x + 80, 300)
      await expect(zoneTarget('left')).toBeVisible()
      // Abbruch: außerhalb loslassen, im Baum, der nichts annimmt.
      await pointer.moveTo(find('.explorer'))
      await release()
      await expect(zone('left')).not.toBeAttached()
      await expect(find('.zone-target')).not.toBeAttached()
      expect((await rects()).session.width).toBe(before.content.width)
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

      // Auch geteilt hat jedes Feld seine vier Randzonen (app-rahmen/38). Losgelassen wird
      // im Baum, der nichts annimmt: Es bleibt bei zwei Feldern.
      await dragToEdge(fileRow(second), 'left')
      await expect(findAll('[data-zone="left"]')).toHaveCount(2)
      await pointer.moveTo(find('.explorer'))
      await release()
      expect(await previews().count()).toBe(1)
      await expect(find('[data-zone]')).not.toBeAttached()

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

    test('verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt', async () => {
      await runInBackground('geteilt6')
      await openProject()
      await tile().click()
      await attachStarted('geteilt6')
      await dragToEdge(fileRow('README.md'), 'right')
      await release()
      await expect(find('.file-preview')).toBeVisible()

      await backToGrid()
      await expect(tile()).toBeVisible()
      expect(await previews().count()).toBe(0)
      // Dieselbe Session öffnet sich wieder im Vollbild, ohne Teilung.
      await tile().click()
      await expect(terminalHost()).toBeVisible()
      const now = await rects()
      expect(now.session.width).toBe(now.content.width)
      expect(await previews().count()).toBe(0)
    })

    test('verschiebt den Teiler bis zur Mindestbreite von 240 px und beginnt jede Teilung bei 50/50', async () => {
      const divider = () => find('[role="separator"]:not([aria-controls="environment-explorer"])')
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
      // Auch nicht, solange das neue Feld erst eine Vorschau ist.
      await expect(divider()).not.toBeAttached()
      await release()
      await expect(find('.file-preview')).toBeVisible()
      await expect(divider()).toBeVisible()
      // Teiler auf 35 %: Die Session links schmaler, die Datei rechts breiter. 35 % bleiben auch im
      // kleinen Fenster der Canvas-Fälle (1008 px) über der Mindestbreite von 240 px.
      await dragDivider(0.35)
      await waitUntil(async () => {
        const { session, content } = await rects()
        return share(session, content) === 35
      })
      let now = await rects()
      expect(share(now.previews[0], now.content)).toBe(65)
      expect(Math.abs(now.previews[0].x - (now.content.x + now.content.width * 0.35))).toBeLessThanOrEqual(2)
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

      // Über die Grenze hinaus: Der Teiler bleibt an der Mindestbreite von 240 px stehen, auf beiden Seiten.
      await dragDivider(0.02)
      await waitUntil(async () => Math.abs((await rects()).session.width - 240) <= 1)
      await dragDivider(0.99)
      await waitUntil(async () => Math.abs((await rects()).previews[0].width - 240) <= 1)
      expect((await rects()).session.width).toBeGreaterThan(240)

      // Tastatursteuerung behält den Fokus am Teiler, auch neben einem Terminal; Home geht an die Grenze.
      await inPage(() => document.querySelector('[role="separator"]:not([aria-controls="environment-explorer"])').focus())
      await keys(Key.Home)
      const low = Number(await divider().getAttribute('aria-valuemin'))
      expect(Math.abs(low - (240 / now.content.width) * 100)).toBeLessThanOrEqual(1)
      await expect(divider()).toHaveAttribute('aria-valuenow', String(low))
      await keys(Key.ArrowRight)
      await expect(divider()).toHaveAttribute('aria-valuenow', String(low + 3))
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

  test.describe('Felder teilen und schließen (app-rahmen/38)', () => {
    const second = 'feld-zwei.md'
    const third = 'feld-drei.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')

    /** Hauptbereich, rollender Bereich und die Felder in ihrer Reihenfolge, gerundet. */
    const layoutBoxes = () => inPage(() => {
      const box = (element) => {
        const rect = element.getBoundingClientRect()
        return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }
      }
      const scroller = document.querySelector('.arrangement')
      return {
        area: box(scroller),
        scroll: { width: scroller.scrollWidth, height: scroller.scrollHeight, clientWidth: scroller.clientWidth, clientHeight: scroller.clientHeight },
        fields: [...document.querySelectorAll('section.field')].map((field) => ({ ...box(field), active: field.classList.contains('active') }))
      }
    })
    const near = (a, b) => Math.abs(a - b) <= 2

    /** Zieht `row` an den äußeren Rand des Hauptbereichs, 10 px vor der Kante, und bleibt dort. */
    async function dragToOuterEdge(row, side) {
      const { area } = await layoutBoxes()
      const at = {
        right: [area.x + area.width - 10, area.y + area.height / 2],
        bottom: [area.x + area.width / 2, area.y + area.height - 10]
      }[side]
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      // Gleich die erste Bewegung an den Rand trifft den Streifen, auch beim ersten Ziehen.
      await pointer.move(Math.round(at[0]), Math.round(at[1]))
      await pause(150)
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
    })

    test('teilt in zwei Richtungen zu drei Feldern; ✕ gibt den Platz an den Nachbarn', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(fields()).toHaveCount(1)
      try {
        // „Rechts daneben öffnen“ im Menü der Datei: rechts ein neues, aktives Feld.
        expect((await menuOf(fileRow(second))).map(([label]) => label)).toEqual(expect.arrayContaining(['Rechts daneben öffnen', 'Darunter öffnen']))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(fields()).toHaveCount(2)
        // „Darunter öffnen“: unter dem aktiven Feld, also rechts unten.
        await menuOf(fileRow(third))
        await chooseInEntryMenu('Darunter öffnen')
        await expect(fields()).toHaveCount(3)
      } finally {
        await restoreMenus()
      }
      const { area, fields: [left, top, bottom] } = await layoutBoxes()
      expect(near(left.height, area.height) && near(left.x, area.x)).toBe(true)
      expect(near(top.x, left.x + left.width) && near(bottom.x, top.x)).toBe(true)
      expect(near(bottom.y, top.y + top.height)).toBe(true)
      expect(bottom.active).toBe(true)
      // Je Teilung ein Teiler: senkrecht zwischen den Spalten, waagerecht zwischen den Zeilen.
      await expect(find('[role="separator"][aria-orientation="vertical"][aria-label="Teiler zwischen den Feldern"]')).toBeVisible()
      await expect(find('[role="separator"][aria-orientation="horizontal"]')).toBeVisible()
      await expect(find('section.field.active .file-preview h1')).toContainText(third, innerText)

      // ✕ des Feldes rechts oben: Sein Platz geht an das Feld darunter, das jetzt die ganze Höhe hat.
      await find(`section.field:nth-of-type(2) button[aria-label="Feld schließen"]`).click()
      await expect(fields()).toHaveCount(2)
      const after = await layoutBoxes()
      expect(near(after.fields[1].height, after.area.height)).toBe(true)
      await expect(find('section.field:nth-of-type(2) .file-preview h1')).toContainText(third, innerText)
      // Das letzte Feld bleibt im Vollbild, ohne ✕.
      await find(`section.field:nth-of-type(2) button[aria-label="Feld schließen"]`).click()
      await expect(fields()).toHaveCount(1)
      await expect(find('section.field button[aria-label="Feld schließen"]')).not.toBeAttached()
    })

    test('ein leeres Feld bietet Session, neue Session und Datei; Abbrechen lässt es leer', async () => {
      await openProject()
      await fileRow('README.md').click()
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      const empty = () => find('section.field.active')
      await expect(find('h1=Leeres Feld', empty())).toBeVisible()
      await expect(findAll('.choices button', empty())).toHaveText(['Session wählen', 'Neue Session', 'Datei wählen'])

      // Session wählen: das Raster-Popup für dieses Feld; Esc lässt das Feld leer.
      await find('button.choose-session', empty()).click()
      await expect(find('[role="dialog"][aria-label="Session für das leere Feld"]')).toBeVisible()
      await keys(Key.Escape)
      await expect(find('[role="dialog"][aria-label="Session für das leere Feld"]')).not.toBeAttached()
      await expect(find('h1=Leeres Feld', empty())).toBeVisible()

      // Datei wählen: die Dateisuche; die gewählte Datei kommt in dieses Feld.
      await find('button.choose-file', empty()).click()
      await expect(find('dialog.file-search input')).toBeFocused()
      await keys(Key.Escape)
      await expect(find('dialog.file-search')).not.toBeVisible()
      await expect(find('h1=Leeres Feld', empty())).toBeVisible()
      await find('button.choose-file', empty()).click()
      await keys('feld-zwei')
      await waitUntil(async () => (await textOf(find('dialog.file-search'))).includes(second))
      await keys(Key.Enter)
      await expect(find('section.field:nth-of-type(2) .file-preview h1')).toContainText(second, innerText)
      await expect(find('section.field:nth-of-type(1) .file-preview h1')).toContainText('README.md', innerText)
    })

    test('teilt mit Strg+Umschalt+D und U bis 13 Felder: Mindestgröße, der Hauptbereich rollt, das neue Feld ist zu sehen', async () => {
      await openProject()
      await fileRow('README.md').click()
      for (let count = 2; count <= 13; count++) {
        await goTo(count % 2 ? 'splitDown' : 'splitRight')
        await expect(fields()).toHaveCount(count)
      }
      const { area, scroll, fields: boxes } = await layoutBoxes()
      // Keine Grenze für die Zahl; keins kleiner als 240 × 160 px.
      expect(boxes).toHaveLength(13)
      for (const box of boxes) {
        expect(box.width).toBeGreaterThanOrEqual(239)
        expect(box.height).toBeGreaterThanOrEqual(159)
      }
      // Sieben Spalten zu 240 px brauchen mehr Platz, als da ist: Die Anordnung wird breiter und rollt.
      if (area.width < 7 * 240) expect(scroll.width).toBeGreaterThan(scroll.clientWidth)
      // Das neue, aktive Feld liegt im sichtbaren Teil.
      const active = boxes.find((box) => box.active)
      expect(active).toBeDefined()
      expect(active.x).toBeGreaterThanOrEqual(area.x - 2)
      expect(active.x + active.width).toBeLessThanOrEqual(area.x + area.width + 2)
      expect(active.y).toBeGreaterThanOrEqual(area.y - 2)
      expect(active.y + active.height).toBeLessThanOrEqual(area.y + area.height + 2)
      // Ein Klick ins erste Feld macht es aktiv; es rollt ins Bild.
      await inPage(() => document.querySelector('.arrangement').scrollTo(0, 0))
      await find('section.field:nth-of-type(1) .file-preview h1').click()
      await expect(find('section.field:nth-of-type(1)')).toHaveClass(/\bactive\b/)
    })

    test('am äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite', async () => {
      await openProject()
      await fileRow('README.md').click()
      await goTo('splitDown')
      await expect(fields()).toHaveCount(2)

      // Rechts außen: Vorschau und Spalte über die ganze Höhe, die Hälfte der Breite.
      await dragToOuterEdge(fileRow(second), 'right')
      await expect(find('.edge-target[data-target="outer-right"]')).toBeVisible()
      await expect(fields()).toHaveCount(2)
      await releaseInput()
      await expect(fields()).toHaveCount(3)
      let now = await layoutBoxes()
      const column = now.fields.find((box) => box.active)
      expect(near(column.height, now.area.height)).toBe(true)
      expect(near(column.x + column.width, now.area.x + now.area.width)).toBe(true)
      expect(near(column.width * 2, now.area.width)).toBe(true)

      // Unten außen: eine Zeile über die ganze Breite.
      await dragToOuterEdge(fileRow(third), 'bottom')
      await expect(find('.edge-target[data-target="outer-bottom"]')).toBeVisible()
      await releaseInput()
      await expect(fields()).toHaveCount(4)
      now = await layoutBoxes()
      const row = now.fields.find((box) => box.active)
      expect(near(row.width, now.area.width)).toBe(true)
      expect(near(row.y + row.height, now.area.y + now.area.height)).toBe(true)
      await expect(find('section.field.active .file-preview h1')).toContainText(third, innerText)
    })
  })

  test.describe('Mit der Tastatur durch die App (Feinschliff 13)', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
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
    const press = (keyCode, modifiers) => host.window.pressKey(projectName, keyCode, modifiers)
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

        // Strg+Umschalt+S: der Reiter „Sessions“ der Seitenleiste, der Fokus im Baum (sessions/42).
        await backToTerminal()
        await press('S', ctrlShift)
        await expect(find('#sidebar-tab-sessions')).toHaveAttribute('aria-selected', 'true')
        await waitUntil(() => inPage(() => !!document.activeElement?.closest('#session-tree')),
          { timeoutMsg: 'Der Fokus steht nicht im Session-Baum.' })
        // Strg+Umschalt+E: zurück zum Explorer, der Fokus in seinem Baum.
        await press('E', ctrlShift)
        await expect(find('#sidebar-tab-explorer')).toHaveAttribute('aria-selected', 'true')
        await waitUntil(() => inPage(() => !!document.activeElement?.closest('#sidebar-panel-explorer [role="tree"]')),
          { timeoutMsg: 'Der Fokus steht nicht im Explorer.' })

        // Strg+Umschalt+D: rechts ein neues, leeres Feld (app-rahmen/38); sein ✕ schließt es wieder.
        await backToTerminal()
        await press('D', ctrlShift)
        await expect(find('h1=Leeres Feld')).toBeVisible()
        await find('section.field.active button.close-pane').click()
        await expect(findAll('section.field')).toHaveCount(1)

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

    test('zeigt die Kürzel in den Tooltips', async () => {
      await runInBackground('tooltip13')
      await openProject()
      const mod = isMac ? 'Cmd' : 'Ctrl'
      await expect(find('.new-session')).toHaveAttribute('title',
        `Klick oder ${mod}+N startet sofort, Alt+Klick oder ${mod}+Shift+N öffnet die Optionen`)
      await tile().click()
      // Das Kürzel Strg+Umschalt+S gehört dem Reiter „Sessions“ der Seitenleiste (sessions/42).
      await expect(find('#sidebar-tab-sessions')).toHaveAttribute('title', `Sessions (${mod}+Shift+S)`)
      // Strg+Umschalt+D teilt rechts, Strg+Umschalt+U unten (app-rahmen/38); das ⋯-Menü nennt die Kürzel.
      await find('header.bar button.pane-more').click()
      await expect(find('.context-menu')).toContainText('Rechts teilen', innerText)
      await expect(find('.context-menu')).toContainText(`${mod}+Shift+D`, innerText)
      await expect(find('.context-menu')).toContainText(`${mod}+Shift+U`, innerText)
      await keys(Key.Escape)
      // Strg+Umschalt+G nennt der Knopf zurück der Listen „Beendet“ und „Archiv“; aus dem Vollbild gibt es nur noch das Kürzel.
      await backToGrid()
      await find('.list-buttons button:not([disabled])').click()
      await expect(listBack()).toHaveAttribute('title', `Zurück zu den Sessions (${mod}+Shift+G)`)
      await listBack().click()
      await expect(find('h1=Sessions')).toBeVisible()

      // Auf Englisch dieselben Kürzel.
      const chooseLanguage = (label) => host.menu.chooseRadio(label)
      const fixed = await host.language.get()
      await host.language.unset()
      try {
        await chooseLanguage('English')
        await expect(find('.new-session')).toHaveAttribute('title',
          `Click or press ${mod}+N to start right away. Alt+click or ${mod}+Shift+N opens the options.`)
        await expect(findAll('#sidebar-panel-sessions .view-row .name')).toHaveText(['All sessions', 'Feature Backlog'])
        await find('.list-buttons button:not([disabled])').click()
        await expect(listBack()).toHaveAttribute('title', `Back to sessions (${mod}+Shift+G)`)
        await listBack().click()
        await expect(find('h1=Sessions')).toBeVisible()
      } finally {
        await chooseLanguage('Deutsch')
        await host.language.set(fixed)
      }
    })
  })
  test.describe('Feld vorübergehend vergrößern (app-rahmen/42)', () => {
    const second = 'vergroessern-zwei.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const fields = () => findAll('section.field')
    const maximizeButton = (scope) => find('button.maximize-pane', scope)

    /** Der Hauptbereich und die Felder in ihrer Reihenfolge: Platz, ob sichtbar, ob aktiv. */
    const arrangement = () => inPage(() => {
      const box = (element) => {
        const rect = element.getBoundingClientRect()
        return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }
      }
      return {
        area: box(document.querySelector('.arrangement')),
        fields: [...document.querySelectorAll('section.field')].map((field) => ({
          ...box(field),
          hidden: getComputedStyle(field).visibility === 'hidden',
          active: field.classList.contains('active')
        })),
        dividers: document.querySelectorAll('[role="separator"][aria-label="Teiler zwischen den Feldern"]').length
      }
    })
    const near = (a, b) => Math.abs(a - b) <= 2
    const sameBox = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height)

    /** Zwei Felder: README.md links, die zweite Datei rechts (aktiv). */
    async function openTwoFields() {
      await openProject()
      await fileRow('README.md').click()
      await menuOf(fileRow(second))
      await chooseInEntryMenu('Rechts daneben öffnen')
      await expect(fields()).toHaveCount(2)
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
    })

    test('mit einem Feld gibt es keinen Knopf, und das Kürzel tut nichts', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(fields()).toHaveCount(1)
      await expect(find('button.maximize-pane')).not.toBeAttached()
      await goTo('maximize')
      const { fields: [only] } = await arrangement()
      expect(only.hidden).toBe(false)
      await expect(find('button.maximize-pane')).not.toBeAttached()
    })

    test('Kürzel und Knopf vergrößern das aktive Feld und stellen die Anordnung samt Teilerlage wieder her', async () => {
      await openTwoFields()
      const before = await arrangement()
      expect(before.dividers).toBe(1)
      const active = find('section.field.active')
      await expect(maximizeButton(active)).toHaveAttribute('aria-label', 'Vergrößern')

      // Kürzel: das aktive Feld füllt den Hauptbereich, das andere bleibt, wie es ist, nur unsichtbar.
      await goTo('maximize')
      const zoomed = await arrangement()
      expect(sameBox(zoomed.fields[1], zoomed.area)).toBe(true)
      expect(zoomed.fields[1].hidden).toBe(false)
      expect(zoomed.fields[0].hidden).toBe(true)
      expect(sameBox(zoomed.fields[0], before.fields[0])).toBe(true)
      expect(zoomed.dividers).toBe(0)
      await expect(maximizeButton(active)).toHaveAttribute('aria-label', 'Anordnung wiederherstellen')
      await expect(find('section.field.active .file-preview h1')).toContainText(second, innerText)

      // Derselbe Weg zurück: die Felder liegen wieder an ihrer Stelle.
      await goTo('maximize')
      expect(await arrangement()).toEqual(before)
      await expect(maximizeButton(active)).toHaveAttribute('aria-label', 'Vergrößern')

      // Der Knopf tut dasselbe.
      await maximizeButton(active).click()
      expect(sameBox((await arrangement()).fields[1], before.area)).toBe(true)
      await maximizeButton(active).click()
      expect(await arrangement()).toEqual(before)
    })

    test('Esc in einer Datei stellt die Anordnung wieder her, ohne ein Feld zu schließen', async () => {
      await openTwoFields()
      const before = await arrangement()
      await goTo('maximize')
      await expect(find('section.field.active button.maximize-pane')).toHaveAttribute('aria-label', 'Anordnung wiederherstellen')
      await keys(Key.Escape)
      await expect(find('section.field.active button.maximize-pane')).toHaveAttribute('aria-label', 'Vergrößern')
      await expect(fields()).toHaveCount(2)
      expect(await arrangement()).toEqual(before)
    })

    test('das Terminal im vergrößerten Feld passt seine Größe an und bleibt angehängt', async () => {
      // Eine Session läuft im Hintergrund, damit ihre Kachel ein Terminal hat.
      const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
      const others = JSON.parse(agents).filter(({ sessionId }) => sessionId !== idOf(3))
      await writeFile(agentsFile, JSON.stringify([...others,
        { sessionId: idOf(3), id: 'vergr03', kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }]))
      try {
        await maximizeTerminal()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })

    async function maximizeTerminal() {
      await openProject()
      await find('article.has-live').click()
      const terminal = find('.pane:not(.preview) .host')
      await expect(terminal).toBeVisible()
      const cols = () => inPage(() => document.querySelector('.pane:not(.preview) .host')?.minimapTerminal?.cols)
      await goTo('splitRight')
      await expect(fields()).toHaveCount(2)
      // Ein Klick ins Terminal macht sein Feld wieder aktiv.
      await terminal.click()
      await expect(find('section.field.active .pane:not(.preview) .host')).toBeVisible()
      const before = await waitUntil(cols)
      const boxBefore = await arrangement()
      await goTo('maximize')
      await waitUntil(async () => (await cols()) > before, { timeoutMsg: 'Das Terminal ist nicht breiter geworden.' })
      await expect(terminal).toBeVisible()
      await goTo('maximize')
      await waitUntil(async () => (await cols()) === before, { timeoutMsg: 'Das Terminal hat nach dem Wiederherstellen nicht seine alte Größe.' })
      expect(await arrangement()).toEqual(boxBefore)
    }

    test('Teilen hebt das Vergrößern auf', async () => {
      await openTwoFields()
      await goTo('maximize')
      await goTo('splitDown')
      await expect(fields()).toHaveCount(3)
      await expect(find('h1=Leeres Feld')).toBeVisible()
      const { fields: boxes } = await arrangement()
      expect(boxes.some(({ hidden }) => hidden)).toBe(false)
      const labels = await inPage(() => [...document.querySelectorAll('button.maximize-pane')].map((button) => button.getAttribute('aria-label')))
      expect(labels).toEqual(['Vergrößern', 'Vergrößern', 'Vergrößern'])
    })
  })
  test.describe('Feld an der Kopfzeile verschieben (app-rahmen/40)', () => {
    const second = 'verschieben-zwei.md'
    const third = 'verschieben-drei.md'
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const pane = (id) => `section[data-pane="${id}"]`
    /** Der Griff eines Feldes mit Datei: die Beschriftung in der Kopfzeile, keiner der Knöpfe. */
    const fileHandle = (id) => find(`${pane(id)} .file-label`)
    const order = () => inPage(() => [...document.querySelectorAll('section.field')].map((field) => field.getAttribute('data-pane')))
    /** Die IDs der Felder in Lesereihenfolge beim Start: Jedes Fenster zählt sie weiter, sie sind nicht fest. */
    const f = { a: '', b: '', c: '' }
    const near = (a, b) => Math.abs(a - b) <= 2

    /** Der Hauptbereich und jedes Feld nach seiner ID, gerundet. */
    const boxes = () => inPage(() => {
      const box = (element) => {
        const rect = element.getBoundingClientRect()
        return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }
      }
      return {
        area: box(document.querySelector('.arrangement')),
        fields: Object.fromEntries([...document.querySelectorAll('section.field')].map((field) => [field.getAttribute('data-pane'), {
          ...box(field),
          active: field.classList.contains('active'),
          hidden: getComputedStyle(field).visibility === 'hidden'
        }]))
      }
    })

    /** Drei Felder: README links (p1), rechts oben die zweite Datei (p2) und unten die dritte (p3, aktiv). */
    async function openThreeFields() {
      await openProject()
      await fileRow('README.md').click()
      try {
        await menuOf(fileRow(second))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(findAll('section.field')).toHaveCount(2)
        await menuOf(fileRow(third))
        await chooseInEntryMenu('Darunter öffnen')
        await expect(findAll('section.field')).toHaveCount(3)
      } finally {
        await restoreMenus()
      }
      ;[f.a, f.b, f.c] = await order()
    }

    /** Beginnt, das Feld `id` an seiner Kopfzeile zu ziehen, und bleibt über der Stelle stehen. */
    async function dragFieldTo(handle, x, y) {
      await pointer.moveTo(handle)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(Math.round(x), Math.round(y))
      await pause(150)
    }

    /** Eine Stelle in der Randzone `side` des Feldes `id`: innerhalb des Viertels, fern vom äußeren Streifen. */
    async function zoneOf(id, side) {
      const { fields: { [id]: box } } = await boxes()
      return {
        top: [box.x + box.width / 2, box.y + 40],
        bottom: [box.x + box.width / 2, box.y + box.height - 40],
        left: [box.x + 40, box.y + box.height / 2],
        right: [box.x + box.width - 40, box.y + box.height / 2],
        middle: [box.x + box.width / 2, box.y + box.height / 2]
      }[side]
    }

    test.beforeAll(async () => {
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
    })

    test.afterAll(async () => {
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
    })

    test('Kopfzeile auf die Randzone eines Feldes ziehen: Das Feld wandert, der alte Platz geht an den Nachbarn', async () => {
      await openThreeFields()
      // Dasselbe Feld, nur umgehängt: Dieses Element darf nach dem Verschieben nicht neu entstanden sein.
      await inPage((id) => { document.querySelector(`section[data-pane="${id}"] .file-preview`).keptElement = true }, f.c)
      const [x, y] = await zoneOf(f.a, 'top')
      await dragFieldTo(fileHandle(f.c), x, y)
      // Nur die anderen Felder zeigen ihre Randzonen; die Vorschau liegt über der Zone, geteilt wird erst beim Loslassen.
      await expect(find(`${pane(f.a)} .drop-zones`)).toBeVisible()
      await expect(find(`${pane(f.b)} .drop-zones`)).toBeAttached()
      await expect(find(`${pane(f.c)} .drop-zones`)).not.toBeAttached()
      await expect(find(`${pane(f.a)} .zone-target[data-target="top"]`)).toBeVisible()
      expect(await order()).toEqual([f.a, f.b, f.c])
      await releaseInput()

      await waitUntil(async () => (await order()).join() === [f.c, f.a, f.b].join())
      const { area, fields } = await boxes()
      // p3 liegt über p1 in der linken Spalte; p2, der Nachbar des alten Platzes, hat jetzt die ganze Höhe.
      expect(near(fields.p3.x, fields.p1.x) && near(fields.p3.width, fields.p1.width)).toBe(true)
      expect(near(fields.p3.y + fields.p3.height, fields.p1.y)).toBe(true)
      expect(near(fields.p2.height, area.height)).toBe(true)
      expect(fields.p3.active).toBe(true)
      await expect(find(`${pane(f.c)} .file-preview h1`)).toContainText(third, innerText)
      expect(await inPage((id) => document.querySelector(`section[data-pane="${id}"] .file-preview`).keptElement === true, f.c)).toBe(true)
      // Danach liegen keine Randzonen mehr über den Feldern.
      await expect(find('.drop-zones')).not.toBeAttached()
    })

    test('an den äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite; der alte Platz geht an den Nachbarn', async () => {
      await openThreeFields()
      // Links außen: p3 wird zur Spalte über die ganze Höhe.
      let { area } = await boxes()
      await dragFieldTo(fileHandle(f.c), area.x + 10, area.y + area.height / 2)
      await expect(find('.edge-target[data-target="outer-left"]')).toBeVisible()
      await releaseInput()
      await waitUntil(async () => (await order()).join() === [f.c, f.a, f.b].join())
      let now = await boxes()
      expect(near(now.fields.p3.height, now.area.height) && near(now.fields.p3.x, now.area.x)).toBe(true)
      expect(near(now.fields.p3.width * 3, now.area.width)).toBe(true)
      // p2 füllt, wo p3 war; p1 und p2 teilen sich den Rest, nebeneinander.
      expect(near(now.fields.p2.height, now.area.height)).toBe(true)

      // Unten außen: p1 wird zur Zeile über die ganze Breite.
      ;({ area } = now)
      await dragFieldTo(fileHandle(f.a), area.x + area.width / 2, area.y + area.height - 10)
      await expect(find('.edge-target[data-target="outer-bottom"]')).toBeVisible()
      await releaseInput()
      await waitUntil(async () => (await order()).join() === [f.c, f.b, f.a].join())
      now = await boxes()
      expect(near(now.fields.p1.width, now.area.width)).toBe(true)
      expect(near(now.fields.p1.y + now.fields.p1.height, now.area.y + now.area.height)).toBe(true)
      expect(near(now.fields.p2.y + now.fields.p2.height, now.fields.p1.y)).toBe(true)
      await expect(find(`${pane(f.a)} .file-preview h1`)).toContainText('README', innerText)
    })

    test('Loslassen in der Mitte eines Feldes, am eigenen Platz oder außerhalb ändert nichts; das Feld tauscht nicht', async () => {
      await openThreeFields()
      const before = await boxes()
      // Mitte von p1: keine Zone, keine Vorschau, kein Tauschen.
      const [mx, my] = await zoneOf(f.a, 'middle')
      await dragFieldTo(fileHandle(f.c), mx, my)
      await expect(find('.zone-target')).not.toBeAttached()
      await releaseInput()
      await pause(200)
      expect(await order()).toEqual([f.a, f.b, f.c])
      expect(await boxes()).toEqual(before)

      // Außerhalb des Hauptbereichs, über der Seitenleiste.
      await dragFieldTo(fileHandle(f.c), before.area.x - 60, before.area.y + 200)
      await releaseInput()
      await pause(200)
      expect(await order()).toEqual([f.a, f.b, f.c])
      expect(await boxes()).toEqual(before)

      // An die Randzone, an der es ohnehin liegt (p3 unter p2): nichts ändert sich.
      const [bx, by] = await zoneOf(f.b, 'bottom')
      await dragFieldTo(fileHandle(f.c), bx, by)
      await releaseInput()
      await pause(200)
      expect(await order()).toEqual([f.a, f.b, f.c])
      expect(await boxes()).toEqual(before)
      await expect(find('.drop-zones')).not.toBeAttached()
    })

    test('die Knöpfe der Kopfzeile starten kein Ziehen', async () => {
      await openThreeFields()
      const button = find(`${pane(f.c)} button.maximize-pane`)
      await pointer.moveTo(button)
      await pointer.down()
      await pointer.moveBy(40, 0)
      await pointer.moveBy(40, 0)
      await pause(150)
      await expect(find('.drop-zones')).not.toBeAttached()
      await releaseInput()
      expect(await order()).toEqual([f.a, f.b, f.c])
      await expect(find(`${pane(f.c)} button[aria-label="Feld schließen"]`)).toBeVisible()
    })

    test('der Griff hat einen Namen; mit einem Feld gibt es keinen', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(findAll('section.field')).toHaveCount(1)
      ;[f.a] = await order()
      await expect(find(`${pane(f.a)} header[data-pane-handle]`)).not.toBeAttached()
      await goTo('splitRight')
      await expect(findAll('section.field')).toHaveCount(2)
      ;[f.a, f.b] = await order()
      const handle = find(`${pane(f.a)} header[data-pane-handle]`)
      await expect(handle).toHaveAttribute('draggable', 'true')
      await expect(handle).toHaveAttribute('aria-label', 'Feld verschieben: Kopfzeile auf den Rand eines anderen Feldes ziehen')
      // Auch das leere Feld hat ihn.
      await expect(find(`${pane(f.b)} header[data-pane-handle]`)).toBeAttached()
    })

    test('Ziehen aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her', async () => {
      await openThreeFields()
      await goTo('maximize')
      let now = await boxes()
      expect(now.fields.p1.hidden).toBe(true)
      expect(near(now.fields.p3.width, now.area.width)).toBe(true)
      await pointer.moveTo(fileHandle(f.c))
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pause(150)
      now = await boxes()
      expect(Object.values(now.fields).some(({ hidden }) => hidden)).toBe(false)
      await expect(find(`${pane(f.c)} button.maximize-pane`)).toHaveAttribute('aria-label', 'Vergrößern')
      const [x, y] = await zoneOf(f.a, 'top')
      await pointer.move(Math.round(x), Math.round(y))
      await pause(150)
      await releaseInput()
      await waitUntil(async () => (await order()).join() === [f.c, f.a, f.b].join())
    })

    test('eine Session im Terminal wandert, ohne sich neu aufzubauen', async () => {
      const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
      const agents = await readFile(agentsFile, 'utf8')
      const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
      const others = JSON.parse(agents).filter(({ sessionId }) => sessionId !== idOf(3))
      await writeFile(agentsFile, JSON.stringify([...others,
        { sessionId: idOf(3), id: 'verschieben03', kind: 'background', status: 'idle', cwd: project, startedAt: Date.now() }]))
      try {
        await openProject()
        await find('article.has-live').click()
        const terminal = find('.pane:not(.preview) .host')
        await expect(terminal).toBeVisible()
        await goTo('splitRight')
        await expect(findAll('section.field')).toHaveCount(2)
        ;[f.a, f.b] = await order()
        await inPage(() => { document.querySelector('.pane:not(.preview) .host').keptElement = true })
        // Das Terminal (p1) auf die Randzone unten des leeren Feldes rechts (p2) ziehen.
        const [x, y] = await zoneOf(f.b, 'bottom')
        await dragFieldTo(find(`${pane(f.a)} .identity`), x, y)
        await expect(find(`${pane(f.b)} .zone-target[data-target="bottom"]`)).toBeVisible()
        await releaseInput()
        await waitUntil(async () => (await order()).join() === [f.b, f.a].join())
        const { fields } = await boxes()
        expect(near(fields.p1.y, fields.p2.y + fields.p2.height)).toBe(true)
        await expect(terminal).toBeVisible()
        expect(await inPage(() => document.querySelector('.pane:not(.preview) .host').keptElement === true)).toBe(true)
        await expect(find(`${pane(f.a)} .pane:not(.preview) .host`)).toBeAttached()
      } finally {
        await writeFile(agentsFile, agents)
      }
    })
  })

  test.describe('Jede Session und Datei nur in einem Feld (app-rahmen/39)', () => {
    const agentsFile = join(process.env.MINIMAP_E2E_ROOT, 'agents.json')
    const received = (attachId) =>
      readFile(join(process.env.MINIMAP_E2E_ROOT, `eingabe-${attachId}`), 'utf8')
    const idOf = (number) => `00000000-0000-4000-8000-00000000000${number}`
    const tileOf = (title) => find(`//article[.//h2[normalize-space(.)="${title}"]]`)
    const fields = () => findAll('section.field')
    const zone = (side) => find(`[data-zone="${side}"]`)
    const fileRow = (name) => find(`[role="treeitem"][title="${name}"]`)
    const second = 'einmal-zwei.md'
    const third = 'einmal-drei.md'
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

    /** Beginnt, `row` zu ziehen, und bleibt über der Randzone des Feldes am Rand stehen. */
    async function dragToEdge(row, side) {
      const content = await inPage(() => {
        const { x, width } = document.querySelector('.content').getBoundingClientRect()
        return { x: Math.round(x), width: Math.round(width) }
      })
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(x, 300)
      await pause(100)
    }

    /** Beginnt, `row` zu ziehen, und bleibt über dem äußeren Rand unten stehen. */
    async function dragToOuterBottom(row) {
      const area = await inPage(() => {
        const { x, y, width, height } = document.querySelector('.arrangement').getBoundingClientRect()
        return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
      })
      await pointer.moveTo(row)
      await pointer.down()
      await pointer.moveBy(12, 0)
      await pointer.move(Math.round(area.x + area.width / 2), Math.round(area.y + area.height - 10))
      await pause(150)
    }

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
      await writeFile(join(project, second), 'zwei')
      await writeFile(join(project, third), 'drei')
    })

    test.afterAll(async () => {
      await writeFile(agentsFile, agents)
      await rm(join(project, second), { force: true })
      await rm(join(project, third), { force: true })
    })

    test('Explorer: Eine Datei im Feld ist ausgegraut, nicht ziehbar und öffnet sich nicht zweimal', async () => {
      await openProject()
      await fileRow('README.md').click()
      await expect(fields()).toHaveCount(1)
      // Eine Datei im Vollbild steht schon in einem Feld: ausgegraut, mit dem Wort dazu.
      await expect(fileRow('README.md')).toHaveAttribute('aria-disabled', 'true')
      await expect(fileRow('README.md')).toHaveAttribute('draggable', 'false')
      await expect(fileRow('README.md')).toContainText('· im Feld', innerText)
      await expect(fileRow(second)).not.toHaveAttribute('aria-disabled', 'true')
      await expect(fileRow(second)).toHaveAttribute('draggable', 'true')
      try {
        await menuOf(fileRow(second))
        await chooseInEntryMenu('Rechts daneben öffnen')
        await expect(fields()).toHaveCount(2)
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await expect(fileRow(second)).toHaveAttribute('aria-disabled', 'true')

        // Ein Klick auf die Datei im ersten Feld macht dieses Feld aktiv: kein drittes Feld, kein Ersetzen.
        await fileRow('README.md').click({ force: true })
        await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
        await expect(fields()).toHaveCount(2)
        await expect(find('section.field:nth-of-type(2) .file-preview h1')).toContainText(second, innerText)

        // Im Menü: „Feld aktivieren“, „daneben“ und „darunter“ aus, Einfügen und Pfad kopieren bleiben.
        const items = await menuOf(fileRow(second))
        expect(items.find(([label]) => label === 'Feld aktivieren')?.[1]).not.toBe(false)
        expect(items.find(([label]) => label === 'Rechts daneben öffnen')?.[1]).toBe(false)
        expect(items.find(([label]) => label === 'Darunter öffnen')?.[1]).toBe(false)
        expect(items.map(([label]) => label)).toEqual(expect.arrayContaining(['In Session einfügen', 'Pfad kopieren']))
        await chooseInEntryMenu('Feld aktivieren')
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await expect(fields()).toHaveCount(2)

        // Eine Datei, die in keinem Feld steht: kein „Feld aktivieren“; ihr Klick ersetzt das aktive Feld.
        expect((await menuOf(fileRow(third))).map(([label]) => label)).not.toContain('Feld aktivieren')
      } finally {
        await restoreMenus()
      }
      await fileRow(third).click()
      await expect(fields()).toHaveCount(2)
      await expect(find('section.field.active .file-preview h1')).toContainText(third, innerText)
      await expect(find('section.field:nth-of-type(1) .file-preview h1')).toContainText('README', innerText)
      await expect(fileRow(second)).not.toHaveAttribute('aria-disabled', 'true')
      await expect(fileRow(third)).toHaveAttribute('aria-disabled', 'true')
    })

    test('Session-Baum: Eine Session im Feld ist ausgegraut; freie Sessions lassen sich an den Rand ziehen', async () => {
      await runInBackground()
      await openProject()
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await attachStarted('popup03')
      await sidebarTab('sessions').click()
      try {
        const inField = treeRow(sessionTitles.finished)
        await expect(inField).toHaveAttribute('aria-disabled', 'true')
        await expect(inField).toHaveAttribute('draggable', 'false')
        await expect(inField).toContainText('· im Feld', innerText)
        // Das Statuswort bleibt im Namen der Zeile.
        await expect(inField).toHaveAttribute('aria-label', /^Startseite entwerfen, .+, im Feld$/)
        const free = treeRow(sessionTitles.review)
        await expect(free).not.toHaveAttribute('aria-disabled', 'true')
        await expect(free).toHaveAttribute('draggable', 'true')

        // Eine freie Session an den Rand des Feldes ziehen: Vorschau erst darüber, geteilt wird beim Loslassen.
        await dragToEdge(free, 'right')
        await expect(zone('right')).toBeVisible()
        await expect(find('.zone-target[data-target="right"]')).toBeVisible()
        await expect(fields()).toHaveCount(1)
        await releaseInput()
        await expect(fields()).toHaveCount(2)
        await attachStarted('popup01')
        await expect(free).toHaveAttribute('aria-disabled', 'true')
        await expect(free).toContainText('· im Feld', innerText)

        // Ein Klick auf die Session im Feld macht ihr Feld aktiv, statt sie zu ersetzen oder zu verdoppeln.
        await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
        await inField.click({ force: true })
        await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
        await expect(fields()).toHaveCount(2)

        // Die Session aus dem fremden Terminal an den äußeren Rand: eine neue Zeile über die ganze Breite.
        const reading = treeRow(sessionTitles.active)
        await dragToOuterBottom(reading)
        await expect(find('.outer[data-outer="bottom"]')).toBeAttached()
        await releaseInput()
        await expect(fields()).toHaveCount(3)
        await expect(find('.reading')).toBeVisible()
      } finally {
        await sidebarTab('explorer').click()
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
    /** Die Felder der Anordnung, in ihrer Reihenfolge im Baum (app-rahmen/38). */
    const fields = () => findAll('section.field')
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

    /** Der Hauptbereich und die Felder von links nach rechts, mit dem, was sie zeigen. */
    const rects = () => inPage(() => {
      const box = (element) => {
        const rect = element?.getBoundingClientRect()
        return rect && { x: Math.round(rect.x), width: Math.round(rect.width) }
      }
      const shows = (field) =>
        field.querySelector('.reading') ? 'reading' : field.querySelector('.file-preview') ? 'file' : field.querySelector('.fullscreen') ? 'terminal' : 'empty'
      return {
        content: box(document.querySelector('.content')),
        fields: [...document.querySelectorAll('section.field')].map((field) => ({ ...box(field), shows: shows(field) }))
      }
    })

    const isHalf = (box, content, side) =>
      Math.abs(box.width * 2 - content.width) <= 2 &&
      Math.abs(box.x - (side === 'left' ? content.x : content.x + content.width / 2)) <= 2

    /** Beginnt, die Kachel zu ziehen, und bleibt über der Randzone des Feldes stehen. */
    async function dragCardToEdge(number, side) {
      const { content } = await rects()
      const x = side === 'left' ? content.x + 80 : content.x + content.width - 80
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

    test('graut die offene Session aus und lässt sie nicht ziehen', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await expect(card(3)).toHaveAttribute('aria-disabled', 'true')
      await expect(card(3)).toHaveAttribute('draggable', 'false')
      await expect(card(1)).toHaveAttribute('aria-disabled', 'false')

      await dragCardToEdge(3, 'right')
      await expect(zone('right')).not.toBeAttached()
      await release()
      await expect(fields()).toHaveCount(1)
      await keys(Key.Escape)
    })

    test('teilt zwei Sessions und aktiviert über den Session-Baum das andere Feld', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(1, 'right')
      // Das Popup ist weg, über dem Feld die Vorschau; geteilt wird erst beim Loslassen.
      await expect(popup()).not.toBeVisible()
      await expect(zone('right')).toBeVisible()
      await expect(find('.zone-target[data-target="right"]')).toBeVisible()
      await expect(fields()).toHaveCount(1)
      await release()

      await expect(fields()).toHaveCount(2)
      await expect(popup()).not.toBeAttached()
      await attachStarted('popup01')
      const split = await rects()
      expect(isHalf(split.fields[0], split.content, 'left')).toBe(true)
      expect(isHalf(split.fields[1], split.content, 'right')).toBe(true)
      // Der Knopf steht in jeder Kopfzeile und bleibt bedienbar: Es gibt immer Platz zum Teilen (app-rahmen/38).
      const buttons = pickerButtons()
      await expect(buttons).toHaveCount(2)
      for (const button of await buttons.all()) {
        await expect(button).not.toHaveAttribute('aria-disabled', 'true')
        await expect(button).toBeEnabled()
      }

      // Das neue Feld ist aktiv.
      await expect(fields().nth(1)).toHaveClass(/\bactive\b/)
      await keys('x')
      await waitUntil(async () => (await received('popup01')).includes('x'))
      expect(await received('popup03')).toBe('')
      // Die bereits daneben geöffnete Session bleibt in ihrem Feld: Ihr Klick im Session-Baum aktiviert sie dort.
      await sidebarTab('sessions').click()
      try {
        await treeRow(sessionTitles.finished).click({ force: true })
        await expect(fields().nth(0)).toHaveClass(/\bactive\b/)
        await expect(fields()).toHaveCount(2)
        expect(await rects()).toEqual(split)
        await keys('k')
        await waitUntil(async () => (await received('popup03')).includes('k'))
        expect(await received('popup01')).not.toContain('k')
      } finally {
        await sidebarTab('explorer').click()
      }

      // Im Popup sind jetzt beide Sessions ausgegraut.
      await pickerButtons().nth(0).click()
      await expect(card(1)).toHaveAttribute('aria-disabled', 'true')
      await expect(card(3)).toHaveAttribute('aria-disabled', 'true')
      await keys(Key.Escape)
      await expect(popup()).not.toBeAttached()

      // ✕ des zweiten Feldes: Das erste ist wieder Vollbild, die andere Session bleibt angehängt.
      await findAll('button[aria-label="Feld schließen"]').nth(1).click()
      await expect(fields()).toHaveCount(1)
      const whole = await rects()
      expect(whole.fields[0].width).toBe(whole.content.width)
      await backToGrid()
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
      await expect(fields()).toHaveCount(2)
      await attachStarted('popup03')
      let now = await rects()
      expect(now.fields.map(({ shows }) => shows)).toEqual(['terminal', 'file'])
      expect(isHalf(now.fields[1], now.content, 'right')).toBe(true)
      expect(isHalf(now.fields[0], now.content, 'left')).toBe(true)
      await backToGrid()

      // Session 2 läuft in einem fremden Terminal: Leseansicht.
      await tileOf(sessionTitles.finished).click()
      await expect(find('.pane:not(.preview) .host')).toBeVisible()
      await pickerButtons().nth(0).click()
      await dragCardToEdge(2, 'right')
      await release()
      await expect(find('.reading')).toBeVisible()
      now = await rects()
      expect(now.fields.map(({ shows }) => shows)).toEqual(['terminal', 'reading'])
      expect(isHalf(now.fields[1], now.content, 'right')).toBe(true)
      expect(isHalf(now.fields[0], now.content, 'left')).toBe(true)
    })

    test('wählt im Popup eine Seite des Feldes, aus dem es kam, auch unten', async () => {
      await openFirst()
      await pickerButtons().nth(0).click()
      await card(1).click()
      await expect(find('.placement button[data-edge="bottom"]')).toBeEnabled()
      await find('.placement button[data-edge="bottom"]').click()
      await expect(fields()).toHaveCount(2)
      await attachStarted('popup01')
      const boxes = await inPage(() => [...document.querySelectorAll('section.field')].map((field) => {
        const { y, height } = field.getBoundingClientRect()
        return { y: Math.round(y), height: Math.round(height) }
      }))
      // Untereinander, je die Hälfte der Höhe.
      expect(boxes[1].y).toBe(boxes[0].y + boxes[0].height)
      expect(Math.abs(boxes[0].height - boxes[1].height)).toBeLessThanOrEqual(1)
      await expect(find('[role="separator"][aria-orientation="horizontal"]')).toBeVisible()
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
      // Die Kachel fasst sie in einer Zeile zusammen; Namen und Status stehen im Tooltip.
      await expect(tileList()).toHaveText('2 Subagents · 1 läuft', innerText)
      expect((await tileList().getAttribute('title')).split('\n')).toEqual([
        'Explore · Dateien suchen · läuft',
        `${hostile} · fertig`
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
      await waitForText(tileList, '30 Subagents · 1 läuft')
      // Die laufenden stehen im Tooltip oben.
      expect((await tileList().getAttribute('title')).split('\n')[0]).toMatch(/^general-purpose · Aufgabe 29 .* · läuft$/)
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
    const firstHit = () => find('[role="option"][aria-selected="true"]', search())

    /** „Datei suchen“ im Menü. Echte Tasten erreichen das Menü von macOS nicht. */
    const chooseInMenu = () => host.menu.click(['Datei', 'Datei suchen …'], { window: projectName })
      .then(({ accelerator }) => accelerator)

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
      await mkdir(join(project, 'viele'), { recursive: true })
      await Promise.all([
        ...Array.from({ length: 150 }, (_, n) =>
          writeFile(join(project, 'viele', `eintrag-${n}.txt`), '')),
        writeFile(join(project, 'viele', 'zuletzt-ziel.txt'), 'Ziel')
      ])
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

    test('zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎', async () => {
      await openProject()
      // Das native Menü lässt sich nicht bedienen: Der Hauptprozess merkt es sich.
      await host.contextMenu.capture()
      const menuOf = async (title) => {
        await host.contextMenu.forget()
        await tileOf(title).click({ button: 'right' })
        await waitUntil(() => host.contextMenu.captured())
        return host.contextMenu.items()
      }
      try {
        expect(await menuOf(sessionTitles.review))
          .toContainEqual(['Umbenennen: Im Terminal /rename tippen.', false])
      } finally {
        await host.contextMenu.restore()
      }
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
      // Umbenennen steht im ⋯-Menü der Kopfzeile (app-rahmen/38); *frei* gilt erst nach fünf Sekunden.
      const pencil = find('[role="menuitem"]=Umbenennen …')
      // Das offene Menü folgt dem Stand: Der Eintrag wird bedienbar, ohne es neu zu öffnen.
      await find('header.bar button.pane-more').click()
      await expect(pencil).toBeVisible()
      await expect(pencil).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
      await pencil.click()
      await enterName('Aus der Kopfzeile')
      await expect(find('h1=Aus der Kopfzeile')).toBeVisible()
      expect(await received()).toBe('/rename Aus der Kopfzeile\r')

      await backToGrid()
      await expect(pencilOf('Aus der Kopfzeile'))
        .toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 })
      await pencilOf('Aus der Kopfzeile').click()
      await enterName('Aus der Kachel')
      await expect(sessionHeading('Aus der Kachel')).toBeVisible()
      expect(await received())
        .toBe('/rename Aus der Kopfzeile\r/rename Aus der Kachel\r')
    })
  })

  test.describe('Projekt einrichten (setup-onboarding/01)', () => {
    const folder = (name) => join(process.env.MINIMAP_E2E_ROOT, name)
    const setupDialog = () => find('dialog[open].setup-dialog')
    /** Öffnet einen Ordner über „Ordner öffnen“ mit ersetzter Auswahl. */
    const openOther = async (path) => {
      await startPage()
      await withDialogs(async ({ choose }) => {
        await pick(choose, path)
        await openFolder().click()
      })
      return switchToNewWindow([startWindow], environmentReady)
    }
    const submit = () => find('button[type="submit"]', setupDialog())
    /** Der Haken „Danach eine Einrichtungs-Session starten“ (setup-onboarding/02). */
    const sessionToggle = () => find('.session-choice input[type="checkbox"]', setupDialog())
    const settingsFile = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')
    /** Schaltet in `settings.json` das Öffnen von selbst ein oder aus; die übrigen Einstellungen bleiben. */
    const autoOffer = async (on) => {
      const settings = JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}'))
      await writeFile(settingsFile, JSON.stringify({ ...settings, setupAutoOffer: on }))
    }
    test.beforeAll(() => autoOffer(true))
    test.afterAll(() => autoOffer(false))

    test('startet nach dem Einrichten die Einrichtungs-Session (setup-onboarding/02)', async () => {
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

    test.beforeAll(() => mkdir(other, { recursive: true }))
    // Alle Fälle hier beginnen auf der Startseite.
    test.beforeEach(() => startPage())

    test('öffnet nach der Ordnerwahl die Umgebung und schließt die Startseite', async () => {
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, project)
        await openFolder().click()
        await switchToProjectWindow()
        expect(await message.calls()).toEqual([])
      })
    })

    test('zeigt „Dieser Ordner lässt sich nicht öffnen.“ im Fenster und ohne System-Dialog, auf der Startseite wie in der Umgebung', async () => {
      const missing = join(process.env.MINIMAP_E2E_ROOT, 'gibt-es-nicht')
      const cannotOpen = 'Dieser Ordner lässt sich nicht öffnen.'
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, missing)
        await openFolder().click()
        // Als Hinweis auf der Startseite, nicht als Dialog des Systems (Feinschliff 16, U8).
        await expect(find('.start .window-notice')).toContainText(cannotOpen, innerText)
        expect(await message.calls()).toEqual([])
        await expectWindows(startTitle)

        const first = await openProject()
        await pick(choose, missing)
        await switchFolder().click()
        await expect(find('.operation-stack .window-notice')).toContainText(cannotOpen, innerText)
        expect(await message.calls()).toEqual([])
        expectOnlyWindows(first)
        await expectWindows(projectName)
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
        await expect(find('.empty-raster h2')).toHaveText('Noch keine Sessions', innerText)
        await expect(find('.empty-raster p')).toHaveText(
          'Schickst du eine Session im Terminal mit /bg in den Hintergrund, erscheint sie hier von selbst.', innerText)
        await expect(find('.empty-raster p code')).toHaveText('/bg', innerText)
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
  })
})
