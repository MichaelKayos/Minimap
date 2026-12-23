// Gerüst der E2E-Suite mit Playwright: startet Minimap über `_electron`, merkt
// sich das aktuelle Fenster und bietet CDP, Tastatur und Selektoren mit derselben
// Bedeutung wie bisher unter WebdriverIO. Was im Hauptprozess geschieht (Menüs,
// Zwischenablage, Fenster, Ersatz von Electron-APIs), kapselt `driver.mjs`.
// Ein Worker teilt sich eine App über alle Spec-Dateien; scheitert ein Fall, startet Playwright
// einen neuen Worker und damit die App neu (siehe docs/electron-testing.md).
import { _electron, expect, test as base } from '@playwright/test'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { impactClosing, impactLaunched, impactTestEnded, impactTestStarted } from './impact.mjs'
import { forwardLogs } from './forward-logs.mjs'
import { explainLaunchFailure } from './profile-holder.mjs'
import { beginCaseErrors, drainLogs, errorsOnlyWarn, finishCaseErrors } from './logged-errors.mjs'
import { caseErrorOutcome } from '../../../scripts/lib/e2e-log-errors.mjs'
import { saveTexts, watchTexts } from './seen-texts.mjs'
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

/** Wie bisher `waitforTimeout`: so lange warten Selektoren und `waitUntil`. */
const defaultTimeout = 10_000

// ---------------------------------------------------------------------------
// App und Fenster

/** Zustand der laufenden App dieses Workers. `launchedAt`: wann das Gerüst sie gestartet hat. */
/** @type {{ app: import('@playwright/test').ElectronApplication | undefined, current: import('@playwright/test').Page | undefined, launchedAt: number | undefined }} */
const session = { app: undefined, current: undefined, launchedAt: undefined }

/** Die Umgebung dieses Prozesses ohne die Namen, die keinen Wert haben (Playwright nimmt nur Texte). */
function definedEnvironment() {
  /** @type {Record<string, string>} */
  const env = {}
  for (const [name, value] of Object.entries(process.env)) if (value !== undefined) env[name] = value
  return env
}

/**
 * Startet Minimap mit dem Testprofil, wie zuvor der Electron-Dienst von WebdriverIO.
 * `env`: Variablen nur für diesen Start, etwa `MINIMAP_E2E_TRAY` (app-rahmen/79); `args`: Schalter nur für diesen
 * Start, etwa `--safe-mode` (erweiterungen/12).
 * @param {Record<string, string>} [env]
 * @param {string[]} [args]
 */
async function launch(env = {}, args = []) {
  // MINIMAP_E2E_OUT: ein anderer Bau, etwa für den Vergleich zweier Fassungen bei der Messung.
  const out =
    process.env.MINIMAP_E2E_OUT ?? resolve(import.meta.dirname, `../../../${real ? 'out-e2e-real' : 'out-e2e'}`)
  const entry = join(out, 'main', 'index.js')
  session.launchedAt = Date.now()
  const profile = join(e2eRoot, 'profile')
  // MINIMAP_E2E_SCALE: eine andere Skalierung des Bildschirms, etwa 1.5 für die Aufnahmen (design-studio/14).
  const app = await _electron
    .launch({
      args: [
        entry,
        `--user-data-dir=${profile}`,
        `--force-device-scale-factor=${process.env.MINIMAP_E2E_SCALE ?? '1'}`,
        ...args
      ],
      env: { ...definedEnvironment(), ...env },
      timeout: 30_000
    })
    .catch(async (error) => Promise.reject(await explainLaunchFailure(error, profile)))
  const background = process.env.MINIMAP_E2E_BACKGROUND === '1'
  forwardLogs(app)
  if (process.env.MINIMAP_E2E_FOCUS_EMULATION === '1' || background) {
    app.windows().forEach(emulateFocus)
    app.on('window', emulateFocus)
  }
  session.app = app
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
  const ended = () => process.exitCode !== null || process.signalCode !== null
  if (ended()) return
  await impactClosing()
  // Endet die App mitten in einem Fall (`restartApp`), gehört ihr Teil des Traces noch zu ihm. Von einem
  // abgestürzten Hauptprozess ist nichts mehr zu holen: Dann fehlt der Teil.
  await suspendCaseTrace(app)
  try {
    await answerQuitQuestion(app)
  } catch (error) {
    // Endete er erst währenddessen, gibt es nichts mehr zu beenden.
    if (ended()) return
    throw error
  }
  const closed = app.close().then(
    () => true,
    () => false
  )
  const inTime = await Promise.race([closed, new Promise((done) => setTimeout(() => done(false), 15_000))])
  if (inTime || process.exitCode !== null) return
  console.warn('[harness] Die App endete nicht binnen 15 s und wird hart beendet.')
  await killHard(process, ended)
}

/**
 * Beendet die App samt ihren Kindprozessen und wartet, bis der Hauptprozess wirklich fort ist. Erst dann gibt er die
 * Sperre auf das Profil frei; ein früherer Start endete sofort mit Code 0 (`compose.ts`), und unter Windows schied
 * so jeder weitere Fall des Teils aus (testarchitektur/82).
 */
async function killHard(process, ended) {
  const exited = new Promise((done) => process.once('exit', () => done(true)))
  if (globalThis.process.platform === 'win32' && process.pid)
    await new Promise((done) => execFile('taskkill', ['/PID', String(process.pid), '/T', '/F'], () => done(undefined)))
  else process.kill('SIGKILL')
  if (ended()) return
  const gone = await Promise.race([exited, new Promise((done) => setTimeout(() => done(false), 10_000))])
  if (!gone) console.warn('[harness] Der Hauptprozess lebt auch 10 s nach dem harten Beenden noch.')
}

