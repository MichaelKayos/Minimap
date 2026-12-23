// Spike agenten-zugriff/03: Was liefert `webContents.capturePage()` des App-Fensters?
// Startet den Bau aus `out/` (vorher `npx electron-vite build`) mit eigenem, frischem
// Profil und einem leeren Ordner unter Temp, hängt eine Wegwerf-`WebContentsView` als
// Studio-Gast ein (derselbe Aufruf wie `browser-guest.ts`: `contentView.addChildView`),
// öffnet ein Terminal und misst je Zustand und die Zeiten. Nichts davon liegt in `src/`.
//
//   node .scratch/agenten-zugriff/research/aufnahme/messung.mjs [--scale=1.5] [--samples]
//
//   node .scratch/agenten-zugriff/research/aufnahme/messung.mjs --display=zweiter   # Fenster auf den zweiten Bildschirm
//
// Ausgabe: JSON auf stdout; mit `--samples` Beispielbilder unter Temp (Pfad in der Ausgabe).
import { _electron } from '@playwright/test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const repo = resolve(import.meta.dirname, '../../../..')
const flags = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [name, value] = arg.replace(/^--/, '').split('=')
    return [name, value ?? true]
  })
)

const root = await mkdtemp(join(tmpdir(), 'minimap-aufnahme-'))
const profile = join(root, 'profile')
const folder = join(root, 'Aufnahme')
const samples = join(root, 'samples')
await mkdir(profile, { recursive: true })
await mkdir(folder, { recursive: true })
await mkdir(samples, { recursive: true })
await writeFile(join(folder, 'README.md'), '# Aufnahme\n\nOrdner für den Spike agenten-zugriff/03.\n')
await writeFile(join(profile, 'settings.json'), JSON.stringify({ setupAutoOffer: false }))
await writeFile(join(profile, 'environments.json'), JSON.stringify([{ path: folder, openedAt: Date.now() }]))

const args = [join(repo, 'out', 'main', 'index.js'), `--user-data-dir=${profile}`]
if (typeof flags.scale === 'string') args.push(`--force-device-scale-factor=${flags.scale}`)

const app = await _electron.launch({
  args,
  env: { ...process.env, MINIMAP_LANGUAGE: 'de' },
  timeout: 60_000
})
console.error('[aufnahme] pid', app.process().pid, 'root', root)
const result = { args: args.slice(1), samples: flags.samples ? samples : undefined }

