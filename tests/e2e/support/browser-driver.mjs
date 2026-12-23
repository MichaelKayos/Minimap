// Teil des Treibers (`driver.mjs`) für die Gäste des Studios (design-studio/10).
/**
 * Die Gäste des Studios (design-studio/10): Der E2E-Einstieg legt den Browser-Host
 * unter `globalThis.__minimapBrowserHost` ab (`tests/e2e/build/main-real.ts`). Ein
 * Gast wird über den Anfang seiner Adresse gefunden. `isGuest` fragt nach der Seite
 * einer Verbindung (`pageId`): die ID der WebContents.
 *
 * @param {(fn: (electron: typeof import('electron'), arg: any) => unknown, arg?: unknown) => Promise<any>} main
 *   führt `fn` im Hauptprozess aus (`driver.mjs`)
 * @param {(page: import('@playwright/test').Page) => Promise<number>} windowIdOf
 * @returns {import('./host.d.ts').Host['browser']}
 */
export function browserDriver(main, windowIdOf) {
  return {
    /** Die WebContents der Gäste: ID, Adresse, ob der Debugger hängt und ob sie den Fokus haben. */
    guests: () =>
      main((electron) => {
        const browserHost = globalThis.__minimapBrowserHost
        return electron.webContents
          .getAllWebContents()
          .filter((contents) => !contents.isDestroyed() && browserHost.isGuest({ pageId: contents.id }))
          .map((contents) => ({
            id: contents.id,
            url: contents.getURL(),
            attached: contents.debugger.isAttached(),
            focused: contents.isFocused()
          }))
      }),

    /** Die IDs aller WebContents und die Zahl der Renderer (`app.getAppMetrics`, Art `Tab`). */
    census: () =>
      main((electron) => ({
        ids: electron.webContents
          .getAllWebContents()
          .map((contents) => contents.id)
          .sort((a, b) => a - b),
        renderers: electron.app.getAppMetrics().filter((metric) => metric.type === 'Tab').length
      })),

    /**
     * Die backendNodeIds der Elemente, die `expression` im Gast unter `url` als Liste liefert
     * (design-studio/19), über den Debugger des Gastes; `null` für keinen Treffer.
     */
    nodeIds: (url, expression) =>
      main(
        async (electron, [url, expression]) => {
          const browserHost = globalThis.__minimapBrowserHost
          const contents = electron.webContents
            .getAllWebContents()
            .find(
              (found) =>
                !found.isDestroyed() && browserHost.isGuest({ pageId: found.id }) && found.getURL().startsWith(url)
            )
          if (!contents) return []
          const send = (method, params) => contents.debugger.sendCommand(method, params)
          const list = await send('Runtime.evaluate', { expression: `Array.from(${expression})` })
          const { result: items } = await send('Runtime.getProperties', {
            objectId: list.result.objectId,
            ownProperties: true
          })
          const ids = []
          for (const item of items.filter((property) => /^\d+$/u.test(property.name))) {
            const objectId = item.value?.objectId
            ids[Number(item.name)] = objectId ? (await send('DOM.describeNode', { objectId })).node.backendNodeId : null
          }
          await send('Runtime.releaseObject', { objectId: list.result.objectId })
          return ids
        },
        [url, expression]
      ),

    /** Führt `script` im Gast aus, dessen Adresse mit `url` beginnt oder dessen ID angegeben ist. */
    run: (url, script) =>
      main(
        (electron, [url, script]) => {
          const browserHost = globalThis.__minimapBrowserHost
          const contents = electron.webContents
            .getAllWebContents()
            .find(
              (found) =>
                !found.isDestroyed() &&
                browserHost.isGuest({ pageId: found.id }) &&
                (typeof url === 'number' ? found.id === url : found.getURL().startsWith(url))
            )
          return contents ? contents.executeJavaScript(script, true) : undefined
        },
        [url, script]
      ),

    /**
     * Am Gast, dessen Adresse mit `url` beginnt: `crash` (`forcefullyCrashRenderer`),
     * `detach` und `attach` am Debugger (liefert den Fehlertext oder `''`), `escape` und
     * `click` (bei 10, 10) als Eingabe wie von der Tastatur oder Maus, `bounds` der View.
     */
    act: (url, action) =>
      main(
        async (electron, [url, action]) => {
          const browserHost = globalThis.__minimapBrowserHost
          const contents = electron.webContents
            .getAllWebContents()
            .find(
              (found) =>
                !found.isDestroyed() &&
                browserHost.isGuest({ pageId: found.id }) &&
                (typeof url === 'number' ? found.id === url : found.getURL().startsWith(url))
            )
          if (!contents) return 'kein Gast'
          switch (action) {
            case 'crash':
              contents.forcefullyCrashRenderer()
              return ''
            case 'detach':
              contents.debugger.detach()
              return ''
            case 'attach':
              try {
                contents.debugger.attach('1.3')
                return ''
              } catch (error) {
                return String(error instanceof Error ? error.message : error)
              }
            case 'escape':
              contents.focus()
              contents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
              contents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' })
              return ''
            case 'click':
              contents.focus()
              contents.sendInputEvent({ type: 'mouseDown', x: 10, y: 10, button: 'left', clickCount: 1 })
              contents.sendInputEvent({ type: 'mouseUp', x: 10, y: 10, button: 'left', clickCount: 1 })
              return ''
            case 'bounds': {
              // Die View steht in einem Container, der sie auf den sichtbaren Teil zuschneidet (`clippedPlacement`):
              // gesucht wird im Baum der Views, gemeldet ihr Rechteck im Fenster (Lage des Containers plus ihre).
              const find = (parent, x, y) => {
                for (const child of parent.children) {
                  const box = child.getBounds()
                  if (child instanceof electron.WebContentsView && child.webContents.id === contents.id)
                    return { ...box, x: x + box.x, y: y + box.y }
                  const inner = find(child, x + box.x, y + box.y)
                  if (inner) return inner
                }
                return undefined
              }
              const found = electron.BaseWindow.getAllWindows()
                .map((window) => find(window.contentView, 0, 0))
                .find(Boolean)
              return found ? JSON.stringify(found) : ''
            }
          }
          return 'unbekannt'
        },
        [url, action]
      ),

    /**
     * Setzt den Proxy der Session des Gastes unter `url` auf `proxyRules` (etwa einen Port ohne
     * Lauscher, Modus `dead` aus Spike 04) mit `proxyBypassRules`; liefert, ob es den Gast gab.
     */
    proxy: (url, proxyRules, proxyBypassRules) =>
      main(
        async (electron, [url, proxyRules, proxyBypassRules]) => {
          const browserHost = globalThis.__minimapBrowserHost
          const contents = electron.webContents
            .getAllWebContents()
            .find(
              (found) =>
                !found.isDestroyed() && browserHost.isGuest({ pageId: found.id }) && found.getURL().startsWith(url)
            )
          if (!contents) return false
          await contents.session.setProxy({ mode: 'fixed_servers', proxyRules, proxyBypassRules })
          await contents.session.closeAllConnections()
          return true
        },
        [url, proxyRules, proxyBypassRules]
      ),

    /** Die gespeicherte Aufnahme in den App-Daten: Größe und Anteil der Pixel nahe `rgb` (design-studio/14). */
    capturedPixels: (captureId, rgb) =>
      main(
        async (electron, [captureId, rgb]) => {
          const { readdir, readFile } = process.getBuiltinModule('node:fs/promises')
          const { join } = process.getBuiltinModule('node:path')
          const base = join(electron.app.getPath('userData'), 'studio-captures')
          for (const folder of await readdir(base).catch(() => [])) {
            const bytes = await readFile(join(base, folder, `${captureId}.png`)).catch(() => undefined)
            if (!bytes) continue
            const image = electron.nativeImage.createFromBuffer(bytes)
            const { width, height } = image.getSize()
            // `toBitmap` liefert BGRA oder RGBA: Prüffarben mit Rot = Blau sind davon unabhängig.
            const bitmap = image.toBitmap()
            const [r, g, b] = rgb
            let near = 0
            for (let index = 0; index + 3 < bitmap.length; index += 4) {
              const close =
                Math.abs((bitmap[index] ?? 0) - b) < 24 &&
                Math.abs((bitmap[index + 1] ?? 0) - g) < 24 &&
                Math.abs((bitmap[index + 2] ?? 0) - r) < 24
              if (close) near++
            }
            return { width, height, share: near / Math.max(1, width * height) }
          }
          return null
        },
        [captureId, rgb]
      ),

    /**
     * Führt `script` mit Nutzergeste im Gast unter `url` aus und liefert, ob sein Debugger danach
     * `Page.fileChooserOpened` meldete (Dateiauswahl abgefangen statt nativ, design-studio/11).
     */
    fileChooser: (url, script) =>
      main(
        async (electron, [url, script]) => {
          const browserHost = globalThis.__minimapBrowserHost
          const contents = electron.webContents
            .getAllWebContents()
            .find(
              (found) =>
                !found.isDestroyed() && browserHost.isGuest({ pageId: found.id }) && found.getURL().startsWith(url)
            )
          if (!contents) return false
          let opened = false
          const listener = (_event, method) => {
            if (method === 'Page.fileChooserOpened') opened = true
          }
          contents.debugger.on('message', listener)
          try {
            await contents.executeJavaScript(script, true)
            for (let waited = 0; !opened && waited < 3000; waited += 100)
              await new Promise((done) => setTimeout(done, 100))
            return opened
          } finally {
            contents.debugger.off('message', listener)
          }
        },
        [url, script]
      ),

    /** `hitTest` und `describe` des Browser-Hosts (Port `BrowserHost`). */
    hitTest: (document, point) =>
      main(
        (_electron, [document, point]) => globalThis.__minimapBrowserHost.hitTest(document, point),
        [document, point]
      ),
    describe: (node) => main((_electron, node) => globalThis.__minimapBrowserHost.describe(node), node),

    /** Setzt den Zoom der Seite `page` (wie Strg + Plus). */
    zoom: async (page, factor) => {
      const id = await windowIdOf(page)
      await main(
        (electron, [id, factor]) => electron.BrowserWindow.fromId(id)?.webContents.setZoomFactor(factor),
        [id, factor]
      )
    },

    /** Ob die Seite `page` den Fokus hat. */
    appFocused: async (page) => {
      const id = await windowIdOf(page)
      return main((electron, id) => electron.BrowserWindow.fromId(id)?.webContents.isFocused() ?? false, id)
    },

    /**
     * Zählt im Bild des Fensters `page`, wie das System es zusammensetzt (`desktopCapturer`,
     * mit den Views), die magentafarbenen Pixel: die unbedeckte Gastfläche (Spike 03).
     */
    magentaPixels: async (page) => {
      const id = await windowIdOf(page)
      return main(async (electron, id) => {
        const window = electron.BrowserWindow.fromId(id)
        if (!window) return -1
        const scale = electron.screen.getDisplayMatching(window.getBounds()).scaleFactor
        const [width = 0, height = 0] = window.getSize()
        const sources = await electron.desktopCapturer.getSources({
          types: ['window'],
          thumbnailSize: { width: Math.round(width * scale), height: Math.round(height * scale) }
        })
        const source = sources.find((found) => found.id === window.getMediaSourceId())
        if (!source || source.thumbnail.isEmpty()) return -1
        const bitmap = source.thumbnail.toBitmap()
        let count = 0
        // BGRA
        for (let index = 0; index + 3 < bitmap.length; index += 4)
          if ((bitmap[index + 2] ?? 0) > 200 && (bitmap[index + 1] ?? 255) < 60 && (bitmap[index] ?? 0) > 200)
            count += 1
        return count
      }, id)
    },

    /** Die Skalierung des Bildschirms, auf dem `page` liegt. */
    scaleFactor: async (page) => {
      const id = await windowIdOf(page)
      return main((electron, id) => {
        const window = electron.BrowserWindow.fromId(id)
        return window ? electron.screen.getDisplayMatching(window.getBounds()).scaleFactor : 0
      }, id)
    }
  }
}
