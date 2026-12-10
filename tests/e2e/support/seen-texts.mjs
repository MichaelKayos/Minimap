// Gesehene Texte je Fall für die Prüfung der Übersetzungen (MINIMAP_E2E_SEEN, Feinschliff 23),
// aus `harness.mjs` ausgelagert. Beide Aufrufe bekommen die laufende App vom Gerüst.
import { appendFile } from 'node:fs/promises'

/** Sammelt sichtbare Texte, `title` und `aria-label` jeder Seite und Menüs, Dialoge und Titel im Hauptprozess. */
export async function watchTexts(app) {
  await app.evaluate((electron) => {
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
    const labels = (items) =>
      items.forEach((item) => {
        if (item.label) seen.add(item.label)
        if (item.submenu) labels(item.submenu.items)
      })
    const popup = electron.Menu.prototype.popup
    electron.Menu.prototype.popup = function (...args) {
      labels(this.items)
      return popup.apply(this, args)
    }
    // Meldungen über den Port `DialogHost` (`tests/fakes/system-host.ts`), nicht über Electron.
    const dialog = globalThis.__minimapHost.dialog
    const message = dialog.message
    dialog.message = function (page, options) {
      if (options)
        [options.message, options.detail, ...(options.buttons ?? [])].forEach((text) => text && seen.add(text))
      return message.call(this, page, options)
    }
    const setTitle = electron.BrowserWindow.prototype.setTitle
    electron.BrowserWindow.prototype.setTitle = function (title) {
      seen.add(title)
      return setTitle.call(this, title)
    }
  })
}

export async function saveTexts(app, stage, title) {
  const texts = await app
    .evaluate((electron) => {
      const seen = globalThis.__minimapSeen ?? new Set()
      const labels = (items) =>
        items.forEach((item) => {
          if (item.label) seen.add(item.label)
          if (item.submenu) labels(item.submenu.items)
        })
      const menu = electron.Menu.getApplicationMenu()
      if (menu) labels(menu.items)
      electron.BrowserWindow.getAllWindows().forEach((window) => seen.add(window.getTitle()))
      const all = [...seen]
      seen.clear()
      return all
    })
    .catch(() => [])
  await appendFile(process.env.MINIMAP_E2E_SEEN ?? '', JSON.stringify({ stage, title, texts }) + '\n')
}
