// Gerüst der E2E-Suite mit Playwright: startet Minimap über `_electron`, merkt
// sich das aktuelle Fenster und bietet CDP, Tastatur und Selektoren mit derselben
// Bedeutung wie bisher unter WebdriverIO. Was im Hauptprozess geschieht (Menüs,
// Zwischenablage, Fenster, Ersatz von Electron-APIs), kapselt `driver.mjs`.
// Ein Worker teilt sich eine App über alle Spec-Dateien; scheitert ein Fall, startet Playwright
// einen neuen Worker und damit die App neu (siehe docs/electron-testing.md).
import { _electron, expect, test as base } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { answerQuitQuestion } from './quit-question.mjs'
import { impactClosing, impactLaunched, impactTestEnded, impactTestStarted } from './impact.mjs'
import { forwardLogs } from './forward-logs.mjs'
import { definedEnvironment, hasEnded, killHard, killTree } from './app-process.mjs'
import { reportIntervention, runningCase } from './interventions.mjs'
import { explainLaunchFailure, profileOwners } from './profile-holder.mjs'
import * as caseErrors from './logged-errors.mjs'
import { caseErrorOutcome } from '../../../scripts/lib/e2e-log-errors.mjs'
import { resetProfile } from '../../../scripts/lib/e2e-profile.mjs'
import { freeProfile, launchWithin, startWithRetry, withExtraTime } from '../../../scripts/lib/e2e-start.mjs'
import { saveTexts, watchTexts } from './seen-texts.mjs'
import { selector } from './selector.mjs'
import { beginCaseTrace, finishCaseTrace, startTracing, suspendCaseTrace } from './trace.mjs'
import { fixWindowSize } from './window-size.mjs'

export { expect }

const root = process.env.MINIMAP_E2E_ROOT
if (!root) throw new Error('Starte die Suite mit npm run test:e2e.')
/** Das Verzeichnis dieses Laufs (Testprofil, Projekte, Protokolle); der Läufer setzt es. */
export const e2eRoot = root
const stage = process.env.MINIMAP_E2E_STAGE ?? 'fake'
/** Die Messung (terminal/62) läuft wie die zweite Stufe mit der echten Plattform. */
const real = stage === 'real' || stage === 'latenz'

/** Das Testprofil, das sich alle Starts dieses Laufs teilen. */
const profile = join(e2eRoot, 'profile')

/** Wie bisher `waitforTimeout`: so lange warten Selektoren und `waitUntil`. */
const defaultTimeout = 10_000

// ---------------------------------------------------------------------------
// App und Fenster

/**
 * Zustand der laufenden App dieses Workers. `launchedAt`: wann das Gerüst sie gestartet hat. `child`: ihr Prozess;
 * `app.process()` wirft, sobald nach einem Absturz die Verbindung fort ist.
 */
/** @type {{ app: import('@playwright/test').ElectronApplication | undefined, child: import('node:child_process').ChildProcess | undefined, current: import('@playwright/test').Page | undefined, launchedAt: number | undefined, stopLogs: () => void }} */
const session = { app: undefined, child: undefined, current: undefined, launchedAt: undefined, stopLogs: () => {} }

/**
 * Was ein Start höchstens kostet: zweimal die Fristen für Prozess und Fenster, dazwischen das Ende des ersten Prozesses.
 * Der laufende Fall, Hook oder Aufbau des Workers bekommt es für die Dauer des Starts dazu (`withTime`).
 */
const startTime = 300_000
/** Ebenso das Ende nach einem Absturz: 20 s Warten, dann das harte Ende. */
const crashTime = 80_000
/** Die Frist für Aufbau und Abbau des Workers, ohne die Zeit eines Eingriffs. */
const workerTime = process.platform === 'win32' ? 100_000 : 70_000

/**
 * Startet Minimap; läuft der Start in die Frist, genau einmal neu (scripts/lib/e2e-start.mjs, testarchitektur/96).
 * @param {() => void} keepTime wenn der Fall die Zeit des Starts dazubekommt
 * @param {Record<string, string>} [env]
 * @param {string[]} [args]
 */
