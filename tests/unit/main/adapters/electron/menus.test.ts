/** Port `MenuHost` mit einem nachgebauten `Menu` von Electron (technik/169). */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { messagesFor } from '../../../../../src/shared/i18n'
import type { MenuActions } from '../../../../../src/main/ports/menu-host'

/** Was `Menu` gebaut und gezeigt hat; `items` sind die Einträge des App-Menüs nach Kennung. */
const electron = vi.hoisted(() => ({
  windows: [] as { id: number; webContents: { id: number; getZoomFactor(): number }; isDestroyed(): boolean }[],
  built: [] as { label?: string; id?: string; type?: string; enabled?: boolean; click?: () => void }[][],
  popups: [] as unknown[],
  application: null as unknown,
  items: new Map<string, { enabled: boolean; checked: boolean }>()
}))

vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => electron.windows },
  Menu: {
    buildFromTemplate(template: (typeof electron.built)[number]) {
      electron.built.push(template)
      return { popup: (options: unknown) => void electron.popups.push(options) }
    },
    setApplicationMenu: (menu: unknown) => void (electron.application = menu),
    getApplicationMenu: () =>
      electron.application && {
        getMenuItemById: (id: string) => electron.items.get(id) ?? null,
        popup: (options: unknown) => void electron.popups.push(options)
      }
  }
}))

const { electronMenuHost, popupTemplate } = await import('../../../../../src/main/adapters/electron/menus')

const window = { id: 1, webContents: { id: 7, getZoomFactor: () => 1.5 }, isDestroyed: () => false }

beforeEach(() => {
  electron.windows = [window]
  electron.built = []
  electron.popups = []
  electron.application = null
  electron.items = new Map()
})

describe('Kontextmenüs', () => {
  it('macht aus Daten Einträge für Electron, mit Strich, wo einer davor steht', () => {
    const template = popupTemplate(
      [
        { id: 'a', label: 'Eins', enabled: true },
        { id: 'b', label: 'Zwei', enabled: false, separated: true }
      ],
      vi.fn()
    )
    expect(template.map(({ id, label, type, enabled }) => ({ id, label, type, enabled }))).toEqual([
      { id: 'a', label: 'Eins', type: undefined, enabled: true },
      { id: undefined, label: undefined, type: 'separator', enabled: undefined },
      { id: 'b', label: 'Zwei', type: undefined, enabled: false }
    ])
  })

  it('zeigt das Menü im Fenster der Seite und gibt die Kennung der Wahl', async () => {
    const chosen = electronMenuHost('win32').popup({ id: 7 }, [
      { id: 'a', label: 'Eins', enabled: true },
      { id: 'b', label: 'Zwei', enabled: true }
    ])
    expect(electron.popups).toEqual([{ window, callback: expect.any(Function) }])
    electron.built[0]![1]!.click!()
    expect(await chosen).toBe('b')
  })

  it('ohne Wahl geschlossen: keine Wahl statt eines offenen Versprechens', async () => {
    const chosen = electronMenuHost('win32').popup({ id: 7 }, [{ id: 'a', label: 'Eins', enabled: true }])
    ;(electron.popups[0] as { callback: () => void }).callback()
    expect(await chosen).toBe(undefined)
  })

  it('meldet Electron das Schließen vor dem Klick, gewinnt der Klick', async () => {
    const chosen = electronMenuHost('win32').popup({ id: 7 }, [{ id: 'a', label: 'Eins', enabled: true }])
    ;(electron.popups[0] as { callback: () => void }).callback()
    electron.built[0]![0]!.click!()
    expect(await chosen).toBe('a')
  })

  it('ohne Fenster der Seite: nichts gezeigt, keine Wahl', async () => {
    expect(await electronMenuHost('win32').popup({ id: 99 }, [{ id: 'a', label: 'Eins', enabled: true }])).toBe(
      undefined
    )
    expect(electron.popups).toEqual([])
  })
})

describe('Menü der App', () => {
  const actions = new Proxy({}, { get: () => vi.fn() }) as MenuActions
  const state = {
    messages: messagesFor('de'),
    language: 'system',
    recording: false,
    inEnvironment: true,
    packaged: true,
    autoSave: false,
    sidebarCollapsed: false
  } as const

  it('setzt das Menü aus dem Befehls-Register und schaltet Einträge nach ihrer Kennung', () => {
    const menus = electronMenuHost('linux')
    menus.setAppMenu(actions, state)
    expect(electron.application).not.toBeNull()
    expect(electron.built[0]!.map(({ label }) => label)).toContain('Datei')

    const item = { enabled: true, checked: false }
    electron.items.set('save', item)
    menus.setEnabled('save', false)
    menus.setChecked('save', true)
    expect(item).toEqual({ enabled: false, checked: true })
    // Ohne Eintrag geschieht nichts.
    expect(() => menus.setEnabled('fehlt', true)).not.toThrow()
  })

  it('öffnet das App-Menü am ☰ in Pixeln des Fensters, unter macOS nicht', () => {
    electronMenuHost('win32').popupAppMenu({ id: 7 }, { x: 10, y: 20 })
    expect(electron.popups).toEqual([])
    electron.application = {}
    electronMenuHost('win32').popupAppMenu({ id: 7 }, { x: 10, y: 20 })
    electronMenuHost('darwin').popupAppMenu({ id: 7 }, { x: 10, y: 20 })
    expect(electron.popups).toEqual([{ window, x: 15, y: 30 }])
  })
})
