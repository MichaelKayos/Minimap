/**
 * Zeigt am Fenster und an der App, dass Sessions dich brauchen (`attention.ts`
 * entscheidet, wann). Unter macOS nicht geprüft.
 */
import { app, nativeImage, type NativeImage } from 'electron'
import type { Session } from '../../shared/session'
import { attentionOf, dotBitmap, NEEDS_YOU_COLOR, signalsFor, windowTitle } from './attention'
import { setBaseTitle, type TitledWindow } from './window-title'
import { messages } from '../../shared/i18n/current'
import type { PlatformId } from '../ports/host-platform'
import type { Logger } from '../ports/logger'

/** Ein Fenster, so weit es hier gebraucht wird; Electrons Fenster passt. */
interface AttentionWindow extends TitledWindow {
  isFocused(): boolean
  flashFrame(flag: boolean): void
  setOverlayIcon(overlay: NativeImage | null, description: string): void
  on(event: 'focus', listener: () => void): unknown
  on(event: 'closed', listener: () => void): unknown
}

// Alle Tabellen nach der `id` der Seite des Fensters, nicht nach dem Objekt (technik/118).
/** Je Fenster die wartenden Sessions der letzten Abfrage. */
const waitingOf = new Map<number, ReadonlySet<string>>()
/** Je offenes Fenster die Zahl, für die Plakette am Dock. */
const counts = new Map<number, number>()
const followed = new Set<number>()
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
function follow(host: PlatformId, pageId: number, window: AttentionWindow): void {
  if (followed.has(pageId)) return
  followed.add(pageId)
  window.on('focus', () => {
    if (signalsFor(host).flashFrame) window.flashFrame(false)
  })
  window.on('closed', () => {
    counts.delete(pageId)
    waitingOf.delete(pageId)
    followed.delete(pageId)
    updateDock(host, false)
  })
}

/** Nach jeder neuen Liste der Sessions eines Fensters; `pageId` ist die `id` seiner Seite. */
export function showAttention(
  host: PlatformId,
  pageId: number,
  window: AttentionWindow,
  name: string,
  sessions: readonly Session[],
  log: Pick<Logger, 'info'>
): void {
  if (window.isDestroyed()) return
  follow(host, pageId, window)
  const signals = signalsFor(host)
  const { waiting, alert } = attentionOf(waitingOf.get(pageId), sessions, window.isFocused())
  waitingOf.set(pageId, waiting)
  counts.set(pageId, waiting.size)
  setBaseTitle(pageId, window, windowTitle(name, waiting.size))
  if (signals.overlayIcon) {
    if (waiting.size) window.setOverlayIcon(dotImage(), messages().dialogs.attention.overlay(waiting.size))
    else window.setOverlayIcon(null, '')
  }
  if (alert) log.info('attention.alert', { waiting: waiting.size })
  if (alert && signals.flashFrame) window.flashFrame(true)
  updateDock(host, alert)
}