try {
  const start = await app.firstWindow({ timeout: 60_000 })
  await start.waitForLoadState('domcontentloaded')
  // Startseite: den eingetragenen Ordner öffnen; das kann ein neues Fenster sein.
  await start.getByText('Aufnahme', { exact: true }).first().click({ timeout: 30_000 })
  let page
  for (const end = Date.now() + 60_000; !page && Date.now() < end; await pause(500)) {
    for (const candidate of app.windows()) {
      if (candidate.isClosed()) continue
      if (await candidate.locator('#ribbon-explorer').isVisible().catch(() => false)) page = candidate
    }
  }
  if (!page) throw new Error('Kein Fenster mit Ordner')
  await pause(1500)
  // Das Fenster dieser Seite im Hauptprozess merken.
  await page.evaluate(() => (document.title = 'AUFNAHME-ZIEL'))
  await app.evaluate(({ BrowserWindow }) => {
    globalThis.__ziel = BrowserWindow.getAllWindows().find((w) => w.webContents.getTitle() === 'AUFNAHME-ZIEL')
  })

  result.env = await app.evaluate(({ screen }, other) => {
    const win = globalThis.__ziel
    // --display=zweiter: auf den ersten Bildschirm, der nicht der Hauptbildschirm ist (andere Skalierung).
    const display = other
      ? screen.getAllDisplays().find((d) => d.id !== screen.getPrimaryDisplay().id)
      : screen.getDisplayMatching(win.getBounds())
    const work = display.workArea
    // Erst verschieben, dann die Größe: Über Bildschirme mit anderer Skalierung rechnet Windows sonst falsch.
    win.setPosition(work.x + 20, work.y + 20)
    win.setSize(Math.round(work.width * 0.85), Math.round(work.height * 0.85))
    win.setSize(Math.round(work.width * 0.85), Math.round(work.height * 0.85))
    return {
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      os: `${process.platform} ${process.getSystemVersion()}`,
      displays: screen.getAllDisplays().map((d) => ({
        id: d.id,
        bounds: d.bounds,
        scaleFactor: d.scaleFactor,
        primary: d.id === screen.getPrimaryDisplay().id
      })),
      windowDisplay: display.id,
      windowBounds: win.getBounds(),
      contentSize: win.getContentSize()
    }
  }, flags.display === 'zweiter')
  await pause(800)

  // Terminal öffnen (echte Shell im leeren Temp-Ordner) und etwas sichtbar ausgeben.
  await page.locator('#ribbon-explorer').click()
  await page.getByRole('button', { name: 'Neues Terminal' }).first().click()
  const input = page.getByRole('textbox', { name: 'Terminal input' }).first()
  await input.waitFor({ timeout: 20_000 })
  await pause(2500)
  await page.keyboard.type('echo TERMINAL-IM-BILD')
  await page.keyboard.press('Enter')
  await pause(1000)
  result.terminal = await page.evaluate(() => {
    const host = document.querySelector('.xterm')
    return {
      found: Boolean(host),
      canvases: host ? host.querySelectorAll('canvas').length : 0,
      domRows: host ? host.querySelectorAll('.xterm-rows > div').length : 0,
      rect: host ? host.getBoundingClientRect().toJSON() : undefined
    }
  })

  // Marke in der Seite (Farbe je Aufnahme) und Gast mit eigener Farbe: Daran sieht man frisch/alt.
  await page.evaluate(() => {
    const mark = document.createElement('div')
    mark.id = 'aufnahme-marke'
    Object.assign(mark.style, {
      position: 'fixed',
      left: '200px',
      top: '200px',
      width: '60px',
      height: '60px',
      zIndex: '2147483647',
      background: 'rgb(0,0,0)'
    })
    document.body.append(mark)
  })
  await app.evaluate(async ({ WebContentsView, nativeImage }) => {
    const win = globalThis.__ziel
    const [w] = win.getContentSize()
    const cssWidth = w
    const view = new WebContentsView()
    win.contentView.addChildView(view)
    const bounds = { x: w - 460, y: 140, width: 400, height: 300 }
    view.setBounds(bounds)
    await view.webContents.loadURL(
      'data:text/html,' +
        encodeURIComponent(
          '<body style="margin:0;background:rgb(255,0,255);font:40px sans-serif;color:#fff">GAST' +
            '<div id="m" style="position:fixed;left:150px;top:100px;width:100px;height:100px;background:rgb(0,0,0)"></div></body>'
        )
    )
    const withTimeout = (promise, ms) =>
      Promise.race([promise, new Promise((done) => setTimeout(() => done('hung'), ms))])
    const pngSize = (png) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) })
    const pixel = (bitmap, width, x, y) => {
      const i = (Math.round(y) * width + Math.round(x)) * 4
      return [bitmap[i + 2], bitmap[i + 1], bitmap[i]] // BGRA unter Windows
    }
    const near = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= 12)

    globalThis.__aufnahme = {
      win,
      view,
      bounds,
      withTimeout,
      pngSize,
      pixel,
      near,
      /** Eine Aufnahme mit Klassifizierung: hung, empty, stale, fresh; dazu Gast im Bild. */
      async probe({ pageColor, guestColor, options }) {
        const t0 = performance.now()
        const image = await withTimeout(
          options ? win.webContents.capturePage(undefined, options) : win.webContents.capturePage(),
          5000
        )
        const ms = performance.now() - t0
        if (image === 'hung') return { outcome: 'hung', ms }
        if (image.isEmpty()) return { outcome: 'empty', ms: Math.round(ms) }
        const png = image.toPNG()
        const { width, height } = pngSize(png)
        const dip = image.getSize()
        const scale = width / cssWidth // getSize() liefert physische Pixel; minimiert ist die Inhaltsgröße winzig
        const bitmap = image.toBitmap()
        const fits = bitmap.length === width * height * 4
        const mark = fits ? pixel(bitmap, width, 230 * scale, 230 * scale) : undefined
        const guestAt = fits ? pixel(bitmap, width, (bounds.x + 200) * scale, (bounds.y + 150) * scale) : undefined
        const guestBg = fits ? pixel(bitmap, width, (bounds.x + 20) * scale, (bounds.y + 250) * scale) : undefined
        return {
          outcome: near(mark, pageColor) ? 'fresh' : 'stale',
          ms: Math.round(ms),
          size: { width, height, dip },
          bitmapFits: fits,
          bitmapLength: bitmap.length,
          mark,
          guest: near(guestBg, [255, 0, 255]) ? (near(guestAt, guestColor) ? 'im Bild, frisch' : 'im Bild, alt') : 'fehlt',
          guestBg,
          guestAt
        }
      },
      /** Gast selbst aufnehmen und in die Fensteraufnahme setzen (Bitmap kopieren). */
      /** Fenster und Gast getrennt aufnehmen (mit Zeitgrenze) und je die Marke prüfen. */
      async probeComposed({ pageColor, guestColor }) {
        const [base, guest] = await Promise.all([
          withTimeout(win.webContents.capturePage(), 5000),
          withTimeout(view.webContents.capturePage(), 5000)
        ])
        const judge = (image, x, y, color, cssW) => {
          if (image === 'hung') return 'hängt'
          if (image.isEmpty()) return 'leer'
          const { width } = pngSize(image.toPNG())
          const scale = width / cssW
          return near(pixel(image.toBitmap(), width, x * scale, y * scale), color) ? 'frisch' : 'alt'
        }
        const visibility = await withTimeout(
          win.webContents.executeJavaScript('document.visibilityState'),
          2000
        )
        return {
          window: judge(base, 230, 230, pageColor, cssWidth),
          guest: judge(guest, 200, 150, guestColor, bounds.width),
          visibility
        }
      },
      async composed() {
        const t0 = performance.now()
        const [base, guest] = await Promise.all([win.webContents.capturePage(), view.webContents.capturePage()])
        const t1 = performance.now()
        const { width, height } = pngSize(base.toPNG())
        const scale = width / cssWidth
        const g = guest.toBitmap()
        const gs = pngSize(guest.toPNG())
        const out = Buffer.from(base.toBitmap())
        const ox = Math.round(bounds.x * scale)
        const oy = Math.round(bounds.y * scale)
        for (let y = 0; y < gs.height && oy + y < height; y++) {
          const from = y * gs.width * 4
          const to = ((oy + y) * width + ox) * 4
          g.copy(out, to, from, from + Math.min(gs.width, width - ox) * 4)
        }
        const image = nativeImage.createFromBitmap(out, { width, height, scaleFactor: scale })
        const t2 = performance.now()
        return { image, captureMs: t1 - t0, composeMs: t2 - t1, guestSize: gs }
      }
    }
    return true
  })

  let tick = 0
  const colors = [
    [255, 40, 40],
    [40, 200, 40],
    [40, 90, 255],
    [255, 200, 0],
    [0, 220, 220],
    [200, 0, 160]
  ]
  async function probe(label, options) {
    const pageColor = colors[tick % colors.length]
    const guestColor = colors[(tick + 3) % colors.length]
    tick++
    // Farbe setzen ohne auf einen Rahmen zu warten: Verborgene Seiten zeichnen evtl. nicht.
    await app.evaluate(
      async (_e, { pageColor, guestColor }) => {
        const a = globalThis.__aufnahme
        await a.win.webContents.executeJavaScript(
          `document.getElementById('aufnahme-marke').style.background='rgb(${pageColor.join(',')})'`
        )
        await a.view.webContents.executeJavaScript(
          `document.getElementById('m').style.background='rgb(${guestColor.join(',')})'`
        )
      },
      { pageColor, guestColor }
    )
    await pause(400)
    const res = await app.evaluate((_e, arg) => globalThis.__aufnahme.probe(arg), { pageColor, guestColor, options })
    return { label, ...res }
  }
  const composedStates = (result.composedStates = [])
  async function probeComposed(label) {
    const pageColor = colors[tick % colors.length]
    const guestColor = colors[(tick + 3) % colors.length]
    tick++
    await app.evaluate(
      async (_e, { pageColor, guestColor }) => {
        const a = globalThis.__aufnahme
        await a.withTimeout(a.win.webContents.executeJavaScript(
          `document.getElementById('aufnahme-marke').style.background='rgb(${pageColor.join(',')})'`
        ), 2000)
        await a.withTimeout(a.view.webContents.executeJavaScript(
          `document.getElementById('m').style.background='rgb(${guestColor.join(',')})'`
        ), 2000)
      },
      { pageColor, guestColor }
    )
    await pause(400)
    const res = await app.evaluate((_e, arg) => globalThis.__aufnahme.probeComposed(arg), { pageColor, guestColor })
    composedStates.push({ label, ...res })
  }
  const states = (result.states = [])
  const variants = async (label) => {
    states.push(await probe(label))
    states.push(await probe(label + ' + stayHidden', { stayHidden: true }))
  }

  await variants('sichtbar, vorn')
  await probeComposed('sichtbar')
  if (flags.samples) await saveSample('sichtbar')

  // Verdeckt: eigenes Fenster immer im Vordergrund über dem App-Fenster.
  await app.evaluate(async ({ BrowserWindow }) => {
    const a = globalThis.__aufnahme
    const cover = new BrowserWindow({ ...a.win.getBounds(), alwaysOnTop: true, show: true, backgroundColor: '#336699' })
    await cover.loadURL('data:text/html,<body style="background:#336699"></body>')
    a.cover = cover
  })
  await pause(3000)
  await variants('verdeckt (3 s)')
  await probeComposed('verdeckt')
  await app.evaluate(() => {
    const a = globalThis.__aufnahme
    a.cover.destroy()
    a.win.show()
    a.win.focus()
  })
  await pause(1500)

  // Minimiert
  await app.evaluate(() => globalThis.__aufnahme.win.minimize())
  await pause(3000)
  await variants('minimiert (3 s)')
  await probeComposed('minimiert')
  if (flags.samples) await saveSample('minimiert')
  await app.evaluate(() => {
    globalThis.__aufnahme.win.webContents.setBackgroundThrottling(false)
  })
  await variants('minimiert, Drosselung aus')
  await app.evaluate(() => {
    const a = globalThis.__aufnahme
    a.win.webContents.setBackgroundThrottling(true)
    a.win.restore()
    a.win.show()
  })
  await pause(1500)

  // Im Tray: der Weg der App (ADR 0025) verbirgt das Fenster mit `hide()`.
  await app.evaluate(() => globalThis.__aufnahme.win.hide())
  await pause(3000)
  await variants('im Tray (hide, 3 s)')
  await probeComposed('im Tray')
  await app.evaluate(() => globalThis.__aufnahme.win.webContents.setBackgroundThrottling(false))
  await variants('im Tray, Drosselung aus')
  await probeComposed('im Tray, Drosselung aus nur Fenster')
  await app.evaluate(() => globalThis.__aufnahme.view.webContents.setBackgroundThrottling(false))
  await probeComposed('im Tray, Drosselung aus Fenster und Gast')
  await pause(10000)
  await variants('im Tray, Drosselung aus, 13 s')
  await app.evaluate(() => {
    const a = globalThis.__aufnahme
    a.win.webContents.setBackgroundThrottling(true)
    a.win.show()
    a.win.focus()
  })
  await pause(2000)
  states.push(await probe('wieder sichtbar'))

  // Zeiten: zehn Läufe im sichtbaren Zustand.
  result.timing = await app.evaluate(async () => {
    const a = globalThis.__aufnahme
    const median = (xs) => {
      const s = [...xs].sort((p, q) => p - q)
      return Math.round((s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2)
    }
    const webpSize = (b) => {
      const kind = b.toString('ascii', 12, 16)
      if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) }
      if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff }
      if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { width: 1 + (v & 0x3fff), height: 1 + ((v >> 14) & 0x3fff) } }
      return kind
    }
    const runs = []
    const LONG = 1568
    let dbg
    try {
      a.win.webContents.debugger.attach('1.3')
      dbg = a.win.webContents.debugger
    } catch (error) {
      dbg = String(error)
    }
    for (let i = 0; i < 10; i++) {
      const r = {}
      let t = performance.now()
      const image = await a.win.webContents.capturePage()
      r.capture = performance.now() - t
      const full = a.pngSize(image.toPNG())
      r.full = full
      const dip = image.getSize()
      const factor = 1 // resize() rechnet hier in physischen Pixeln wie getSize()
      t = performance.now()
      const long = Math.max(full.width, full.height)
      const small =
        long > LONG
          ? image.resize(
              full.width >= full.height
                ? { width: Math.round(LONG / factor), quality: 'best' }
                : { height: Math.round(LONG / factor), quality: 'best' }
            )
          : image
      r.resize = performance.now() - t
      t = performance.now()
      const png = small.toPNG()
      r.png = performance.now() - t
      r.pngBytes = png.length
      r.small = a.pngSize(png)
      t = performance.now()
      const jpeg = small.toJPEG(85)
      r.jpeg = performance.now() - t
      r.jpegBytes = jpeg.length
      // WebP 1: im Renderer über OffscreenCanvas (PNG hin, WebP zurück, inkl. Übertragung).
      t = performance.now()
      const b64 = await a.win.webContents.executeJavaScript(`(async () => {
        const bytes = Uint8Array.from(atob('${png.toString('base64')}'), (c) => c.charCodeAt(0))
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        const canvas = new OffscreenCanvas(bmp.width, bmp.height)
        canvas.getContext('2d').drawImage(bmp, 0, 0)
        const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.8 })
        const buf = new Uint8Array(await blob.arrayBuffer())
        let s = ''
        for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
        return blob.type + '|' + btoa(s)
      })()`)
      r.webpCanvas = performance.now() - t
      const [type, data] = b64.split('|')
      r.webpCanvasType = type
      const webp = Buffer.from(data, 'base64')
      r.webpCanvasBytes = webp.length
      r.webpCanvasSize = webpSize(webp)
      // WebP 2: CDP Page.captureScreenshot (nur die Seite, kein Gast), gleich verkleinert.
      if (typeof dbg !== 'string') {
        const css = a.win.getContentSize()
        t = performance.now()
        const shot = await dbg.sendCommand('Page.captureScreenshot', {
          format: 'webp',
          quality: 80,
          clip: { x: 0, y: 0, width: css[0], height: css[1], scale: r.small.width / full.width } // CDP rechnet die Skalierung des Bildschirms dazu
        })
        r.webpCdp = performance.now() - t
        const bytes = Buffer.from(shot.data, 'base64')
        r.webpCdpBytes = bytes.length
        r.webpCdpSize = webpSize(bytes)
      }
      r.total = r.capture + r.resize + r.png
      runs.push(r)
    }
    if (typeof dbg !== 'string') dbg.detach()
    const keys = ['capture', 'resize', 'png', 'jpeg', 'webpCanvas', 'webpCdp', 'total']
    const med = Object.fromEntries(
      keys.filter((k) => runs[0][k] !== undefined).map((k) => [k, median(runs.map((r) => r[k]))])
    )
    const bytes = Object.fromEntries(
      ['pngBytes', 'jpegBytes', 'webpCanvasBytes', 'webpCdpBytes']
        .filter((k) => runs[0][k] !== undefined)
        .map((k) => [k, median(runs.map((r) => r[k]))])
    )
    const { width, height } = runs[0].small
    return {
      full: runs[0].full,
      small: runs[0].small,
      median: med,
      max: Object.fromEntries(Object.keys(med).map((k) => [k, Math.round(Math.max(...runs.map((r) => r[k])))])),
      bytes,
      webpCanvasType: runs[0].webpCanvasType,
      webpCanvasSize: runs[0].webpCanvasSize,
      webpCdpSize: runs[0].webpCdpSize,
      debugger: typeof dbg === 'string' ? dbg : 'ok',
      claudeTokens: Math.round((width * height) / 750)
    }
  })

  // Gast dazusetzen: Zeit und Ergebnis.
  result.composed = await app.evaluate(async () => {
    const a = globalThis.__aufnahme
    const runs = []
    for (let i = 0; i < 10; i++) {
      const c = await a.composed()
      runs.push({ captureMs: c.captureMs, composeMs: c.composeMs })
      if (i === 0) a.lastComposed = c.image
    }
    const median = (xs) => Math.round([...xs].sort((p, q) => p - q)[5])
    return {
      captureMs: median(runs.map((r) => r.captureMs)),
      composeMs: median(runs.map((r) => r.composeMs))
    }
  })
  if (flags.samples) await saveSample('zusammengesetzt', true)

  // Terminal im Bild? Zahl der Farben im Ausschnitt des Terminals (Text ergibt viele), dazu das Bild ansehen.
  result.terminalPixels = await app.evaluate(async (_e, rect) => {
    if (!rect) return undefined
    const a = globalThis.__aufnahme
    const image = await a.win.webContents.capturePage({
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(Math.min(rect.width, 600)),
      height: Math.round(Math.min(rect.height, 200))
    })
    const bitmap = image.toBitmap()
    const seen = new Set()
    for (let i = 0; i < bitmap.length; i += 4 * 7) seen.add(`${bitmap[i]},${bitmap[i + 1]},${bitmap[i + 2]}`)
    return { distinctColors: seen.size }
  }, result.terminal.rect)
} finally {
  // Fenster ohne Rückfrage zerstören, App beenden (die Shell endet mit ihr).
  await app
    .evaluate(({ app: electronApp, BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows()) win.destroy()
      electronApp.exit(0)
    })
    .catch(() => undefined)
  await app.close().catch(() => undefined)
  if (!flags.samples) await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  else await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => undefined)
}

console.log(JSON.stringify(result, null, 2))

async function saveSample(name, composedImage = false) {
  const files = await app.evaluate(
    async (_e, { composedImage }) => {
      const a = globalThis.__aufnahme
      const image = composedImage ? a.lastComposed : await a.win.webContents.capturePage()
      const full = a.pngSize(image.toPNG())
      const factor = 1
      const small = image.resize({ width: Math.round(1568 / factor), quality: 'best' })
      return { png: small.toPNG().toString('base64'), jpeg: small.toJPEG(80).toString('base64') }
    },
    { composedImage }
  )
  await writeFile(join(samples, `${name}.png`), Buffer.from(files.png, 'base64'))
  await writeFile(join(samples, `${name}.jpg`), Buffer.from(files.jpeg, 'base64'))
}
