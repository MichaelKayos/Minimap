/**
 * Zeigt am Fenster und an der App, dass Sessions dich brauchen (`attention.ts`
 * entscheidet, wann). Was das System dafür zeigt, tun Fenster und Dock des
 * Ports `WindowHost`. Unter macOS nicht geprüft.
 */
import type { Session } from '../../shared/session'
import { attentionOf, signalsFor, windowTitle } from './attention'
import type { TitledWindow, WindowTitles } from './window-title'
import { messages } from '../../shared/i18n/current'
import type { AppWindow, WindowHost } from '../ports/app-windows'
import type { PlatformId } from '../ports/host-platform'
import type { Logger } from '../ports/logger'

/** Ein Fenster, so weit es hier gebraucht wird. */
type AttentionWindow = TitledWindow & Pick<AppWindow, 'isFocused' | 'flashFrame' | 'setAttentionDot' | 'on'>

/** Das Dock des Systems (`WindowHost.setDock`). */
type Dock = WindowHost['setDock']

/**
 * Was die Fenster über „braucht dich“ halten, nach der `id` der Seite des Fensters, nicht nach dem Objekt
 * (technik/118): je Fenster die wartenden Sessions der letzten Abfrage, die Zahl für die Plakette am Dock und
 * welche Fenster schon verfolgt werden.
 */
export function createAttention({ setBaseTitle }: Pick<WindowTitles, 'setBaseTitle'>) {
  const waitingOf = new Map<number, ReadonlySet<string>>()
  const counts = new Map<number, number>()
  const followed = new Set<number>()

  function updateDock(host: PlatformId, dock: Dock, bounce: boolean): void {
    if (!signalsFor(host).dock) return
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0)
    dock(total ? String(total) : '', bounce)
  }

  /** Beim ersten Mal: Fokus beendet das Blinken, Schließen zählt das Fenster nicht mehr. */
  function follow(host: PlatformId, pageId: number, window: AttentionWindow, dock: Dock): void {
    if (followed.has(pageId)) return
    followed.add(pageId)
    window.on('focus', () => {
      if (signalsFor(host).flashFrame) window.flashFrame(false)
    })
    window.on('closed', () => {
      counts.delete(pageId)
      waitingOf.delete(pageId)
      followed.delete(pageId)
      updateDock(host, dock, false)
    })
  }

  /** Nach jeder neuen Liste der Sessions eines Fensters; `pageId` ist die `id` seiner Seite. */
  function showAttention(
    host: PlatformId,
    pageId: number,
    window: AttentionWindow,
    name: string,
    sessions: readonly Session[],
    { dock, log }: { dock: Dock; log: Pick<Logger, 'info'> }
  ): void {
    if (window.isDestroyed()) return
    follow(host, pageId, window, dock)
    const signals = signalsFor(host)
    const { waiting, alert } = attentionOf(waitingOf.get(pageId), sessions, window.isFocused())
    waitingOf.set(pageId, waiting)
    counts.set(pageId, waiting.size)
    setBaseTitle(pageId, window, windowTitle(name, waiting.size))
    if (signals.overlayIcon) {
      window.setAttentionDot(waiting.size ? messages().dialogs.attention.overlay(waiting.size) : null)
    }
    if (alert) log.info('attention.alert', { waiting: waiting.size })
    if (alert && signals.flashFrame) window.flashFrame(true)
    updateDock(host, dock, alert)
  }

  return { showAttention }
}