/**
 * Laufen beim Beenden noch Sessions, fragt die App, was mit ihnen geschieht
 * (app-rahmen/27). Der Test antwortet „Im Hintergrund weiterlaufen lassen“ wie
 * zuvor das harte Ende: Nichts wird beendet, nichts wartet. Im Fenster klickt ein
 * Beobachter den Knopf, sobald der Dialog erscheint; die Meldung des Systems
 * (nur ohne bereites Fenster) antwortet ohne Fenster mit dem ersten Knopf.
 */
async function answerQuitQuestion(app) {
  const armed = Promise.all([
    app.evaluate(() => {
      globalThis.__minimapHost.dialog.message = () => Promise.resolve(0)
    }),
    ...app
      .windows()
      .filter((open) => !open.isClosed())
      .map((open) =>
        open.evaluate(() => {
          const keep = () => document.querySelector('dialog.quit-question[open] button.keep')?.click()
          new MutationObserver(keep).observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['open']
          })
          keep()
        })
      )
  ])
  // Ein Fenster, das gerade schließt oder hängt, hält das Beenden nicht auf.
  await Promise.race([armed.catch(() => {}), pause(2_000)])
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
 * Protokolle teilt sie mit den Apps davor: Nach einem gescheiterten Fall startet
 * Playwright sie neu (testing/27).
 */
export const launchedAt = () => session.launchedAt

/**
 * Beendet die App und startet sie mit demselben Profil neu (früher `reloadSession`), mit `args` als Schaltern;
 * `whileClosed` läuft, solange die App zu ist.
 * @param {{ afterCrash?: boolean, env?: Record<string, string>, args?: string[], whileClosed?: () => Promise<void> }} [options]
 */
export async function restartApp({ afterCrash = false, env = {}, args = [], whileClosed } = {}) {
  if (afterCrash) {
    const process = electronApp().process()
    await waitUntil(() => process.exitCode !== null || process.signalCode !== null, {
      timeout: 20_000,
      timeoutMsg: 'Der absichtlich abgestürzte Hauptprozess wurde nicht beendet.'
    })
  }
  await shutdown().then(whileClosed)
  await launch(env, args)
}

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

const quote = (text) => {
  if (!text.includes('"')) return `"${text}"`
  if (!text.includes("'")) return `'${text}'`
  return `concat(${text
    .split('"')
    .map((part) => `"${part}"`)
    .join(`, '"', `)})`
}

/**
 * Übersetzt einen Selektor in einen für Playwright:
 * - `tag=Text` und `tag*=Text`: Element mit genau diesem bzw. diesen Text enthaltend
 *   (normalize-space, auch versteckter Text), `tag` darf `.klasse`, `#id` oder
 *   `[attr="wert"]` tragen oder fehlen;
 * - `//…` und `(//…)`: XPath; innerhalb eines Elements relativ zu ihm;
 * - alles andere: CSS.
 */
function selector(text) {
  if (text.startsWith('//') || text.startsWith('(//') || text.startsWith('./'))
    return `xpath=${text.startsWith('//') ? `.${text}` : text}`
  const match = /^([a-zA-Z0-9-]*)((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)(\*?)=([\s\S]+)$/.exec(text)
  if (!match || /[\s>~+]/.test((match[1] ?? '') + (match[2] ?? ''))) return text
  const [, tag, classes = '', attributes = '', partial, content] = match
  const conditions = []
  for (const [, sign, name] of classes.matchAll(/([.#])([\w-]+)/g)) {
    conditions.push(
      sign === '#' ? `@id=${quote(name)}` : `contains(concat(" ", normalize-space(@class), " "), ${quote(` ${name} `)})`
    )
  }
  for (const [, name, value] of attributes.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/g)) {
    conditions.push(value === undefined ? `@${name}` : `@${name}=${quote(value)}`)
  }
  conditions.push(partial ? `contains(., ${quote(content)})` : `normalize-space(.)=${quote(content)}`)
  return `xpath=.//${tag || '*'}[${conditions.join(' and ')}]`
}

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
 * @param {import('@playwright/test').Locator} [within]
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

export const test = base.extend(
  /** @type {*} */ ({
    minimapApp: [
      // oxlint-disable-next-line no-empty-pattern -- Playwright liest die Fixture-Abhängigkeiten aus dem Muster.
      async ({}, use) => {
        try {
          await launch()
          await use(session)
        } finally {
          await shutdown()
        }
      },
      { scope: 'worker', auto: true, timeout: process.platform === 'win32' ? 100_000 : 60_000 }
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
        beginCaseErrors({ claudeMissing: existsSync(join(e2eRoot, 'claude-fehlt')) })
        try {
          await use()
        } finally {
          await impactTestEnded()
          for (const release of testEnd.splice(0).reverse())
            await release().catch((error) => console.warn(`Freigabe am Ende des Falls: ${error?.message ?? error}`))
        }
        if (process.env.MINIMAP_E2E_SEEN) await saveTexts(session.app, stage, testInfo.title).catch(() => {})
        await drainLogs(session.app)
        // Ein übersprungener Fall (`test.fixme` zur Laufzeit) meldet seine Fehler nur (scripts/lib/e2e-log-errors.mjs).
        const skipped = testInfo.status === 'skipped'
        const errors = finishCaseErrors({ skipped })
        const failedBefore = testInfo.status !== testInfo.expectedStatus
        const outcome = caseErrorOutcome({
          hasErrors: errors.length > 0,
          failedBefore,
          skipped,
          onlyWarn: errorsOnlyWarn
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
