/**
 * Das Menü der App an und ab (architecture/81): Es baut sich bei einem Wechsel der
 * Sprache neu, und der Abbau nimmt jeden seiner Zuhörer wieder ab. Früher prüfte
 * das der Test des Zusammenbaus; seit architecture/92 ist das Menü dort ersetzt.
 */
import { describe, expect, it, vi } from 'vitest'
import { app as appContract } from '@src/shared/contract/app'
import type { SettingKey } from '@src/shared/settings'
import type { Language } from '@src/shared/i18n'
import type { MenuParts } from '@src/main/menu/menu'

import { installMenu } from '@src/main/menu/menu'
import type { MenuActions, MenuHost } from '@src/main/ports/menu-host'
import { fakePage } from '@tests/fakes/connection'
import { switchesOff } from '@tests/support/switched-plugins'
import { eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { localEvents } from '@src/main/page/local-events'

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

/** Ein Ereignis des Schalters der Liste für `system-monitor`, mit Hülle wie vom Sink (architecture/135). */
let sequence = 0
function switchEvent(name: 'extension.enabled' | 'extension.disabled', extra: object = {}): CoreEvent {
  const payload = {
    extension: 'system-monitor',
    kind: 'core',
    ...(name === 'extension.disabled' && { reason: 'switched-off' }),
    ...extra
  }
  return { name, id: eventIdOf('test', ++sequence), at: 0, payload }
}

function menuParts({ ready: isReady = true, focusedEnvironment = true, disabled = [] as string[] } = {}) {
  const native = fakeMenus()
  const language = listeners<[Language]>()
  const ready = listeners<[]>()
  const settings = listeners<[SettingKey]>()
  const focus = { active: 0 }
  const broadcast = vi.fn()
  // Die Abonnenten im Hauptprozess, wie der Sink sie speist (architecture/135).
  const events = localEvents(vi.fn())
  const parts = {
    menus: native.menus,
    platform: { id: 'linux' },
    appFiles: { info: () => ({ packaged: false, version: '1.0.0', runtime: '1' }), logFolder: () => '/logs' },
    // Ohne Angabe ist keine Erweiterung abgeschaltet (erweiterungen/07); die übrigen Schalter sind aus.
    settings: {
      get: (key: SettingKey) => (key === 'pluginSwitches' ? switchesOff(disabled) : false),
      set: vi.fn(),
      onSet: settings.add
    },
    opener: { chooseEnvironment: vi.fn(() => Promise.resolve()) },
    broadcast,
    diagnostics: { diagnosticsRecording: () => false },
    host: { dialog: {}, shell: {} },
    windows: { showStartWindow: vi.fn(), zoomPage: vi.fn(), closeWindow: vi.fn(), openDevTools: vi.fn() },
    registry: { focusedPage: () => ({ id: 1 }), environmentOf: () => (focusedEnvironment ? { path: '/a' } : null) },
    language: {
      languageSetting: () => 'system',
      setLanguageSetting: vi.fn(),
      onLanguageChanged: language.add
    },
    claudeReady: { ready: () => isReady, onChanged: ready.add },
    events,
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
  return { parts, language, settings, broadcast, active, native, events }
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
    const { parts, active, events, native } = menuParts()

    const menu = installMenu(parts)
    expect(active()).toEqual({ language: 1, ready: 1, settings: 1, focus: 1 })

    menu.dispose()

    expect(active()).toEqual({ language: 0, ready: 0, settings: 0, focus: 0 })
    // Auch die Abos im Katalog enden (architecture/135).
    const calls = vi.mocked(native.menus.setEnabled).mock.calls.length
    events.deliver(switchEvent('extension.enabled'))
    expect(vi.mocked(native.menus.setEnabled).mock.calls.length).toBe(calls)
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

  it('schaltet die Befehle einer abgeschalteten Erweiterung aus und nach dem Einschalten wieder an (erweiterungen/07)', () => {
    const disabled: string[] = ['system-monitor']
    // Der Befehl als `string`: Der Test übersetzt auch ohne den Systemmonitor (Probe „Entfernen“, erweiterungen/22).
    const command = disabled[0] as Parameters<ReturnType<typeof installMenu>['run']>[1]
    const off = menuParts({ disabled })
    const menu = installMenu(off.parts)
    expect(off.native.switched.get('system-monitor')).toBe(false)
    expect(off.native.switched.get('file-search')).toBe(true)
    const page = { ...fakePage(7), isClosed: () => false, send: vi.fn() }
    menu.run(page as never, command)
    expect(page.send).not.toHaveBeenCalled()

    disabled.length = 0
    // Ein Fehlschlag der Aufsicht ändert die Liste nicht: Das Menü bleibt, wie es war.
    off.events.deliver(switchEvent('extension.disabled', { reason: 'crashed' }))
    expect(off.native.switched.get('system-monitor')).toBe(false)
    off.events.deliver(switchEvent('extension.enabled'))
    expect(off.native.switched.get('system-monitor')).toBe(true)
    menu.run(page as never, command)
    expect(page.send).toHaveBeenCalledOnce()
    menu.dispose()
  })

  it('hakt „Ansicht → Seitenleiste“ nach dem Stand an, auch wenn er gleich bleibt (app-rahmen/31)', () => {
    const { parts, settings, native } = menuParts()
    const menu = installMenu(parts)
    for (const listener of settings.set) listener('markdownMode')
    expect(native.menus.setChecked).not.toHaveBeenCalled()
    for (const listener of settings.set) listener('sidebarCollapsed')
    expect(native.menus.setChecked).toHaveBeenLastCalledWith('sidebar-toggle', true)
    menu.dispose()
  })

  it('hakt „Datei → Automatisch speichern“ nach dem Stand an, auch wenn die Seite Einstellungen ihn setzt (app-rahmen/75)', () => {
    const { parts, settings, native } = menuParts()
    let autoSave = true
    const value = (key: SettingKey) => (key === 'pluginSwitches' ? {} : key === 'autoSave' ? autoSave : false)
    parts.settings.get = value as MenuParts['settings']['get']
    const menu = installMenu(parts)
    for (const listener of settings.set) listener('autoSave')
    expect(native.menus.setChecked).toHaveBeenLastCalledWith('auto-save', true)
    autoSave = false
    for (const listener of settings.set) listener('autoSave')
    expect(native.menus.setChecked).toHaveBeenLastCalledWith('auto-save', false)
    menu.dispose()
  })

  it('schickt einen Befehl mit `window` im Register als ein Ereignis an die Seite, in der gewählt wurde (app-rahmen/49)', () => {
    const { parts, native } = menuParts()
    installMenu(parts).dispose()
    const actions = native.menus.setAppMenu.mock.calls[0]![0] as MenuActions
    const page = { isClosed: () => false, send: vi.fn() }
    actions.toWindow({ page: page as never, checked: false }, 'go-features')
    expect(page.send).toHaveBeenCalledOnce()
    expect(JSON.stringify(page.send.mock.calls[0])).toContain('go-features')
    // Ohne Fenster geht nichts hinaus; die Seitenleiste gleicht ihr Häkchen trotzdem ab.
    actions.toWindow({ page: null, checked: true }, 'sidebar-toggle')
    expect(page.send).toHaveBeenCalledOnce()
    expect(native.menus.setChecked).toHaveBeenLastCalledWith('sidebar-toggle', true)
  })

  it('führt die Befehle des Hauptprozesses aus seiner Tabelle aus', () => {
    const { parts, native } = menuParts()
    installMenu(parts).dispose()
    const actions = native.menus.setAppMenu.mock.calls[0]![0] as MenuActions
    const page = { id: 3 } as never
    actions.run({ page, checked: true }, 'auto-save')
    expect(parts.settings.set).toHaveBeenCalledWith('autoSave', true)
    actions.run({ page, checked: false }, 'zoom-in')
    expect(parts.windows.zoomPage).toHaveBeenCalledWith(page, 'in')
    actions.run({ page: null, checked: false }, 'zoom-out')
    expect(parts.windows.zoomPage).toHaveBeenCalledOnce()
    actions.run({ page: null, checked: false }, 'start-page')
    expect(parts.windows.showStartWindow).toHaveBeenCalledOnce()
    actions.run({ page, checked: false }, 'open-folder')
    expect(parts.opener.chooseEnvironment).toHaveBeenCalledWith(page)
    // „Diagnose → Entwicklerwerkzeuge öffnen“ an der Seite vorn; ohne Fenster nichts (security/07).
    actions.run({ page: null, checked: false }, 'diagnostics-devtools')
    expect(parts.windows.openDevTools).not.toHaveBeenCalled()
    actions.run({ page, checked: false }, 'diagnostics-devtools')
    expect(parts.windows.openDevTools).toHaveBeenCalledWith(page)
    // „Fenster schließen“ und Mod+W am letzten Tab (app-rahmen/98): das Fenster der Seite, wie sein ✕.
    actions.run({ page: null, checked: false }, 'window-close')
    expect(parts.windows.closeWindow).not.toHaveBeenCalled()
    actions.run({ page, checked: false }, 'window-close')
    expect(parts.windows.closeWindow).toHaveBeenCalledWith(page)
  })

  it('führt einen Befehl aus der Suche wie aus dem Menü aus, nur wenn er für das Fenster wählbar ist (suche/02)', () => {
    const { parts } = menuParts({ ready: false })
    const environmentOf = vi.fn((_page: { id: number }) => ({ path: '/a' }) as { path: string } | null)
    Object.assign(parts, { registry: { focusedPage: () => null, environmentOf } })
    const menu = installMenu(parts)
    const page = { ...fakePage(7), isClosed: () => false, send: vi.fn() }

    menu.run(page as never, 'go-features')
    expect(page.send).toHaveBeenCalledOnce()
    expect(JSON.stringify(page.send.mock.calls[0])).toContain('go-features')
    expect(environmentOf).toHaveBeenLastCalledWith(page)

    // Ohne Claude Code keine neue Session; die Startseite hat keine Befehle einer Umgebung.
    menu.run(page as never, 'new-session')
    environmentOf.mockReturnValue(null)
    menu.run(page as never, 'go-features')
    expect(page.send).toHaveBeenCalledOnce()

    menu.run(page as never, 'open-folder')
    expect(parts.opener.chooseEnvironment).toHaveBeenCalledWith(page)
    menu.run(page as never, 'zoom-in')
    expect(parts.windows.zoomPage).toHaveBeenCalledWith(page, 'in')
    menu.dispose()
  })

  it('nennt der Suche, ob gerade eine Aufzeichnung läuft (suche/02)', () => {
    const { parts } = menuParts()
    let recording = false
    Object.assign(parts, { diagnostics: { diagnosticsRecording: () => recording } })
    const menu = installMenu(parts)
    expect(menu.recording()).toBe(false)
    recording = true
    expect(menu.recording()).toBe(true)
    menu.dispose()
  })

  describe('Diagnose aufzeichnen', () => {
    /** Das Menü mit einer Diagnose, die der Test steuert; heraus kommen die Befehle des Menüs und die Meldung. */
    function withDiagnostics(overrides: Record<string, unknown>) {
      const made = menuParts()
      let recording = false
      const page = { isClosed: () => false, send: vi.fn() }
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
      const menuActions = made.native.menus.setAppMenu.mock.calls[0]?.[0] as MenuActions
      const context = { page: null, checked: false }
      const actions = {
        startDiagnostics: () => menuActions.run(context, 'diagnostics-start'),
        stopDiagnostics: () => menuActions.run(context, 'diagnostics-stop')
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

  describe('Ordner der Absturzberichte', () => {
    it('öffnet den Ordner von Chromium', async () => {
      const made = menuParts()
      const openFolder = vi.fn(() => Promise.resolve(null))
      Object.assign(made.parts, {
        diagnostics: { diagnosticsRecording: () => false, crashFolder: () => '/abstürze' },
        host: { dialog: {}, shell: { openFolder } }
      })
      installMenu(made.parts).dispose()
      const menuActions = made.native.menus.setAppMenu.mock.calls[0]?.[0] as MenuActions

      menuActions.run({ page: null, checked: false }, 'diagnostics-crash-folder')

      await vi.waitFor(() => expect(openFolder).toHaveBeenCalledWith('/abstürze'))
    })
  })
})