function launch(keepTime, env = {}, args = []) {
  return startWithRetry({
    ...hardEnd(() => session.app),
    start: () => startOnce(env, args),
    report: (message) => {
      reportIntervention(message)
      keepTime()
    }
  })
}

/**
 * Gibt dem laufenden Fall, Hook oder Aufbau des Workers für `run` mehr Zeit (`withExtraTime`). `limit`: seine Frist,
 * ohne Angabe die des Falls. Ein Fall, der schon in seine Frist lief, bekommt nichts mehr: Die Zeit ginge an seinen Abbau.
 * @template T
 * @param {number} extra
 * @param {(keep: () => void) => Promise<T>} run
 * @param {number} [limit]
 * @returns {Promise<T>}
 */
function withTime(extra, run, limit) {
  const running = runningCase()
  const over = () => running?.status === 'timedOut'
  if (!running?.timeout || over()) return run(() => {})
  /** @param {number} ms */
  const set = (ms) => {
    if (!over()) running.setTimeout(ms)
  }
  return withExtraTime({ limit: limit ?? running.timeout, set }, extra, run)
}

/**
 * Die Schritte für ein hartes Ende (`freeProfile`), nur für Prozesse, die das Gerüst gestartet hat. `appOf`: die App,
 * falls es eine gibt; kam sie beim Start nicht hoch, hat Playwright ihren Prozess schon beendet. Was sie ab hier noch
 * protokolliert, ist eine Folge des Beendens (etwa ein mit ihr beendetes Hilfsprogramm) und zählt nicht zum Fall.
 * @param {() => import('@playwright/test').ElectronApplication | undefined} appOf
 */
const hardEnd = (appOf) => ({
  end: async () => {
    const app = appOf()
    session.app = undefined
    session.current = undefined
    if (!app || !session.child) return
    session.stopLogs()
    await killHard(session.child)
  },
  holders: () => profileOwners(profile),
  kill: async (/** @type {number[]} */ pids) => void (await Promise.all(pids.map(killTree))),
  pause
})

/**
 * Ein Versuch, Minimap mit dem Testprofil zu starten, wie zuvor der Electron-Dienst von WebdriverIO.
 * `env`: Variablen nur für diesen Start, etwa `MINIMAP_E2E_TRAY` (app-rahmen/79); `args`: Schalter nur für diesen
 * Start, etwa `--safe-mode` (erweiterungen/12).
 * @param {Record<string, string>} env
 * @param {string[]} args
 */
async function startOnce(env, args) {
  // MINIMAP_E2E_OUT: ein anderer Bau, etwa für den Vergleich zweier Fassungen bei der Messung.
  const out =
    process.env.MINIMAP_E2E_OUT ?? resolve(import.meta.dirname, `../../../${real ? 'out-e2e-real' : 'out-e2e'}`)
  const entry = join(out, 'main', 'index.js')
  session.launchedAt = Date.now()
  // MINIMAP_E2E_SCALE: eine andere Skalierung des Bildschirms, etwa 1.5 für die Aufnahmen (design-studio/14).
  const options = {
    args: [
      entry,
      `--user-data-dir=${profile}`,
      `--force-device-scale-factor=${process.env.MINIMAP_E2E_SCALE ?? '1'}`,
      ...args
    ],
    env: { ...definedEnvironment(), ...env }
  }
  const app = await launchWithin((timeout) => _electron.launch({ ...options, timeout }), 30_000).catch(async (error) =>
    Promise.reject(await explainLaunchFailure(error, profile))
  )
  const background = process.env.MINIMAP_E2E_BACKGROUND === '1'
  session.stopLogs = forwardLogs(app)
  if (process.env.MINIMAP_E2E_FOCUS_EMULATION === '1' || background) {
    app.windows().forEach(emulateFocus)
    app.on('window', emulateFocus)
  }
  session.app = app
  session.child = app.process()
  impactLaunched(app)
  await startTracing(app)
  await fixWindowSize(app)
  // Ein neuer Windows-Renderer brauchte unter Last bis zu 60 s (performance/06).
  const first = await app.firstWindow({ timeout: process.platform === 'win32' ? 60_000 : 30_000 })
  session.current = first
  if (!background) await first.bringToFront()
  return app
}

