/**
 * Der Tray der App (ADR 0025, app-rahmen/78) über einem nachgebauten `Tray` von
 * Electron: festes Symbol ohne Farbe, Tooltip und Menü aus dem Katalog,
 * Linksklick zeigt das letzte Fenster, Rechtsklick das Menü.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appTray } from '@src/main/adapters/electron/app-tray'
import type { AppTrayState } from '@src/main/ports/app-tray'
import { messages } from '@src/shared/i18n/current'

type Item = { label?: string; type?: string; enabled?: boolean; click?: () => void }
const fake = vi.hoisted(() => ({
  bitmap: vi.fn<(pixels: Buffer, size: object) => void>(),
  resize: vi.fn(),
  template: vi.fn(),
  menu: vi.fn<(items: Item[]) => object>((items) => ({ items })),
  setToolTip: vi.fn<(text: string) => void>(),
  setContextMenu: vi.fn(),
  popUpContextMenu: vi.fn(),
  destroy: vi.fn(),
  listeners: new Map<string, () => void>(),
  confirm: vi.fn(),
  failure: vi.fn()
}))
vi.mock('electron', () => ({
  nativeImage: {
    createFromBitmap: (pixels: Buffer, size: object) => {
      fake.bitmap(pixels, size)
      return {
        resize: (size: object) => {
          fake.resize(size)
          return { setTemplateImage: fake.template }
        }
      }
    }
  },
  Menu: { buildFromTemplate: fake.menu },
  dialog: { showMessageBox: fake.confirm, showErrorBox: fake.failure },
  Tray: class {
    setToolTip = fake.setToolTip
    setContextMenu = fake.setContextMenu
    popUpContextMenu = fake.popUpContextMenu
    destroy = fake.destroy
    on(event: string, listener: () => void) {
      fake.listeners.set(event, listener)
    }
  }
}))

beforeEach(() => {
  vi.clearAllMocks()
  fake.listeners.clear()
})
const actions = () => ({ showLast: vi.fn(), show: vi.fn(), quit: vi.fn() })
const state: AppTrayState = {
  folders: [
    { page: 4, name: 'minimap' },
    { page: 7, name: 'website' }
  ],
  autopilot: 'on',
  sections: []
}
/** Der Abschnitt der Inbox im Hintergrund, wie ihn ihr Beitrag baut (erweiterungen/05, `ipc/plugins/inbox/`). */
const emergency = vi.fn(async () => false)
function inbox(roots: number, running: number, paused: number): AppTrayState['sections'] {
  const t = messages().inboxBackground
  return [
    {
      status: t.status(roots, running, paused),
      action: {
        label: t.stop,
        confirm: { message: t.confirm, cancel: t.cancel, confirm: t.emergency },
        failure: { title: t.emergency, message: t.failure },
        run: emergency
      }
    }
  ]
}
const labels = (call = 0) => fake.menu.mock.calls[call]![0].map((item) => item.label ?? item.type)
const itemOf = (label: string, call = 0) => fake.menu.mock.calls[call]![0].find((item) => item.label === label)

