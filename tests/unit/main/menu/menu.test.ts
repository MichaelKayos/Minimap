/**
 * Das Menü der App an und ab (technik/148): Es baut sich bei einem Wechsel der
 * Sprache neu, und der Abbau nimmt jeden seiner Zuhörer wieder ab. Früher prüfte
 * das der Test des Zusammenbaus; seit technik/168 ist das Menü dort ersetzt.
 */
import { describe, expect, it, vi } from 'vitest'
import { app as appContract } from '@src/shared/contract/app'
import type { SettingKey } from '@src/shared/settings'
import type { Language } from '@src/shared/i18n'
import type { MenuParts } from '@src/main/menu/menu'

import { installMenu } from '@src/main/menu/menu'
import type { MenuHost } from '@src/main/ports/menu-host'

/** Das native Menü ohne Electron (Port `MenuHost`): zählt, wie oft es gesetzt wurde, und merkt sich die Schalter. */
function fakeMenus() {
  const switched = new Map<string, boolean>()
  const checked = new Map<string, boolean>()
  const menus = {
    popup: vi.fn(),
    setAppMenu: vi.fn(),
    setEnabled: vi.fn((id: string, enabled: boolean) => void switched.set(id, enabled)),
    setChecked: vi.fn((id: string, on: boolean) => void checked.set(id, on)),
    popupAppMenu: vi.fn()
  } satisfies MenuHost
  return { menus, switched, checked }
}

/** Eine Menge Zuhörer mit Abmelden, wie Sprache, Seitenleiste und „Claude bereit“ sie halten. */
function listeners<T extends unknown[]>() {
  const set = new Set<(...args: T) => void>()
  return {
    set,
    add: (listener: (...args: T) => void) => {
      set.add(listener)
      return () => void set.delete(listener)
    }
  }
}

function menuParts({ ready: isReady = true, focusedEnvironment = true } = {}) {
  const native = fakeMenus()
  const language = listeners<[Language]>()
  const ready = listeners<[]>()
  const settings = listeners<[SettingKey]>()
  const focus = { active: 0 }
  const broadcast = vi.fn()
  const parts = {
    menus: native.menus,
    platform: { id: 'linux' },
    appFiles: { info: () => ({ packaged: false, version: '1.0.0', runtime: '1' }), logFolder: () => '/logs' },
    settings: { get: () => false, set: vi.fn(), onSet: settings.add },
    opener: { chooseEnvironment: vi.fn() },
    broadcast,
    diagnostics: { diagnosticsRecording: () => false },
    host: { dialog: {}, shell: {} },
    windows: { showStartWindow: vi.fn(), zoomPage: vi.fn() },
    registry: { focusedPage: () => ({ id: 1 }), environmentOf: () => (focusedEnvironment ? { path: '/a' } : null) },
    language: {
      languageSetting: () => 'system',
      setLanguageSetting: vi.fn(),
      onLanguageChanged: language.add
    },
    claudeReady: { ready: () => isReady, onChanged: ready.add },
    log: { error: vi.fn() },
    shell: {
      on: () => {
        focus.active++
        return { dispose: () => void focus.active-- }
      }
    }
  } as unknown as MenuParts
  const active = () => ({
    language: language.set.size,
    ready: ready.set.size,
    settings: settings.set.size,
    focus: focus.active
  })
  return { parts, language, settings, broadcast, active, native }
}

