// Gerüst der E2E-Suite mit Playwright: startet Minimap über `_electron`, merkt
// sich das aktuelle Fenster und bietet Hauptprozess, Ersatz von Electron-APIs,
// CDP, Tastatur und Selektoren mit derselben Bedeutung wie bisher unter WebdriverIO.
// Eine Spec-Datei teilt sich eine App; scheitert ein Fall, startet Playwright
// einen neuen Worker und damit die App neu (siehe docs/electron-testing.md).
import { _electron, expect, test as base } from '@playwright/test'
import { appendFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export { expect }

const root = process.env.MINIMAP_E2E_ROOT
if (!root) throw new Error('Starte die Suite mit npm run test:e2e.')
const stage = process.env.MINIMAP_E2E_STAGE ?? 'fake'
const real = stage === 'real'

/** Wie bisher `waitforTimeout`: so lange warten Selektoren und `waitUntil`. */
export const defaultTimeout = 10_000

// ---------------------------------------------------------------------------
// App und Fenster

/** Zustand der laufenden App dieses Workers. */
const session = { app: undefined, current: undefined }

/** Startet Minimap mit dem Testprofil, wie zuvor der Electron-Dienst von WebdriverIO. */
async function launch() {
  const entry = resolve(import.meta.dirname, `../../../${real ? 'out-e2e-real' : 'out-e2e'}/main/index.js`)
  const app = await _electron.launch({
    args: [entry, `--user-data-dir=${join(root, 'profile')}`, '--force-device-scale-factor=1'],
    env: { ...process.env },
    timeout: 30_000
  })
  forwardLogs(app)
  session.app = app
  session.current = await app.firstWindow()
  await session.current.bringToFront()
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
  const process = app.process()
  await answerQuitQuestion(app)
  const closed = app.close().then(() => true, () => false)
  const inTime = await Promise.race([closed, new Promise((done) => setTimeout(() => done(false), 15_000))])
  if (inTime || process.exitCode !== null) return
  console.warn('[harness] Die App endete nicht binnen 15 s und wird hart beendet.')
  process.kill()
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
    app.evaluate((electron) => {
      electron.dialog.showMessageBox = () => Promise.resolve({ response: 0, checkboxChecked: false })
    }),
    ...app.windows().filter((open) => !open.isClosed()).map((open) => open.evaluate(() => {
      const keep = () => document.querySelector('dialog.quit-question[open] button.keep')?.click()
      new MutationObserver(keep).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] })
      keep()
    }))
  ])
  // Ein Fenster, das gerade schließt oder hängt, hält das Beenden nicht auf.
  await Promise.race([armed.catch(() => {}), pause(2_000)])
}

/** Gibt Warnungen und Fehler aus Haupt- und Renderer-Prozess aus (wie `captureMainProcessLogs`). */
function forwardLogs(app) {
  const show = (source, message) => {
    if (message.type() === 'warning' || message.type() === 'error') {
      console.log(`[${source}:${message.type()}] ${message.text()}`)
    }
  }
  app.on('console', (message) => show('main', message))
  const follow = (page) => page.on('console', (message) => show('renderer', message))
  app.windows().forEach(follow)
  app.on('window', follow)
}

/** Die laufende Electron-App (Playwright `ElectronApplication`). */
export function electronApp() {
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
  return electronApp().windows().filter((candidate) => !candidate.isClosed())
}

/**
 * Macht `target` zum aktuellen Fenster und holt es nach vorn, wie früher
 * `switchToWindow` über ChromeDriver. Ohne Fokus kommen Tasten nicht an.
 */
export async function switchTo(target) {
  if (target.isClosed()) throw new Error('Das Fenster ist geschlossen.')
  session.current = target
  await target.bringToFront()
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
    if (!closing.isClosed() || !/has been closed/.test(error.message)) throw error
  }
}

/** Beendet die App und startet sie mit demselben Profil neu (früher `reloadSession`). */
export async function restartApp() {
  await shutdown()
  await launch()
}

/**
 * Führt `fn` im Hauptprozess aus. `fn` bekommt das Modul `electron` und genau ein
 * weiteres Argument; mehrere Werte als Array oder Objekt übergeben.
 */