describe('Tray der App', () => {
  it('zeigt ein festes Symbol ohne Farbe: nur Grau, unter macOS eine Vorlage für die Menüleiste', () => {
    for (const system of ['win32', 'darwin'] as const) {
      fake.bitmap.mockClear()
      const tray = appTray(system)(actions())
      const [pixels, size] = fake.bitmap.mock.calls[0]!
      expect(size).toEqual({ width: 32, height: 32 })
      const colors = new Set<number>()
      for (let at = 0; at < pixels.byteLength; at += 4) colors.add(pixels.readUInt32LE(at))
      for (const color of colors) {
        const [blue, green, red] = [color & 0xff, (color >> 8) & 0xff, (color >> 16) & 0xff]
        expect(blue === green && green === red).toBe(true)
      }
      expect(colors.has(0)).toBe(true)
      tray?.update({ ...state, autopilot: 'paused', sections: inbox(2, 1, 1) })
      expect(fake.bitmap).toHaveBeenCalledOnce()
      tray?.dispose()
    }
    expect(fake.resize).toHaveBeenCalledWith({ width: 16, height: 16 })
    expect(fake.template).toHaveBeenCalledOnce()
    expect(fake.template).toHaveBeenCalledWith(true)
  })

  it('baut das Menü nach ADR 0025: je Ordner Zeigen, Autopilot als Wort, Beenden; Tooltip mit dem Autopilot', () => {
    const task = actions()
    const tray = appTray('win32')(task)!
    tray.update(state)
    const t = messages().menu.tray
    const words = messages().autopilot
    expect(labels()).toEqual([
      t.show('minimap'),
      t.show('website'),
      'separator',
      t.autopilot(words.on),
      'separator',
      t.quit
    ])
    expect(itemOf(t.autopilot(words.on))?.enabled).toBe(false)
    expect(fake.setToolTip).toHaveBeenCalledWith(t.tooltip(words.on))
    itemOf(t.show('website'))?.click?.()
    expect(task.show).toHaveBeenCalledWith(7)
    itemOf(t.quit)?.click?.()
    expect(task.quit).toHaveBeenCalledOnce()
    tray.update({ ...state, folders: [...state.folders] })
    expect(fake.menu).toHaveBeenCalledOnce()
    tray.update({ folders: [], autopilot: 'off', sections: [] })
    expect(labels(1)).toEqual([t.open, 'separator', t.autopilot(words.off), 'separator', t.quit])
    expect(fake.setToolTip).toHaveBeenLastCalledWith(t.tooltip(words.off))
    // Ohne „Zeigen“ eines Ordners bleibt ein verborgenes Fenster erreichbar, auch ohne Linksklick (app-rahmen/79).
    itemOf(t.open, 1)?.click?.()
    expect(task.showLast).toHaveBeenCalledOnce()
    tray.dispose()
    expect(fake.destroy).toHaveBeenCalledOnce()
  })

  it('nimmt die Einträge der Inbox wie bisher auf: Status und Notstopp', () => {
    const tray = appTray('win32')(actions())!
    tray.update({ ...state, sections: inbox(1, 2, 0) })
    const t = messages()
    const status = t.inboxBackground.status(1, 2, 0)
    expect(labels()).toEqual([
      t.menu.tray.show('minimap'),
      t.menu.tray.show('website'),
      'separator',
      t.menu.tray.autopilot(t.autopilot.on),
      'separator',
      status,
      t.inboxBackground.stop,
      'separator',
      t.menu.tray.quit
    ])
    expect(itemOf(status)?.enabled).toBe(false)
    tray.update({ ...state, sections: inbox(1, 2, 1) })
    expect(fake.menu).toHaveBeenCalledTimes(2)
  })

  it('stoppt nur nach Bestätigung und zeigt einen fehlgeschlagenen Stopp an', async () => {
    const task = actions()
    const tray = appTray('win32')(task)
    tray?.update({ ...state, sections: inbox(1, 2, 0) })
    const stop = itemOf(messages().inboxBackground.stop)?.click
    fake.confirm.mockResolvedValueOnce({ response: 0 }).mockResolvedValueOnce({ response: 1 })
    stop?.()
    await Promise.resolve()
    expect(emergency).not.toHaveBeenCalled()
    stop?.()
    await vi.waitFor(() => expect(fake.failure).toHaveBeenCalledOnce())
    expect(emergency).toHaveBeenCalledOnce()
    tray?.dispose()
  })

  it('Linksklick zeigt das letzte Fenster, Rechtsklick öffnet das Menü unter Windows und macOS', () => {
    const task = actions()
    const tray = appTray('darwin')(task)!
    fake.listeners.get('right-click')?.()
    expect(fake.popUpContextMenu).not.toHaveBeenCalled()
    tray.update(state)
    fake.listeners.get('click')?.()
    expect(task.showLast).toHaveBeenCalledOnce()
    fake.listeners.get('right-click')?.()
    expect(fake.popUpContextMenu).toHaveBeenCalledWith(fake.menu.mock.results[0]!.value)
    // Hinge das Menü fest am Symbol, öffnete unter macOS auch der Linksklick das Menü.
    expect(fake.setContextMenu).not.toHaveBeenCalled()
  })

  it('hängt unter Linux das Menü fest an das Symbol: Dort kommt der Rechtsklick nicht überall an', () => {
    const tray = appTray('linux')(actions())!
    tray.update(state)
    expect(fake.setContextMenu).toHaveBeenCalledWith(fake.menu.mock.results[0]!.value)
    expect(fake.listeners.has('right-click')).toBe(false)
    expect(fake.listeners.has('click')).toBe(true)
  })

  it('liefert ohne Statusbereich kein Symbol', () => {
    fake.resize.mockImplementationOnce(() => {
      throw new Error('Keine Systemablage')
    })
    expect(appTray('linux')(actions())).toBeUndefined()
  })

  it('legt unter Linux ohne Besitzer des StatusNotifierWatcher kein Symbol an (app-rahmen/81)', async () => {
    expect(await appTray('linux', async () => false)(actions())).toBeUndefined()
    expect(fake.bitmap).not.toHaveBeenCalled()
  })

  it('legt unter Linux mit Besitzer des StatusNotifierWatcher das Symbol an', async () => {
    const tray = await appTray('linux', async () => true)(actions())
    tray?.update(state)
    expect(fake.setContextMenu).toHaveBeenCalledOnce()
  })
})