describe('installMenu', () => {
  it('baut das Menü neu, wenn sich die Sprache ändert, und meldet es den Fenstern', () => {
    const { parts, language, broadcast, native } = menuParts()

    const menu = installMenu(parts)
    expect(native.menus.setAppMenu).toHaveBeenCalledOnce()
    for (const listener of language.set) listener('en')

    expect(native.menus.setAppMenu).toHaveBeenCalledTimes(2)
    expect(broadcast).toHaveBeenCalledWith(appContract.languageChanged, 'en')
    menu.dispose()
  })

  it('nimmt beim Abbau jeden Zuhörer ab: Sprache, Seitenleiste, „Claude bereit“ und den Fokus der Fenster', () => {
    const { parts, active } = menuParts()

    const menu = installMenu(parts)
    expect(active()).toEqual({ language: 1, ready: 1, settings: 1, focus: 1 })

    menu.dispose()

    expect(active()).toEqual({ language: 0, ready: 0, settings: 0, focus: 0 })
  })

  it('schaltet die Einträge einer Umgebung nach dem Fenster vorn und „Neue Session“ nach Claude Code (U14, app-rahmen/32)', () => {
    const ready = menuParts({ ready: true })
    installMenu(ready.parts).dispose()
    expect(ready.native.switched.get('file-search')).toBe(true)
    expect(ready.native.switched.get('new-session')).toBe(true)

    const waiting = menuParts({ ready: false })
    installMenu(waiting.parts).dispose()
    expect(waiting.native.switched.get('file-search')).toBe(true)
    expect(waiting.native.switched.get('new-session')).toBe(false)

    const start = menuParts({ focusedEnvironment: false })
    installMenu(start.parts).dispose()
    expect(start.native.switched.get('file-search')).toBe(false)
    expect(start.native.switched.get('open-folder')).toBeUndefined()
  })

  it('hakt „Ansicht → Seitenleiste“ nach dem Stand an, auch wenn er gleich bleibt (app-rahmen/31)', () => {
    const { parts, settings, native } = menuParts()
    const menu = installMenu(parts)
    for (const listener of settings.set) listener('autoSave')
    expect(native.menus.setChecked).not.toHaveBeenCalled()
    for (const listener of settings.set) listener('sidebarCollapsed')
    expect(native.menus.setChecked).toHaveBeenLastCalledWith('sidebar-toggle', true)
    menu.dispose()
  })

  describe('Diagnose aufzeichnen', () => {
    /** Das Menü mit einer Diagnose, die der Test steuert; heraus kommen die Befehle des Menüs und die Meldung. */
    function withDiagnostics(overrides: Record<string, unknown>) {
      const made = menuParts()
      let recording = false
      const page = { isDestroyed: () => false, send: vi.fn() }
      Object.assign(made.parts, {
        registry: { focusedPage: () => page, environmentOf: () => ({ path: '/a' }) },
        diagnostics: {
          diagnosticsRecording: () => recording,
          startDiagnostics: vi.fn(() => {
            recording = true
            return Promise.resolve()
          }),
          stopDiagnostics: vi.fn(() => {
            recording = false
            return Promise.resolve()
          }),
          ...overrides
        }
      })
      installMenu(made.parts).dispose()
      const actions = made.native.menus.setAppMenu.mock.calls[0]?.[0] as {
        startDiagnostics(): void
        stopDiagnostics(): void
      }
      const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
      return { ...made, actions, page, settle }
    }

    it('startet die Aufzeichnung und schaltet danach „Stopp“ ein, „Start“ aus', async () => {
      const { actions, native, settle } = withDiagnostics({})
      actions.startDiagnostics()
      expect(native.switched.get('diagnostics-start')).toBe(false)
      await settle()
      expect(native.switched.get('diagnostics-start')).toBe(false)
      expect(native.switched.get('diagnostics-stop')).toBe(true)
    })

    it('beendet die Aufzeichnung und schaltet „Start“ wieder ein', async () => {
      const { actions, native, settle } = withDiagnostics({ diagnosticsRecording: () => false })
      actions.stopDiagnostics()
      await settle()
      expect(native.switched.get('diagnostics-start')).toBe(true)
      expect(native.switched.get('diagnostics-stop')).toBe(false)
    })

    it('meldet einen Fehler beim Start im Fenster und schaltet nach dem Stand der Aufzeichnung', async () => {
      const failure = new Error('kaputt')
      const { actions, parts, page, native, settle } = withDiagnostics({
        startDiagnostics: () => Promise.reject(failure)
      })
      actions.startDiagnostics()
      await settle()
      expect(parts.log.error).toHaveBeenCalledWith('diagnostics.start', failure)
      expect(page.send).toHaveBeenCalledOnce()
      expect(native.switched.get('diagnostics-start')).toBe(true)
    })

    it('meldet einen Fehler beim Beenden unter eigenem Namen', async () => {
      const failure = new Error('kaputt')
      const { actions, parts, page, settle } = withDiagnostics({ stopDiagnostics: () => Promise.reject(failure) })
      actions.stopDiagnostics()
      await settle()
      expect(parts.log.error).toHaveBeenCalledWith('diagnostics.stop', failure)
      expect(page.send).toHaveBeenCalledOnce()
    })
  })
})