/** Beendet die App; hängt sie, endet der Prozess hart. */
async function shutdown() {
  const app = session.app
  session.app = undefined
  session.current = undefined
  pressed.keys.clear()
  pressed.buttons.clear()
  if (!app) return
  let process
  try {
    process = app.process()
  } catch {
    // Nach einem Absturz des Hauptprozesses ist auch die Verbindung fort: nichts mehr zu beenden.
    return
  }
  // Ein abgestürzter Hauptprozess (`host.process.crashMain`) ist fort: nichts zu fragen, nichts zu schließen.
  if (hasEnded(process)) return
  await impactClosing()
  // Endet die App mitten in einem Fall (`restartApp`), gehört ihr Teil des Traces noch zu ihm. Von einem
  // abgestürzten Hauptprozess ist nichts mehr zu holen: Dann fehlt der Teil.
  await suspendCaseTrace(app)
  try {
    await answerQuitQuestion(app)
  } catch (error) {
    // Endete er erst währenddessen, gibt es nichts mehr zu beenden.
    if (hasEnded(process)) return
    throw error
  }
  const closed = app.close().then(
    () => true,
    () => false
  )
  const inTime = await Promise.race([closed, new Promise((done) => setTimeout(() => done(false), 15_000))])
  if (inTime || hasEnded(process)) return
  // Nur im Protokoll: Mit Tray und laufender Shell geschieht das auch im gewollten Ablauf (Journey „Fenster schließen“).
  console.warn('[harness] Die App endete nicht binnen 15 s und wird hart beendet.')
  await freeProfile(hardEnd(() => app))
}

/**
 * Die laufende Electron-App (Playwright `ElectronApplication`). Nicht exportiert:
 * Der Treiber (`driver.mjs`) greift nur über `evaluateMain`, `nextWindow` und
 * `windowIdOf` darauf zu (testing/15, testing/23; `tests/lint/harnessRestriction in eslint.config.js`).
 */
function electronApp() {
  if (!session.app) throw new Error('Die App läuft nicht.')
  return session.app
}

/** Das aktuelle Fenster; Selektoren, `evaluate` und Tastatur wirken hier. */
export function page() {
  if (!session.current) throw new Error('Kein aktuelles Fenster.')
  return session.current
}

/** Alle offenen Fenster in der Reihenfolge ihres Öffnens (früher `getWindowHandles`). */
export function windows() {
  return electronApp()
    .windows()
    .filter((candidate) => !candidate.isClosed())
}

/**
 * Macht `target` zum aktuellen Fenster und holt es nach vorn, wie früher
 * `switchToWindow` über ChromeDriver. Ohne Fokus kommen Tasten nicht an.
 */
export async function switchTo(target) {
  if (target.isClosed()) throw new Error('Das Fenster ist geschlossen.')
  session.current = target
  if (process.env.MINIMAP_E2E_BACKGROUND !== '1') await target.bringToFront()
  return target
}

/**
 * Prüft, dass genau diese Fenster in dieser Reihenfolge offen sind (früher
 * `expect(await browser.getWindowHandles()).toEqual([...])`). Fenster nie mit
 * `toEqual` vergleichen: Das vergleicht die Objekte von Playwright Feld für Feld.
 */
export function expectOnlyWindows(...expected) {
  const open = windows()
  expect(open.length, 'Zahl der offenen Fenster').toBe(expected.length)
  open.forEach((candidate, index) => expect(candidate === expected[index], `Fenster ${index + 1}`).toBe(true))
}

/** Schließt das aktuelle Fenster (früher `closeWindow`). */
export async function closeCurrentWindow() {
  const closing = page()
  await closing.close()
  session.current = windows()[0]
}

