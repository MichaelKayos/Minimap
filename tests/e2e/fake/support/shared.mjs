import { chmod, mkdir, readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { projectName, sessionTitles } from '../../fixtures/fixtures.mjs'
import {
  expect,
  find,
  findAll,
  inPage,
  page,
  screenshot,
  switchTo,
  waitUntil,
  windows,
  e2eRoot
} from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'

export const project = join(e2eRoot, projectName)
export const projectCard = () => find(`button*=${projectName}`)
export const explorerRow = (name) => find(`[role="treeitem"]*=${name}`)
export const sessionHeading = (title) => find(`h2=${title}`)
/**
 * Gehe zu › … im Menü, für das aktuelle Fenster, wie das Kürzel es auslöst. Synthetische
 * Tasten erreichen die Kürzel des Menüs nicht.
 */
export const goTo = (command) => host.menu.clickIdOnPage(`go-${command}`, page())
/**
 * „Zurück zu den Sessions“ (Strg+Umschalt+G): aus dem Vollbild dorthin, wo es geöffnet wurde,
 * sonst ins Raster. Die Leiste mit dem Knopf über dem Vollbild gibt es nicht mehr.
 */
export const backToGrid = () => goTo('backToGrid')
/** „Gehe zu → Feature Backlog“, wie der Eintrag „Feature Backlog“ über dem Session-Baum. */
export const showFeatures = () => goTo('features')
/** Der Knopf zurück ins Raster auf den Seiten „Beendet“ und „Archiv“. */
export const listBack = () => find('.session-list button.back')
/** Ein Reiter der Seitenleiste. Er gilt je Ordner: Wer „Sessions“ wählt, stellt danach den Explorer wieder ein. */
export const sidebarTab = (name) => find(`#sidebar-tab-${name}`)
/** Eine Zeile im Session-Baum der Seitenleiste. */
export const treeRow = (title) => find(`#session-tree li[aria-label^="${title}, "]`)
/** Lage und Größe von Kopfzeile und Terminal-Rahmen der Session im Vollbild. */
export const rectsOfSession = () =>
  inPage(() =>
    ['.fullscreen:not(.hidden) .bar', '.fullscreen:not(.hidden) .terminal-frame'].map((selector) => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect()
      return { selector, x, y, width, height }
    })
  )
/** Der Live-Bereich des Fensters (T17). Versteckt, deshalb über textContent. */
export const liveText = () => inPage(() => document.querySelector('#live-region')?.textContent ?? '')
export const expectLive = (text) =>
  waitUntil(async () => (await liveText()) === text, { timeoutMsg: `Live-Bereich sagt nicht „${text}“` })
/** Wie oft ein Text in allen Live-Bereichen der Seite steht. */
export const timesAnnounced = (text) =>
  inPage(
    (wanted) =>
      [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live]')].reduce(
        (count, region) => count + ((region.textContent ?? '').split(wanted).length - 1),
        0
      ),
    text
  )
/** Ein Eintrag der Listen „Beendet“ und „Archiv“; sein Knopf trägt Name, Datum und letzte Nachricht. */
export const listEntry = (title) => find(`//li[.//span[contains(@class, "name") and normalize-space(.)="${title}"]]`)
export const endedButton = () => find('button*=Beendet (')
/**
 * Ordner wechseln im Fenster des Projekts: „Datei → Ordner öffnen …“ ersetzt das Fenster.
 * Den Knopf in der Seitenleiste gibt es seit app-rahmen/31 nicht mehr; der Umschalter
 * der Titelzeile (29) öffnet daneben, statt zu ersetzen.
 */
export const switchFolder = () => ({
  click: () => host.menu.click(['Datei', 'Ordner öffnen …'], { window: projectName })
})
export const openFolder = () => find('button*=Ordner öffnen')
export const startTitle = 'Minimap'
export const isWindows = process.platform === 'win32'
export const isMac = process.platform === 'darwin'
/** „Im Finder zeigen“ heißt je System anders. */
export const showInFolder = isWindows
  ? 'Im Datei-Explorer zeigen'
  : isMac
    ? 'Im Finder zeigen'
    : 'Im Dateimanager zeigen'

