import { browser } from '@wdio/globals'
import { appendFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = process.env.MINIMAP_E2E_ROOT
if (!root) throw new Error('Starte die Suite mit npm run test:e2e.')
const stage = process.env.MINIMAP_E2E_STAGE ?? 'fake'
/** `real`: zweite Stufe mit echter Plattform und nachgebautem `claude` (Ticket 18). */
const real = stage === 'real'
/** Welche Specs zu welcher Stufe gehören. Die Sprach-Stufen laufen ohne festgenagelte Sprache (Feinschliff 21). */
const specs = {
  fake: './*.e2e.mjs',
  real: './real/*.e2e.mjs',
  sprache: './sprache/gemerkt.e2e.mjs',
  englisch: './sprache/englisch.e2e.mjs'
}[stage]
if (!specs) throw new Error(`Unbekannte Stufe: ${stage}`)

export const config = {
  runner: 'local',
  framework: 'mocha',
  reporters: ['spec'],
  specs: [specs],
  maxInstances: 1,
  // MINIMAP_E2E_GREP: nur Fälle, deren Titel passt, etwa um einen Fall oft zu wiederholen.
  mochaOpts: { timeout: 45_000, ...(process.env.MINIMAP_E2E_GREP ? { grep: process.env.MINIMAP_E2E_GREP } : {}) },
  waitforTimeout: 10_000,
  connectionRetryTimeout: 30_000,
  connectionRetryCount: 0,
  logLevel: 'warn',
  outputDir: process.env.MINIMAP_E2E_ARTIFACTS,
  services: ['electron'],
  capabilities: [{
    browserName: 'electron',
    'wdio:chromedriverOptions': { allowedIps: ['127.0.0.1'] },
    'wdio:electronServiceOptions': {
      appEntryPoint: resolve(import.meta.dirname, `../../${real ? 'out-e2e-real' : 'out-e2e'}/main/index.js`),
      appArgs: [`--user-data-dir=${join(root, 'profile')}`, '--force-device-scale-factor=1'],
      captureMainProcessLogs: true,
      captureRendererLogs: true,
      mainProcessLogLevel: 'warn',
      rendererLogLevel: 'warn'
    }
  }],
  async onComplete(exitCode, _config, _capabilities, { passed, failed }) {
    await writeFile(join(root, 'result.json'), JSON.stringify({ exitCode, passed, failed }))
  },
  // MINIMAP_E2E_SEEN: Datei, in die jeder Fall schreibt, welche Texte das Fenster zeigte,
  // dazu Menüs und Dialoge des Hauptprozesses. Zum Abgleich der Doku (Feinschliff 23).
  async beforeTest() {
    if (process.env.MINIMAP_E2E_SEEN) await watchTexts().catch(() => {})
  },
  async afterTest(test, _context, { passed }) {
    if (process.env.MINIMAP_E2E_SEEN) await saveTexts(test.title).catch(() => {})
    if (passed) return
    const name = test.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
    try {
      await browser.saveScreenshot(join(process.env.MINIMAP_E2E_ARTIFACTS, `${name}.png`))
    } catch (error) {
      console.warn('Fehlerbild konnte nicht gespeichert werden', error.message)
    }
  }
}

/** Sammelt sichtbare Texte, `title` und `aria-label` jeder Seite und Menüs, Dialoge und Titel im Hauptprozess. */
async function watchTexts() {
  await browser.electron.execute((electron) => {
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
  const texts = await browser.electron.execute((electron) => {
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