/**
 * Klickt einen Knopf, der sein eigenes Fenster schließt. Playwright meldet sonst
 * „Target page … has been closed“, wenn das Fenster noch während des Klicks zugeht
 * (WebDriver kümmerte das nicht). Nur dieser Fall wird geschluckt.
 */
export async function clickClosingWindow(locator) {
  const closing = page()
  try {
    await locator.click()
  } catch (error) {
    if (!closing.isClosed() || !/has been closed/.test(String(error instanceof Error ? error.message : error)))
      throw error
  }
}

/**
 * Wann die laufende App gestartet wurde, in ms seit 1970. Ihr Profil und ihre
 * Protokolle teilt sie nach `restartApp` mit den Apps davor (testing/27).
 */
export const launchedAt = () => session.launchedAt

/**
 * Beendet die App und startet sie mit demselben Profil neu (früher `reloadSession`), mit `args` als Schaltern;
 * `whileClosed` läuft, solange die App zu ist. `afterCrash`: Der Fall ließ den Hauptprozess abstürzen; `afterExit`: Die App
 * muss von selbst enden, sonst scheitert der Fall.
 * @param {{ afterCrash?: boolean, afterExit?: boolean, env?: Record<string, string>, args?: string[], whileClosed?: () => Promise<void> }} [options]
 */
export async function restartApp({ afterCrash = false, afterExit = false, env = {}, args = [], whileClosed } = {}) {
  if (afterCrash) await withTime(crashTime, endCrashedApp)
  if (afterExit) {
    const process = electronApp().process()
    await waitUntil(() => hasEnded(process), { timeout: 20_000, timeoutMsg: 'Die App endete nicht von selbst.' })
  }
  await shutdown().then(whileClosed)
  await withTime(startTime, (keepTime) => launch(keepTime, env, args))
}

/**
 * Wartet auf das Ende des absichtlich abgestürzten Hauptprozesses. Hängt er (etwa unter Last am Absturzbericht), beendet
 * ihn das Gerüst hart, und der Fall geht weiter: Er prüft, was nach dem Absturz geschieht, und ob der Prozess an
 * `process.crash()` oder am harten Beenden stirbt, macht dafür keinen Unterschied. Beides kommt ohne Aufräumen der App.
 * Der Eingriff steht im Ergebnis des Laufs (testarchitektur/96).
 * @param {() => void} keepTime
 */
async function endCrashedApp(keepTime) {
  const app = electronApp()
  const { child } = session
  const ended = await waitUntil(() => !child || hasEnded(child), { timeout: 20_000 }).catch(() => false)
  if (ended) return
  reportIntervention('Der absichtlich abgestürzte Hauptprozess endete nicht binnen 20 s und wurde hart beendet.')
  keepTime()
  if (!(await freeProfile(hardEnd(() => app))))
    throw new Error('Der absichtlich abgestürzte Hauptprozess ließ sich nicht beenden.')
}

/**
 * Startet die App eines Workers. Nach einem gescheiterten Fall startet Playwright einen neuen: Er beginnt mit dem Profil,
 * wie die Stufe es anlegte, damit kein Rest den nächsten Fall stört (scripts/lib/e2e-profile.mjs, testarchitektur/96).
 * @param {boolean} afterFailure
 */
const launchForWorker = (afterFailure) =>
  withTime(
    startTime,
    async (keepTime) => {
      if (afterFailure) {
        keepTime()
        await resetProfile(e2eRoot, { ...hardEnd(() => session.app), report: reportIntervention })
      }
      await launch(keepTime)
    },
    workerTime
  )

/**
 * Führt `fn` im Hauptprozess aus. Nur für das Gerüst und den Treiber (`driver.mjs`);
 * Fälle gehen über `host.*` (testing/15).
 */
export function evaluateMain(fn, arg) {
  return electronApp().evaluate(fn, arg)
}

/** Das nächste neue Fenster, auf das `predicate` passt. Ohne `async`, damit kein Fenster verpasst wird. */
export function nextWindow({ predicate, timeout }) {
  return electronApp().waitForEvent('window', { predicate, timeout })
}