/**
 * Sperrt das Schreiben eines Tickets und gibt das Entsperren zurück. Minimap ersetzt
 * die Datei über eine temporäre Datei im selben Ordner. Unter Linux und macOS
 * verhindert das ein schreibgeschützter Ordner; unter Windows greift `chmod` an
 * Ordnern nicht, dort scheitert das Ersetzen an der schreibgeschützten Datei.
 */
export async function lockTicket(file) {
  const target = isWindows ? file : dirname(file)
  await chmod(target, isWindows ? 0o444 : 0o555)
  return () => chmod(target, isWindows ? 0o666 : 0o755)
}

/**
 * Das Rechtsklick-Menü einer Zeile im Baum. Das Menü steht im Hauptprozess und
 * lässt sich nicht anklicken; darum fängt der Test `popup` ab und liest die
 * Einträge. Danach `restoreMenus` aufrufen.
 */
export const insertLabel = 'In Session einfügen'
/** Mit einem Ziel nennt der Eintrag die Session: „In „…“ einfügen“ (app-rahmen/39). */
const isInsertLabel = (label) => label === insertLabel || /^In „.+“ einfügen$/.test(label)
/** Der wählbare Eintrag „In … einfügen“ in den Einträgen eines Menüs, sonst `undefined`. */
export const enabledInsert = (items) => items.find(([label, enabled]) => isInsertLabel(label) && enabled)?.[0]
export async function menuOf(row) {
  await host.contextMenu.capture()
  // Eine ausgegraute Zeile (aria-disabled) lässt Playwright sonst nicht anklicken; die Maus kann es.
  await row.click({ button: 'right', force: true })
  await waitUntil(() => host.contextMenu.captured())
  return host.contextMenu.items()
}
/** Wählt im zuletzt abgefangenen Menü einen Eintrag. */
export const chooseInEntryMenu = (label) => host.contextMenu.choose(label)
export const restoreMenus = () => host.contextMenu.restore()

/**
 * Markiert den Inhalt des ersten Elements zu `selector`, kopiert ihn über die
 * echte Zwischenablage und gibt den Text zurück. Die Zwischenablage ist danach
 * wieder wie vorher.
 */
