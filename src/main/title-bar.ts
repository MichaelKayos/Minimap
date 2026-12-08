/**
 * Der eigene Fensterrahmen (app-rahmen/28, ADR 0012): Optionen des Fensters,
 * Höhe der Fensterknöpfe beim Zoomen und das App-Menü als Popup am ☰-Knopf.
 *
 * Unter Windows und Linux zeichnet das System die Fensterknöpfe über
 * `titleBarOverlay`, in den Farben der App. Unter macOS bleibt die Ampel, mittig
 * in der Titelzeile, und das Menü in der Menüleiste des Systems.
 */
import { BrowserWindow, Menu, type BrowserWindowConstructorOptions, type WebContents } from 'electron'
import { TITLE_BAR_HEIGHT } from '../shared/title-bar'
import type { PlatformId } from './ports/host-platform'

/** Wie `--sidebar` und `--muted` in `App.vue`: Die Knöpfe stehen auf der Fläche der Titelzeile. */
const OVERLAY_COLOR = '#15191f'
const OVERLAY_SYMBOL_COLOR = '#a4afbf'
/** Die Ampel ist 14 px hoch: so steht sie mittig in der Zeile. */
const TRAFFIC_LIGHTS = { x: 14, y: (TITLE_BAR_HEIGHT - 14) / 2 }

type FrameOptions = Pick<BrowserWindowConstructorOptions, 'titleBarStyle' | 'titleBarOverlay' | 'trafficLightPosition'>

/** Die Optionen des Rahmens für `new BrowserWindow`, je System. */
export function frameOptions(host: PlatformId): FrameOptions {
  if (host === 'darwin') return { titleBarStyle: 'hidden', trafficLightPosition: TRAFFIC_LIGHTS }
  return {
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: OVERLAY_COLOR, symbolColor: OVERLAY_SYMBOL_COLOR, height: TITLE_BAR_HEIGHT }
  }
}

/**
 * Die Höhe der Fensterknöpfe in Pixeln des Fensters. Sie wächst nicht mit dem
 * Zoom der Seite; die Titelzeile schon. Also geht sie mit.
 */
export function overlayHeight(zoomFactor: number): number {
  return Math.round(TITLE_BAR_HEIGHT * zoomFactor)
}

type OverlayWindow = Pick<BrowserWindow, 'isDestroyed' | 'setTitleBarOverlay' | 'webContents'>

/** Setzt die Höhe der Fensterknöpfe auf die Titelzeile beim Zoom dieses Fensters. */
export function fitTitleBarOverlay(host: PlatformId, window: OverlayWindow): void {
  if (host === 'darwin' || window.isDestroyed()) return
  window.setTitleBarOverlay({ height: overlayHeight(window.webContents.getZoomFactor()) })
}

/** Die Schritte des Zooms wie bei den Rollen von Electron: halbe Stufen, „Originalgröße“ auf 0. */
export type ZoomStep = 'in' | 'out' | 'reset'

export function nextZoomLevel(level: number, step: ZoomStep): number {
  if (step === 'reset') return 0
  return level + (step === 'in' ? 0.5 : -0.5)
}

/**
 * Zoomt das Fenster und passt danach die Knöpfe aller Fenster an: Chromium
 * zoomt alle Seiten desselben Ursprungs mit, also alle Fenster der App.
 */
export function changeZoom(host: PlatformId, window: BrowserWindow, step: ZoomStep): void {
  const contents = window.webContents
  contents.setZoomLevel(nextZoomLevel(contents.getZoomLevel(), step))
  for (const open of BrowserWindow.getAllWindows()) fitTitleBarOverlay(host, open)
}

/** Eine Stelle in der Seite, in CSS-Pixeln. */
interface PagePoint {
  x: number
  y: number
}

/**
 * Öffnet das App-Menü als Popup an einer Stelle der Seite. `popup` will Pixel
 * des Fensters, die Seite schickt CSS-Pixel; dazwischen liegt der Zoom.
 * Unter macOS steht das Menü in der Menüleiste des Systems.
 */
export function showAppMenu(host: PlatformId, contents: WebContents, { x, y }: PagePoint): void {
  if (host === 'darwin') return
  const window = BrowserWindow.fromWebContents(contents)
  const menu = Menu.getApplicationMenu()
  if (!window || !menu) return
  const zoom = contents.getZoomFactor()
  menu.popup({ window, x: Math.round(x * zoom), y: Math.round(y * zoom) })
}