/** Die ID des Fensters, das `target` zeigt (im Hauptprozess `BrowserWindow.fromId`). */
export async function windowIdOf(target) {
  return (await electronApp().browserWindow(target)).evaluate((window) => window.id)
}

/** Führt `fn` im aktuellen Fenster aus, mit genau einem Argument. */
export function inPage(fn, arg) {
  return page().evaluate(fn, arg)
}

/**
 * Nach einem Navigationsversuch, den die App in `will-navigate` verhindert: Chromium
 * meldet Playwright den Beginn, aber kein Ende, und Playwright wartet vor jeder
 * Aktion im Fenster darauf. Ein `replaceState` auf dieselbe Adresse ändert nichts
 * an der Seite und schließt den offenen Versuch für Playwright ab.
 */
export async function settleBlockedNavigation() {
  await page().evaluate(() => history.replaceState(history.state, '', location.href))
}

// ---------------------------------------------------------------------------
// Warten, Tastatur, CDP

/**
 * Wartet, bis `condition` etwas Wahres liefert, und gibt es zurück. Wirft die
 * Bedingung, zählt das als „noch nicht“; nach Ablauf steht der letzte Fehler dabei.
 * @returns {Promise<any>}
 */
export async function waitUntil(
  /** @type {() => unknown} */ condition,
  /** @type {{ timeout?: number, interval?: number, timeoutMsg?: string }} */
  { timeout = defaultTimeout, interval = 100, timeoutMsg } = {}
) {
  const end = Date.now() + timeout
  let last
  for (;;) {
    try {
      const result = await condition()
      if (result) return result
      last = undefined
    } catch (error) {
      last = error
    }
    if (Date.now() >= end) {
      const message = timeoutMsg ?? `waitUntil: Bedingung nach ${timeout} ms nicht erfüllt`
      throw new Error(last ? `${message} (zuletzt: ${last instanceof Error ? last.message : String(last)})` : message)
    }
    await pause(interval)
  }
}

export const pause = (ms) => new Promise((done) => setTimeout(done, ms))

/** Tastennamen für `keys` (Playwright-Namen). */
export const Key = Object.freeze({
  Alt: 'Alt',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  ArrowUp: 'ArrowUp',
  Backspace: 'Backspace',
  Ctrl: 'Control',
  Control: 'Control',
  Delete: 'Delete',
  End: 'End',
  Enter: 'Enter',
  Escape: 'Escape',
  Home: 'Home',
  Meta: 'Meta',
  PageDown: 'PageDown',
  PageUp: 'PageUp',
  Shift: 'Shift',
  Space: 'Space',
  Tab: 'Tab'
})
const namedKeys = new Set(Object.values(Key))
const modifiers = new Set(['Alt', 'Control', 'Meta', 'Shift'])

/**
 * Tippt wie früher `browser.keys`: Jeder Wert ist ein Tastenname aus `Key` oder
 * Text, der Zeichen für Zeichen getippt wird. Umschalt, Strg, Alt und Meta bleiben
 * bis zum Ende gedrückt, so wirken `keys(Key.Ctrl, 'v')` und `keys(Key.Shift, Key.Enter)`
 * als Kürzel.
 */
export async function keys(...values) {
  const keyboard = page().keyboard
  const held = []
  try {
    for (const value of values.flat()) {
      if (modifiers.has(value)) {
        await keyboard.down(value)
        held.push(value)
      } else if (namedKeys.has(value)) {
        await keyboard.press(value === 'Space' ? ' ' : value)
      } else {
        await typeText(keyboard, value)
      }
    }
  } finally {
    for (const value of held.reverse()) await keyboard.up(value)
  }
}

/** Text Zeichen für Zeichen: druckbares ASCII als Taste, alles andere wie in `typeForeign`. */
async function typeText(keyboard, text) {
  for (const character of Array.from(text)) {
    if (/^[\x20-\x7e]$/.test(character)) await keyboard.press(character)
    else await typeForeign(character)
  }
}