export async function copyContents(selector) {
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
export const windowTitles = () => host.window.titles()

export async function expectWindows(...titles) {
  const expected = JSON.stringify(titles.sort())
  let seen
  await waitUntil(
    async () => {
      seen = JSON.stringify(await windowTitles())
      return seen === expected
    },
    { timeoutMsg: `Erwartete Fenster: ${expected}` }
  ).catch((error) => {
    throw new Error(`${error.message}, offen: ${seen}`)
  })
}

/**
 * Zählt, wie oft die App das Fenster nach vorn holt. Ob es danach den Fokus hat,
 * hängt davon ab, welches Programm gerade vorn ist. Die gelieferte Funktion
 * wartet auf den ersten Aufruf.
 */
export async function watchFocus(title) {
  await host.window.countFocus(title)
  return () =>
    waitUntil(async () => (await host.window.focusCalls()) > 0, {
      timeoutMsg: `Das Fenster „${title}“ wurde nicht nach vorn geholt.`
    })
}

/** Wechselt in das Fenster, das nicht zu `known` gehört, und wartet auf `ready`. */
export async function switchToNewWindow(known, ready) {
  const isNew = (candidate) => !candidate.isClosed() && !known.includes(candidate)
  // Ohne `await` dazwischen: Ein Fenster, das zwischen beiden Zeilen entstünde, meldet Playwright erst danach.
  const handle =
    windows().find(isNew) ??
    // Ein neuer Renderer braucht unter Windows unter Last länger als eine
    // Abfrage im offenen Fenster. Es gilt dieselbe Frist wie beim App-Start.
    (await host.window.next({ predicate: isNew, timeout: 30_000 }).catch((cause) => {
      throw new Error('Es wurde kein neues Fenster geöffnet.', { cause })
    }))
  await switchTo(handle)
  await expect(find(ready)).toBeVisible()
  return handle
}

// Die Zähler fehlen ohne Sessions (Feinschliff 10). „Beendet (n)“ steht, sobald die Liste geladen ist.
export const environmentReady = 'button*=Beendet ('

/** Datei → Startseite. Der Menüeintrag wirkt auch, wenn ein anderes Fenster vorn ist. */
export async function showStartPage() {
  const known = windows()
  await host.menu.click(['Datei', 'Startseite'])
  return switchToNewWindow(known, 'h1=Startseite')
}

/** Führt `run` mit ersetzter Ordnerauswahl und ersetzten Meldungen aus. */
export async function withDialogs(run) {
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

export const pick = (choose, path) => choose.resolveWith(path)

export async function waitForCalls(mock, count) {
  await waitUntil(async () => (await mock.calls()).length >= count, { timeoutMsg: `Erwartet waren ${count} Aufrufe.` })
}

const diagnosticsReady = (action) => host.menu.enabled(action)
// Chromium wartet auf seine Kindprozesse, bevor Start und Export bestätigt sind.
const diagnosticsTimeout = 25_000

export async function recordDiagnostics() {
  await host.menu.clickId('diagnostics-start')
  const directory = await host.paths.userData()
  await waitUntil(() => diagnosticsReady('diagnostics-stop'), {
    timeout: diagnosticsTimeout,
    timeoutMsg: 'Die Diagnoseaufzeichnung ist noch nicht gestartet.'
  })
  return directory
}

export async function saveDiagnostics(directory) {
  await host.menu.clickId('diagnostics-stop')
  await waitUntil(() => diagnosticsReady('diagnostics-start'), {
    timeout: diagnosticsTimeout,
    timeoutMsg: 'Der Diagnoseexport hat das Menü nicht wieder freigegeben.'
  })
  const root = join(directory, 'diagnostics')
  const folders = (await readdir(root, { withFileTypes: true })).filter((item) => item.isDirectory())
  const trace = join(
    root,
    folders
      .map((item) => item.name)
      .sort()
      .at(-1) ?? ''
  )
  const events = (await readFile(join(trace, 'operations.jsonl'), 'utf8'))
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  return { trace, events }
}

/** Bilder für ein Ticket unter `.scratch`, nur mit MINIMAP_E2E_ASSETS. */
export async function assetShot(name) {
  const directory = process.env.MINIMAP_E2E_ASSETS
  if (!directory) return
  await mkdir(directory, { recursive: true })
  await capture(name, directory)
}

export async function capture(name, directory = process.env.MINIMAP_E2E_SCREENSHOTS) {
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

export const preview = () => find('[aria-label="Inhalt der Datei"]')
export const coloredCode = () => find('.code span[style*="color"]', preview())

/**
 * Schließt alle Felder außer dem aktiven, damit Fälle, die eine Vorschau nach der anderen prüfen,
 * genau eine behalten. Eine Datei aus dem Explorer öffnet in der Detailansicht (GLOSSARY.md): ein
 * Feld (`.detail`) ohne Nachbarn, dann ist nichts zu schließen. Neben dem aktiven Feld stehen
 * andere nur in einer geteilten Anordnung.
 */
export async function closeOtherFields() {
  // Erst wenn das Feld der Datei steht, gibt es etwas zu schließen.
  await expect(find('section.field.active, section.field.detail')).toBeAttached()
  const others = () => findAll('section.field:not(.active) button[aria-label="Feld schließen"]')
  while ((await others().count()) > 0) await others().first().click()
  await expect(findAll('section.field')).toHaveCount(1)
}
export async function expectGrid() {
  // Die Anordnung bleibt hinter dem Raster stehen, nur unsichtbar (app-rahmen/43).
  await expect(preview()).not.toBeVisible()
  await expect(sessionHeading(sessionTitles.active)).toBeVisible()
}

export const copyWholePreview = () => copyContents('[aria-label="Inhalt der Datei"]')
