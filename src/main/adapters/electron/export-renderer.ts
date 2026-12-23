/**
 * Port `ExportRenderer` mit Electron (agent-driven-interactions/24): Ein unsichtbares Fenster in einer eigenen,
 * flüchtigen Partition lädt das HTML des Exportstands aus einer Temp-Datei in einem eigenen Ordner (I18: eine
 * `data:`-Adresse hat eine Längengrenze), ohne JavaScript, ohne Preload, ohne Node und in der Sandbox. Jede Anfrage
 * außer dieser einen Datei ist gesperrt, ebenso Navigation, neue Fenster, Berechtigungen und Downloads. PDF kommt aus
 * `printToPDF`, PNG aus `Page.captureScreenshot` über die ganze Seite; eine Seite über den Grenzen (`export-limits.ts`)
 * ist `too_large`, nie still abgeschnitten (B32). Danach geht das Fenster zu und der Ordner weg, auch nach einer
 * Zeitüberschreitung, denn die Datei kann private Antworten enthalten; jeder Schritt hat eine Zeitgrenze.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { BrowserWindow, session as electronSession } from 'electron'
import type { ExportRefusal } from '../../../shared/interactions/export/document'
import type { ExportRenderer } from '../../ports/interaction-export'
import { pngHeightOf, renderableHtml, sameFile } from './export-limits'

/** So lange darf eine Darstellung samt Laden höchstens dauern. */
const RENDER_LIMIT_MS = 15_000
const WIDTH = 1024
const HEIGHT = 768

function withLimit<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), RENDER_LIMIT_MS)
    work.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error('failed'))
      }
    )
  })
}

/**
 * Die eine flüchtige Partition der Exporte (ohne `persist:`): Sie lädt nur die Dateien, die gerade dargestellt werden
 * (`allowed`, ihre Pfade), und erlaubt keine Berechtigung und keinen Download.
 */
function lockedSession(allowed: ReadonlySet<string>) {
  const partition = electronSession.fromPartition('minimap-export', { cache: false })
  partition.webRequest.onBeforeRequest((details, callback) =>
    callback({ cancel: ![...allowed].some((path) => sameFile(details.url, path)) })
  )
  partition.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  partition.setPermissionCheckHandler(() => false)
  partition.on('will-download', (event) => event.preventDefault())
  return partition
}

async function pngOf(window: BrowserWindow): Promise<Uint8Array | ExportRefusal<'too_large'>> {
  const cdp = window.webContents.debugger
  cdp.attach('1.3')
  try {
    const metrics = (await cdp.sendCommand('Page.getLayoutMetrics')) as { cssContentSize?: { height?: number } }
    const height = pngHeightOf(metrics.cssContentSize?.height, HEIGHT)
    if (typeof height !== 'number') return height
    const shot = (await cdp.sendCommand('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: WIDTH, height, scale: 1 }
    })) as { data: string }
    return Buffer.from(shot.data, 'base64')
  } finally {
    cdp.detach()
  }
}

export function electronExportRenderer(): ExportRenderer {
  const allowed = new Set<string>()
  let partition: ReturnType<typeof lockedSession> | undefined

  /** Lädt die Datei `page` im gesperrten Fenster und stellt sie im Format dar. */
  async function shown(page: string, format: 'pdf' | 'png') {
    partition ??= lockedSession(allowed)
    const session = partition
    allowed.add(page)
    const window = new BrowserWindow({
      show: false,
      width: WIDTH,
      height: HEIGHT,
      webPreferences: {
        session,
        javascript: false,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        spellcheck: false
      }
    })
    const contents = window.webContents
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event) => event.preventDefault())
    try {
      await withLimit(window.loadURL(pathToFileURL(page).href))
      const bytes = await withLimit(format === 'pdf' ? contents.printToPDF({ printBackground: true }) : pngOf(window))
      return 'reason' in bytes ? bytes : { bytes: new Uint8Array(bytes) }
    } finally {
      allowed.delete(page)
      window.destroy()
      void session.clearStorageData().catch(() => undefined)
    }
  }

  return {
    async render(html, format) {
      const fits = renderableHtml(html)
      if (fits !== true) return fits
      let folder: string | undefined
      try {
        folder = await mkdtemp(join(tmpdir(), 'minimap-export-'))
        const page = join(folder, 'export.html')
        await writeFile(page, html, { encoding: 'utf8', flag: 'wx' })
        return await shown(page, format)
      } catch {
        return { reason: 'unavailable' }
      } finally {
        // Auch nach einer Zeitüberschreitung: Die Datei kann private Antworten enthalten.
        if (folder) await rm(folder, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined)
      }
    }
  }
}
