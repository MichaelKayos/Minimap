/**
 * Das Menü der App an und ab (technik/148): Es baut sich bei einem Wechsel der
 * Sprache neu, und der Abbau nimmt jeden seiner Zuhörer wieder ab. Früher prüfte
 * das der Test des Zusammenbaus; seit technik/168 ist das Menü dort ersetzt.
 */
import { describe, expect, it, vi } from 'vitest'
import { app as appContract } from '../../../../src/shared/contract/app'
import type { Language } from '../../../../src/shared/i18n'
import type { MenuParts } from '../../../../src/main/menu/menu'

/** Wie oft das Menü gesetzt wurde. */
const built = vi.hoisted(() => ({ count: 0 }))

vi.mock('electron', () => ({
  Menu: {
    buildFromTemplate: () => ({ getMenuItemById: () => null }),
    setApplicationMenu: () => void built.count++,
    getApplicationMenu: () => null
  }
}))

const { installMenu } = await import('../../../../src/main/menu/menu')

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

function menuParts() {
  const language = listeners<[Language]>()
  const ready = listeners<[]>()
  const sidebar = listeners<[]>()
  const focus = { active: 0 }
  const broadcast = vi.fn()
  const parts = {
    platform: { id: 'linux' },
    appFiles: { info: () => ({ packaged: false, version: '1.0.0', runtime: '1' }), logFolder: () => '/logs' },
    autoSave: { setAutoSave: vi.fn(), autoSaveOn: () => false },
    opener: { chooseEnvironment: vi.fn() },
    broadcast,
    diagnostics: { diagnosticsRecording: () => false },
    host: { dialog: {}, shell: {} },
    windows: { showStartWindow: vi.fn(), zoomPage: vi.fn() },
    registry: { focusedPage: () => null, environmentOf: () => null },
    language: {
      languageSetting: () => 'system',
      setLanguageSetting: vi.fn(),
      onLanguageChanged: language.add
    },
    claudeReady: { ready: () => true, onChanged: ready.add },
    sidebar: { sidebarCollapsed: () => false, onSidebarCollapsedSet: sidebar.add },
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
    sidebar: sidebar.set.size,
    focus: focus.active
  })
  return { parts, language, broadcast, active }
}

describe('installMenu', () => {
  it('baut das Menü neu, wenn sich die Sprache ändert, und meldet es den Fenstern', () => {
    const { parts, language, broadcast } = menuParts()
    built.count = 0

    const menu = installMenu(parts)
    expect(built.count).toBe(1)
    for (const listener of language.set) listener('en')

    expect(built.count).toBe(2)
    expect(broadcast).toHaveBeenCalledWith(appContract.languageChanged, 'en')
    menu.dispose()
  })

  it('nimmt beim Abbau jeden Zuhörer ab: Sprache, Seitenleiste, „Claude bereit“ und den Fokus der Fenster', () => {
    const { parts, active } = menuParts()

    const menu = installMenu(parts)
    expect(active()).toEqual({ language: 1, ready: 1, sidebar: 1, focus: 1 })

    menu.dispose()

    expect(active()).toEqual({ language: 0, ready: 0, sidebar: 0, focus: 0 })
  })
})