export function main(fn, arg) {
  return electronApp().evaluate(fn, arg)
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
// Ersatz von Electron-APIs im Hauptprozess (früher `browser.electron.mock`)

/**
 * Ersetzt `electron[api][method]`. Der Ersatz liefert `undefined`, bis
 * `resolveWith` oder `implement` etwas anderes festlegt, und zeichnet jeden
 * Aufruf auf. Fenster und andere Objekte aus Electron erscheinen in den
 * Aufrufen als `{ type, id }`.
 */
export async function mockMain(api, method) {
  const key = `${api}.${method}`
  await main((electron, [api, method, key]) => {
    const mocks = (globalThis.__minimapMocks ??= {})
    if (mocks[key]) electron[api][method] = mocks[key].original
    const original = electron[api][method]
    const mock = { original, calls: [], implementation: () => undefined }
    const plain = (value) => JSON.parse(JSON.stringify(value, (_name, item) => {
      if (item === null || typeof item !== 'object' || Array.isArray(item)) return item
      const prototype = Object.getPrototypeOf(item)
      if (prototype === Object.prototype || prototype === null) return item
      return { type: item.constructor?.name ?? 'Object', id: item.id }
    }) ?? 'null')
    mocks[key] = mock
    electron[api][method] = function (...args) {
      mock.calls.push(args.map((arg) => (arg === undefined ? undefined : plain(arg))))
      return mock.implementation.apply(this, args)
    }
  }, [api, method, key])
  return {
    /** Jeder Aufruf löst mit `value` auf (wie `mockResolvedValue`). */
    resolveWith: (value) => main((_electron, [key, value]) => {
      globalThis.__minimapMocks[key].implementation = () => Promise.resolve(value)
    }, [key, value]),
    /** Jeder Aufruf scheitert mit einem Fehler mit `message` (wie `mockRejectedValue`). */
    rejectWith: (message) => main((_electron, [key, message]) => {
      globalThis.__minimapMocks[key].implementation = () => Promise.reject(new Error(message))
    }, [key, message]),
    /**
     * Setzt die Umsetzung. `fn` läuft im Hauptprozess und wird als Quelltext
     * übertragen: Sie darf keine Variablen von außen verwenden.
     */
    implement: (fn) => main((_electron, [key, source]) => {
      globalThis.__minimapMocks[key].implementation = new Function(`return (${source})`)()
    }, [key, fn.toString()]),
    /** Die bisherigen Aufrufe, je Aufruf die Argumente. */
    calls: () => main((_electron, key) => globalThis.__minimapMocks[key]?.calls ?? [], key),
    /** Stellt die echte Funktion wieder her. */
    restore: () => main((electron, [api, method, key]) => {
      const mock = globalThis.__minimapMocks?.[key]
      if (!mock) return
      electron[api][method] = mock.original
      delete globalThis.__minimapMocks[key]
    }, [api, method, key]).catch(() => {})
  }
}

// ---------------------------------------------------------------------------
// Warten, Tastatur, CDP

/**
 * Wartet, bis `condition` etwas Wahres liefert, und gibt es zurück. Wirft die
 * Bedingung, zählt das als „noch nicht“; nach Ablauf steht der letzte Fehler dabei.
 */
export async function waitUntil(condition, { timeout = defaultTimeout, interval = 100, timeoutMsg } = {}) {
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
      throw new Error(last ? `${message} (zuletzt: ${last.message})` : message)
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
  async moveTo(locator, { x = 0, y = 0, duration } = {}) {
    const center = await centerOf(locator)
    return this.move(center.x + x, center.y + y, { duration })
  },
  /** `button`: 0 links, 1 Mitte, 2 rechts, wie bei WebdriverIO, oder Playwright-Namen. */
  async down({ button = 0 } = {}) {
    const name = typeof button === 'number' ? buttonNames[button] : button
    await page().mouse.down({ button: name })
    pressed.buttons.add(name)
  },
  async up({ button = 0 } = {}) {
    const name = typeof button === 'number' ? buttonNames[button] : button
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
  return `concat(${text.split('"').map((part) => `"${part}"`).join(`, '"', `)})`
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
  if (text.startsWith('//') || text.startsWith('(//') || text.startsWith('./')) return `xpath=${text.startsWith('//') ? `.${text}` : text}`
  const match = /^([a-zA-Z0-9-]*)((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)(\*?)=([\s\S]+)$/.exec(text)
  if (!match || /[\s>~+]/.test(match[1] + match[2])) return text
  const [, tag, classes, attributes, partial, content] = match
  const conditions = []
  for (const [, sign, name] of classes.matchAll(/([.#])([\w-]+)/g)) {
    conditions.push(sign === '#' ? `@id=${quote(name)}`
      : `contains(concat(" ", normalize-space(@class), " "), ${quote(` ${name} `)})`)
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
 * Option für `toHaveText` und `toContainText`: vergleicht den sichtbaren Text
 * (innerText) wie früher WebdriverIO, nicht textContent.
 */
export const innerText = Object.freeze({ useInnerText: true })

/** Ein RegExp, das `text` wörtlich enthält, etwa für `toHaveAttribute` (früher `expect.stringContaining`). */
export function containing(text) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
}

/** Der sichtbare Text wie früher `getText()`: innerText ohne Rand. */
export async function textOf(locator) {
  return (await locator.innerText()).trim()
}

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
  await waitUntil(async () => ['ok', 'failed'].includes(await find('.app-frame').getAttribute('data-claude')),
    { timeoutMsg: 'Die Prüfung von Claude Code endete nicht.' })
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

export const test = base.extend({
  // oxlint-disable-next-line no-empty-pattern -- Playwright liest die Fixture-Abhängigkeiten aus dem Muster.
  minimapApp: [async ({}, use) => {
    await launch()
    await use(session)
    await shutdown()
  }, { scope: 'worker', auto: true, timeout: 60_000 }],
  // Je Fall: gesehene Texte (MINIMAP_E2E_SEEN, Feinschliff 23) und bei einem Fehler
  // ein Bild. Der Abbau läuft nach den afterEach der Describe-Blöcke, wie früher `afterTest`.
  // oxlint-disable-next-line no-empty-pattern -- Playwright liest die Fixture-Abhängigkeiten aus dem Muster.
  minimapTest: [async ({}, use, testInfo) => {
    if (process.env.MINIMAP_E2E_SEEN) await watchTexts().catch(() => {})
    await use()
    if (process.env.MINIMAP_E2E_SEEN) await saveTexts(testInfo.title).catch(() => {})
    if (testInfo.status === testInfo.expectedStatus) return
    const name = testInfo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
    try {
      await mkdir(process.env.MINIMAP_E2E_ARTIFACTS, { recursive: true })
      await screenshot(join(process.env.MINIMAP_E2E_ARTIFACTS, `${name}.png`))
    } catch (error) {
      console.warn('Fehlerbild konnte nicht gespeichert werden', error.message)
    }
  }, { auto: true }]
})

/** Sammelt sichtbare Texte, `title` und `aria-label` jeder Seite und Menüs, Dialoge und Titel im Hauptprozess. */
async function watchTexts() {
  await main((electron) => {
    if (globalThis.__minimapSeen) return
    const seen = (globalThis.__minimapSeen = new Set())
    const marker = '__minimap_seen__'
    const observer = `(() => {
      if (window.__minimapSeen) return
      const seen = (window.__minimapSeen = new Set())
      const add = (text) => {
        const clean = text?.replace(/\\s+/g, ' ').trim()
        if (!clean || clean.length > 400 || seen.has(clean)) return
        seen.add(clean)
        console.debug('${marker}' + clean)
      }
      const walk = (node) => {
        if (node.nodeType === 3) return add(node.textContent)
        if (node.nodeType !== 1) return
        add(node.getAttribute('title'))
        add(node.getAttribute('aria-label'))
        add(node.getAttribute('placeholder'))
        node.childNodes.forEach(walk)
      }
      walk(document.body)
      new MutationObserver((records) => records.forEach((record) => {
        if (record.type === 'characterData') add(record.target.textContent)
        else if (record.type === 'attributes') add(record.target.getAttribute(record.attributeName))
        record.addedNodes.forEach(walk)
        if (record.target.nodeType === 1) add(record.target.innerText)
      })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder'] })
    })()`
    const follow = (contents) => {
      contents.on('console-message', (...args) => {
        const message = typeof args[0]?.message === 'string' ? args[0].message : args[2]
        if (typeof message === 'string' && message.startsWith(marker)) seen.add(message.slice(marker.length))
      })
      const inject = () => contents.executeJavaScript(observer).catch(() => {})
      contents.on('dom-ready', inject)
      if (!contents.isLoading()) inject()
    }
    electron.webContents.getAllWebContents().forEach(follow)
    electron.app.on('web-contents-created', (_event, contents) => follow(contents))
    const labels = (items) => items.forEach((item) => { if (item.label) seen.add(item.label); if (item.submenu) labels(item.submenu.items) })
    const popup = electron.Menu.prototype.popup
    electron.Menu.prototype.popup = function (...args) { labels(this.items); return popup.apply(this, args) }
    for (const name of ['showMessageBox', 'showMessageBoxSync']) {
      const original = electron.dialog[name]
      electron.dialog[name] = function (...args) {
        const options = args.find((arg) => arg && typeof arg === 'object' && 'message' in arg)
        if (options) [options.message, options.detail, ...(options.buttons ?? [])].forEach((text) => text && seen.add(text))
        return original.apply(this, args)
      }
    }
    const setTitle = electron.BrowserWindow.prototype.setTitle
    electron.BrowserWindow.prototype.setTitle = function (title) { seen.add(title); return setTitle.call(this, title) }
  })
}

async function saveTexts(title) {
  const texts = await main((electron) => {
    const seen = globalThis.__minimapSeen ?? new Set()
    const labels = (items) => items.forEach((item) => { if (item.label) seen.add(item.label); if (item.submenu) labels(item.submenu.items) })
    const menu = electron.Menu.getApplicationMenu()
    if (menu) labels(menu.items)
    electron.BrowserWindow.getAllWindows().forEach((window) => seen.add(window.getTitle()))
    const all = [...seen]
    seen.clear()
    return all
  }).catch(() => [])
  await appendFile(process.env.MINIMAP_E2E_SEEN, JSON.stringify({ stage, title, texts }) + '\n')
}