/**
 * Ein Zeichen ohne Taste der US-Belegung (etwa „ü“). Playwright kennt dafür keine
 * Taste; wie der ChromeDriver kommt es als keydown mit `key` und Text an, damit
 * auch Code es sieht, der auf keydown hört.
 */
async function typeForeign(character) {
  const event = { key: character, text: character, unmodifiedText: character }
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...event })
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: character })
}

/** Gedrückte Tasten und Maustasten, für `releaseInput` (früher `releaseActions`). */
const pressed = { keys: new Set(), buttons: new Set() }
/** @type {('left' | 'middle' | 'right')[]} */
const buttonNames = ['left', 'middle', 'right']

/** Hält eine Taste gedrückt, bis `releaseKey` oder `releaseInput` (früher `action('key').down(…).perform(true)`). */
export async function holdKey(key) {
  await page().keyboard.down(key)
  pressed.keys.add(key)
}

export async function releaseKey(key) {
  await page().keyboard.up(key)
  pressed.keys.delete(key)
}

/**
 * Die Maus im aktuellen Fenster, mit Position für relative Bewegungen (früher
 * `browser.action('pointer')`). Koordinaten gelten im Fenster wie `origin: 'viewport'`.
 * `duration` (ms) wird zu Zwischenschritten, wie bei WebdriverIO.
 */
export const pointer = {
  x: 0,
  y: 0,
  async move(x, y, { duration = 0 } = {}) {
    const steps = Math.max(1, Math.round(duration / 16))
    await page().mouse.move(x, y, { steps })
    this.x = x
    this.y = y
  },
  /** Relativ zur letzten Position (früher `origin: 'pointer'`). */
  moveBy(dx, dy, options) {
    return this.move(this.x + dx, this.y + dy, options)
  },
  /** Zur Mitte des Elements, verschoben um `x`/`y` (früher `origin: element`). */
  async moveTo(locator, /** @type {{ x?: number, y?: number, duration?: number }} */ { x = 0, y = 0, duration } = {}) {
    const center = await centerOf(locator)
    return this.move(center.x + x, center.y + y, { duration })
  },
  /** `button`: 0 links, 1 Mitte, 2 rechts, wie bei WebdriverIO, oder Playwright-Namen. */
  async down({ button = 0 } = {}) {
    const name = (typeof button === 'number' ? buttonNames[button] : button) ?? 'left'
    await page().mouse.down({ button: name })
    pressed.buttons.add(name)
  },
  async up({ button = 0 } = {}) {
    const name = (typeof button === 'number' ? buttonNames[button] : button) ?? 'left'
    await page().mouse.up({ button: name })
    pressed.buttons.delete(name)
  }
}

/** Lässt alle über `pointer.down` und `holdKey` gedrückten Tasten los (früher `releaseActions`). */
export async function releaseInput() {
  for (const button of [...pressed.buttons]) await pointer.up({ button })
  for (const key of [...pressed.keys]) await releaseKey(key)
}

/**
 * Position für Playwrights `click`/`dblclick`/`hover` (`position` zählt ab der
 * linken oberen Ecke) aus einem Versatz zur Mitte, wie ihn WebdriverIO 9 nahm.
 */
export async function fromCenter(locator, { x = 0, y = 0 } = {}) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Das Element hat keine Lage.')
  return { x: box.width / 2 + x, y: box.height / 2 + y }
}

const cdpSessions = new WeakMap()

/**
 * Laufen mehrere Apps zugleich auf einem Bildschirm (tests/e2e/parallel.mjs), nehmen sie
 * sich gegenseitig den Fokus des Systems, und Tasten oder Fokusprüfungen gehen ins Leere.
 * Mit `MINIMAP_E2E_FOCUS_EMULATION=1` hält Chromium jedes Fenster für fokussiert. Die
 * Emulation gilt, solange die CDP-Sitzung lebt; `cdp()` benutzt dieselbe weiter.
 */
