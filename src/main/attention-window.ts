/**
 * Zeigt am Fenster und an der App, dass Sessions dich brauchen (`attention.ts`
 * entscheidet, wann). Unter macOS nicht geprüft.
 */
import { app, BrowserWindow, nativeImage, type NativeImage } from 'electron'
import type { Session } from '../shared/session'
import { attentionOf, dotBitmap, NEEDS_YOU_COLOR, signalsFor, windowTitle } from './attention'
import { logInfo } from './logger'
import { setBaseTitle } from './window-title'
import { messages } from '../shared/i18n/current'
import type { PlatformId } from './ports/host-platform'

/** Je Fenster die wartenden Sessions der letzten Abfrage. */
const waitingOf = new WeakMap<BrowserWindow, ReadonlySet<string>>()
/** Je offenes Fenster die Zahl, für die Plakette am Dock. */
const counts = new Map<BrowserWindow, number>()
const followed = new WeakSet<BrowserWindow>()
let dot: NativeImage | undefined

function dotImage(): NativeImage {
  const size = 16
  dot ??= nativeImage.createFromBitmap(dotBitmap(NEEDS_YOU_COLOR, size), { width: size, height: size })
  return dot
}

function updateDock(host: PlatformId, bounce: boolean): void {
  if (!signalsFor(host).dock || !app.dock) return
  if (bounce) app.dock.bounce('informational')
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0)
  app.dock.setBadge(total ? String(total) : '')
}

/** Beim ersten Mal: Fokus beendet das Blinken, Schließen zählt das Fenster nicht mehr. */
function follow(host: PlatformId, window: BrowserWindow): void {
  if (followed.has(window)) return
  followed.add(window)
  window.on('focus', () => {
    if (signalsFor(host).flashFrame) window.flashFrame(false)
  })
  window.on('closed', () => {
    counts.delete(window)
    updateDock(host, false)
  })
}

/** Nach jeder neuen Liste der Sessions eines Fensters. */
export function showAttention(host: PlatformId, window: BrowserWindow, name: string, sessions: readonly Session[]): void {
  if (window.isDestroyed()) return
  follow(host, window)
  const signals = signalsFor(host)
  const { waiting, alert } = attentionOf(waitingOf.get(window), sessions, window.isFocused())
  waitingOf.set(window, waiting)
  counts.set(window, waiting.size)
  setBaseTitle(window, windowTitle(name, waiting.size))
  if (signals.overlayIcon) {
    if (waiting.size) window.setOverlayIcon(dotImage(), messages().dialogs.attention.overlay(waiting.size))
    else window.setOverlayIcon(null, '')
  }
  if (alert) logInfo('attention.alert', { waiting: waiting.size })
  if (alert && signals.flashFrame) window.flashFrame(true)
  updateDock(host, alert)
}
