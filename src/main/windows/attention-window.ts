/**
 * Zeigt am Fenster und an der App, dass Sessions und Inbox-Aktionen dich brauchen.
 * Was das System dafür zeigt, tun Fenster und Dock des Ports WindowHost.
 */
import type { Session } from '../../shared/session'
import { attentionOf, signalsFor, windowTitle } from './attention'
import type { TitledWindow, WindowTitles } from './window-title'
import { messages } from '../../shared/i18n/current'
import type { AppWindow, WindowHost } from '../ports/app-windows'
import type { PlatformId } from '../ports/host-platform'
import type { Logger } from '../ports/logger'

type AttentionWindow = TitledWindow & Pick<AppWindow, 'isFocused' | 'flashFrame' | 'setAttentionDot' | 'on'>
type Dock = WindowHost['setDock']
type Effects = { dock: Dock; log: Pick<Logger, 'info'> }

interface WindowAttention {
  sessions: readonly Session[]
  plugin: readonly string[]
  waiting?: ReadonlySet<string> | undefined
  receivedPlugin: boolean
}

export function createAttention({ setBaseTitle }: Pick<WindowTitles, 'setBaseTitle'>) {
  const values = new Map<number, WindowAttention>()

  function updateDock(host: PlatformId, dock: Dock, bounce: boolean): void {
    if (!signalsFor(host).dock) return
    const uniquePlugin = new Set<string>()
    let total = 0
    for (const { waiting, plugin } of values.values()) {
      total += (waiting?.size ?? 0) - plugin.length
      for (const id of plugin) uniquePlugin.add(id)
    }
    total += uniquePlugin.size
    dock(total ? String(total) : '', bounce)
  }

  function stateFor(host: PlatformId, pageId: number, window: AttentionWindow, dock: Dock): WindowAttention {
    const current = values.get(pageId)
    if (current) return current
    const state: WindowAttention = { sessions: [], plugin: [], receivedPlugin: false }
    values.set(pageId, state)
    window.on('focus', () => {
      if (signalsFor(host).flashFrame) window.flashFrame(false)
    })
    window.on('closed', () => {
      values.delete(pageId)
      updateDock(host, dock, false)
    })
    return state
  }

  function display(
    host: PlatformId,
    pageId: number,
    window: AttentionWindow,
    name: string,
    state: WindowAttention,
    { dock, log }: Effects
  ): void {
    const signals = signalsFor(host)
    const { waiting, alert } = attentionOf(state.waiting, state.sessions, window.isFocused(), state.plugin)
    state.waiting = waiting
    setBaseTitle(pageId, window, windowTitle(name, waiting.size))
    if (signals.overlayIcon)
      window.setAttentionDot(waiting.size ? messages().dialogs.attention.overlay(waiting.size) : null)
    if (alert) log.info('attention.alert', { waiting: waiting.size })
    if (alert && signals.flashFrame) window.flashFrame(true)
    updateDock(host, dock, alert)
  }

  function showAttention(
    host: PlatformId,
    pageId: number,
    window: AttentionWindow,
    name: string,
    sessions: readonly Session[],
    effects: Effects
  ): void {
    if (window.isDestroyed()) return
    const state = stateFor(host, pageId, window, effects.dock)
    state.sessions = sessions
    display(host, pageId, window, name, state, effects)
  }

  function showPluginAttention(
    host: PlatformId,
    pageId: number,
    window: AttentionWindow,
    name: string,
    root: string,
    ids: readonly string[],
    effects: Effects
  ): void {
    if (window.isDestroyed()) return
    const state = stateFor(host, pageId, window, effects.dock)
    state.plugin = [...new Set(ids.map((id) => JSON.stringify([root, id])))]
    if (!state.receivedPlugin && state.waiting) state.waiting = new Set([...state.waiting, ...state.plugin])
    state.receivedPlugin = true
    display(host, pageId, window, name, state, effects)
  }

  return { showAttention, showPluginAttention }
}