async function emulateFocus(target) {
  try {
    const client = await target.context().newCDPSession(target)
    cdpSessions.set(target, client)
    await client.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  } catch (error) {
    console.warn('Fokus-Emulation nicht gesetzt', error instanceof Error ? error.message : error)
  }
}

/** Sendet ein CDP-Kommando an das aktuelle Fenster (früher `browser.sendCommand`). */
export async function cdp(method, params = {}) {
  const target = page()
  let client = cdpSessions.get(target)
  if (!client) {
    client = await target.context().newCDPSession(target)
    cdpSessions.set(target, client)
  }
  return client.send(method, params)
}

/** Speichert ein Bildschirmfoto des aktuellen Fensters (früher `saveScreenshot`). */
export function screenshot(path) {
  return page().screenshot({ path })
}

// ---------------------------------------------------------------------------
// Selektoren mit der Bedeutung aus WebdriverIO

/** Das erste passende Element im aktuellen Fenster oder in `within` (früher `$`). */
export function find(text, within) {
  return (within ?? page()).locator(selector(text)).first()
}

/** Alle passenden Elemente im aktuellen Fenster oder in `within` (früher `$$`). */
export function findAll(text, within) {
  return (within ?? page()).locator(selector(text))
}

/**
 * Das erste Element mit dieser Rolle und diesem zugänglichen Namen im aktuellen Fenster oder in
 * `within`, wie der Nutzer es sieht (Playwright `getByRole`, Name genau). In Journeys der Weg,
 * Elemente zu finden (docs/e2e-teststrategie.md).
 * @param {Parameters<import('@playwright/test').Page['getByRole']>[0]} role
 * @param {string | RegExp} name
 * @param {import('@playwright/test').Locator | import('@playwright/test').Page} [within]
 * @returns {import('@playwright/test').Locator}
 */
export function byRole(role, name, within) {
  return (within ?? page()).getByRole(role, { name, exact: true }).first()
}

/**
 * Option für `toHaveText` und `toContainText`: vergleicht den sichtbaren Text
 * (innerText) wie früher WebdriverIO, nicht textContent.
 */
export const innerText = Object.freeze({ useInnerText: true })

/** Ob mindestens ein Element passt, ohne zu warten (früher `isExisting()`). */
export async function exists(locator) {
  return (await locator.count()) > 0
}

/**
 * Nachdem `claude-fehlt` im Testprofil entfernt ist: wartet, bis die Prüfung im
 * Hintergrund fertig ist, und prüft nach einem Fehler in der Fehlerbehebung neu
 * (app-rahmen/32). Ohne Fehler tut es nichts.
 */
export async function ensureClaude() {
  await waitUntil(async () => ['ok', 'failed'].includes(await find('.app-frame').getAttribute('data-claude')), {
    timeoutMsg: 'Die Prüfung von Claude Code endete nicht.'
  })
  if (!(await exists(find('button.claude-warning')))) return
  await find('button.claude-warning').click()
  await find('dialog.claude-troubleshoot button.retry').click()
  await expect(find('button.claude-warning')).not.toBeAttached()
}

/** Mittelpunkt eines Elements im Fenster, etwa für `page().mouse.move`. */
async function centerOf(locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Das Element hat keine Lage.')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// ---------------------------------------------------------------------------
// Testgerüst: eine App je Worker, Fehlerbild und gesehene Texte je Fall

/** Was am Ende des laufenden Falls freigegeben wird, nach seinen `afterEach` (`atTestEnd`). */
const testEnd = []

/**
 * Läuft am Ende des laufenden Falls, nach den `afterEach` aller Describe-Blöcke, auch nach einem Fehler.
 * Etwa für eine Sperre, die der Fall bis zuletzt hält (tests/e2e/support/clipboard.mjs).
 * @param {() => Promise<void>} release
 */
export function atTestEnd(release) {
  testEnd.push(release)
}

/** Journeys nach Jobs (tests/e2e/jobs/) haben 120 s, die Eigenschaften und die übrigen Stufen 45 s (playwright.config.mjs). */
const journey = /[\\/]e2e[\\/]jobs[\\/]/
const journeyTimeout = 120_000

/** Besteht die Ausgangslage „claude fehlt“ (tests/e2e/fixtures/fixtures.mjs)? */
const claudeMissing = () => existsSync(join(e2eRoot, 'claude-fehlt'))

export const test = base.extend(
  /** @type {*} */ ({
    minimapApp: [
      // oxlint-disable-next-line no-empty-pattern -- Playwright liest die Fixture-Abhängigkeiten aus dem Muster.
      async ({}, use, workerInfo) => {
        try {
          await launchForWorker(workerInfo.workerIndex > 0)
          caseErrors.noteClaudeBetweenCases({ claudeMissing: claudeMissing() })
          await use(session)
        } finally {
          await shutdown()
        }
      },
      { scope: 'worker', auto: true, timeout: workerTime }
    ],
    // Je Fall: gesehene Texte (MINIMAP_E2E_SEEN, Feinschliff 23), die Fehler im Protokoll
    // (support/logged-errors.mjs) und bei einem Fehler ein Bild und der Trace (support/trace.mjs).
    // Der Abbau läuft nach den afterEach der Describe-Blöcke, wie früher `afterTest`.
    minimapTest: [
      // oxlint-disable-next-line no-empty-pattern -- Playwright liest die Fixture-Abhängigkeiten aus dem Muster.
      async ({}, use, testInfo) => {
        if (journey.test(testInfo.file)) testInfo.setTimeout(journeyTimeout)
        if (process.env.MINIMAP_E2E_SEEN) await watchTexts(session.app).catch(() => {})
        await impactTestStarted(testInfo.file)
        await beginCaseTrace(session.app, testInfo)
        await caseErrors.awaitFirstPoll(session, claudeMissing(), waitUntil)
        caseErrors.beginCaseErrors({ claudeMissing: claudeMissing() })
        try {
          await use()
        } finally {
          await impactTestEnded()
          for (const release of testEnd.splice(0).reverse())
            await release().catch((error) => console.warn(`Freigabe am Ende des Falls: ${error?.message ?? error}`))
        }
        if (process.env.MINIMAP_E2E_SEEN) await saveTexts(session.app, stage, testInfo.title).catch(() => {})
        await caseErrors.drainLogs(session.app)
        // Ein übersprungener Fall (`test.fixme` zur Laufzeit) meldet seine Fehler nur (scripts/lib/e2e-log-errors.mjs).
        const skipped = testInfo.status === 'skipped'
        const errors = caseErrors.finishCaseErrors({ skipped, claudeMissing: claudeMissing() })
        const failedBefore = testInfo.status !== testInfo.expectedStatus
        const outcome = caseErrorOutcome({
          hasErrors: errors.length > 0,
          failedBefore,
          skipped,
          onlyWarn: caseErrors.errorsOnlyWarn
        })
        if (outcome === 'warn') console.warn(errors.join('\n'))
        // Unerwartete Fehler im Protokoll lassen einen sonst grünen Fall scheitern (testarchitektur/75), mit Trace und Bild.
        const errorFailure = outcome === 'fail'
        const failed = failedBefore || errorFailure
        // Den Trace (testarchitektur/73) behält nur ein gescheiterter Fall, als Anhang `trace` im Bericht.
        await finishCaseTrace(session.app, testInfo, failed)
        if (failed) await saveFailureImage(testInfo)
        if (errorFailure) throw new Error(errors.join('\n'))
      },
      { auto: true }
    ]
  })
)

/** Das Bild des aktuellen Fensters nach einem gescheiterten Fall, unter MINIMAP_E2E_ARTIFACTS. */
async function saveFailureImage(testInfo) {
  const name = testInfo.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '')
  try {
    await mkdir(process.env.MINIMAP_E2E_ARTIFACTS ?? '', { recursive: true })
    await screenshot(join(process.env.MINIMAP_E2E_ARTIFACTS ?? '', `${name}.png`))
  } catch (error) {
    console.warn('Fehlerbild konnte nicht gespeichert werden', error instanceof Error ? error.message : error)
  }
}
