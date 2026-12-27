/**
 * Die Fenster der App (`windows/windows.ts`) mit dem Adapter für Electron
 * (`adapters/electron/windows.ts`) über einem nachgebauten `BrowserWindow`.
 */
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asContents, type FakeWindow } from '../../fake-window'
import { type Windows, dialog, environment, leave, loaderFor, mayCloseShells, scopes } from './windows.testutil'

/** Alle Fenster, die `new BrowserWindow` seit dem letzten Test gebaut hat. */
const electron = vi.hoisted(() => ({
  created: [] as unknown[],
  options: [] as unknown[],
  focused: undefined as unknown,
  zoomFactor: 1,
  openExternal: vi.fn(),
  app: { isPackaged: true },
  protocol: { registerSchemesAsPrivileged: vi.fn(), handle: vi.fn() }
}))

vi.mock('electron', async () => (await import('./windows.testutil')).electronModule(electron))
vi.mock('@src/main/page/page-health', () => ({ watchPageHealth: vi.fn() }))
const state = vi.hoisted(() => ({ windowStateOf: vi.fn(), rememberWindowState: vi.fn() }))
vi.mock('@src/main/windows/window-state-store', () => state)

let windows: Windows
/** Hat der Ablauf zum Beenden die Rückfrage hinter sich (`app/quit-flow.ts`)? */
let quitting = false
const load = loaderFor(electron, () => quitting)
const created = (): FakeWindow[] => electron.created as FakeWindow[]
/** Das Fake-Fenster zur Seite: Heraus gibt `windows.ts` nur Seiten (architecture/61). */
const windowOf = (page: { pageId: number }): FakeWindow =>
  created().find((window) => window.webContents.id === page.pageId)!
/** Öffnet die Umgebung und gibt ihr Fenster zurück. */
const openWindow = (shown: OpenEnvironment): FakeWindow => windowOf(windows.showEnvironmentWindow(shown).page)

beforeEach(async () => {
  electron.created.length = 0
  electron.options.length = 0
  electron.focused = undefined
  vi.clearAllMocks()
  state.windowStateOf.mockReturnValue({ x: 10, y: 20, width: 900, height: 600, maximized: false })
  electron.zoomFactor = 1
  electron.app.isPackaged = true
  quitting = false
  mayCloseShells.mockResolvedValue(true)
  windows = await load()
})
afterEach(() => vi.useRealTimers())

describe('Rückfrage beim Schließen', () => {
  const closeEvent = () => ({ preventDefault: vi.fn() })

  it('fragt nicht noch einmal nach Ungespeichertem, solange die Zustimmung zum Beenden gilt (sandbox-projekt/09)', async () => {
    const transition = Symbol()
    const window = openWindow(environment)
    leave.stillAllowed.mockReturnValueOnce(false)
    window.close.mockImplementation(() => window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, { transition })
    await vi.waitFor(() => expect(leave.stillAllowed).toHaveBeenCalledOnce())
    await new Promise((resolve) => setTimeout(resolve))
    expect(window.close).toHaveBeenCalledOnce()
    windows.registry.closePage(window.webContents.id, { transition })
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(3))
    expect(leave.stillAllowed).toHaveBeenLastCalledWith(asContents(window.webContents), transition)
    expect(leave.askToLeave).not.toHaveBeenCalled()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('hält das Fenster an, fragt, und schließt bei „ja“', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const window = openWindow(environment)
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(leave.askToLeave).toHaveBeenCalledWith(
      asContents(window.webContents),
      dialog,
      scopes.scopeOf,
      expect.any(Symbol)
    )
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledOnce())
    // Das erneute close geht ohne Rückfrage durch.
    expect(leave.askToLeave).toHaveBeenCalledOnce()
  })

  it('lässt das Fenster bei „Abbrechen“ offen und fragt danach wieder', async () => {
    leave.askToLeave.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledTimes(2))
  })

  it('fragt nur einmal, solange die Antwort aussteht', async () => {
    let answer!: (allowed: boolean) => void
    leave.askToLeave.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)))
    const window = openWindow(environment)
    const first = closeEvent()
    const second = closeEvent()
    window.emit('close', first)
    window.emit('close', second)
    expect(first.preventDefault).toHaveBeenCalled()
    expect(second.preventDefault).toHaveBeenCalled()
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    answer(false)
  })

  it('schließt ein Fenster nicht, das inzwischen zerstört ist', async () => {
    let answer!: (allowed: boolean) => void
    leave.askToLeave.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)))
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    window.destroy()
    answer(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
  })

  it('fragt nach den ungespeicherten Änderungen nach den Shells und schließt bei „Schließen“ (terminal/44)', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledOnce())
    expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents))
    expect(leave.closed).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents).id, environment.path)
  })

  it('lässt das Fenster offen, wenn die Rückfrage nach den Shells abgelehnt wird, und fragt danach wieder', async () => {
    leave.askToLeave.mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledTimes(2))
    expect(leave.closed).not.toHaveBeenCalled()
  })

  it('lässt beim Umgebungswechsel nach widerrufener Freigabe das alte Fenster offen', async () => {
    leave.askToLeave.mockResolvedValue(true)
    leave.stillAllowed.mockReturnValueOnce(false)
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, true)
    await vi.waitFor(() => expect(leave.stillAllowed).toHaveBeenCalledOnce())
    expect(window.close).toHaveBeenCalledOnce()
    expect(leave.closed).not.toHaveBeenCalled()
  })

  it('fragt nicht nach Shells, wenn schon die Frage nach ungespeicherten Änderungen abgelehnt wurde', async () => {
    leave.askToLeave.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('„Fenster schließen“ und Mod+W am letzten Tab gehen den Weg des ✕ (app-rahmen/98)', async () => {
    leave.askToLeave.mockResolvedValue(false)
    const window = openWindow(environment)
    const event = closeEvent()
    window.close.mockImplementationOnce(() => void window.emit('close', event))
    windows.closeWindow({ pageId: window.webContents.id })
    expect(window.close).toHaveBeenCalledOnce()
    expect(event.preventDefault).toHaveBeenCalled()
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    windows.closeWindow({ pageId: 999 })
    expect(window.close).toHaveBeenCalledOnce()
  })

  it('`closePage` stellt dieselbe Frage wie das Schließen des Fensters', async () => {
    leave.askToLeave.mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    // Wie Electron: `close()` meldet `close`, das sich anhalten lässt.
    const event = closeEvent()
    window.close.mockImplementationOnce(() => void window.emit('close', event))
    windows.registry.closePage(window.webContents.id)
    expect(event.preventDefault).toHaveBeenCalled()
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents)))
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).toHaveBeenCalledOnce()
    expect(window.isDestroyed()).toBe(false)
  })

  it('stoppt beim Wechsel erst nach Zustimmung zu ungespeicherten Änderungen, ohne erneut nach Shells zu fragen', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const stop = vi.fn(async () => {})
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, { stop })
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(2))
    expect(stop).toHaveBeenCalledOnce()
    expect(leave.closed).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents).id, environment.path)
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('lässt beim Abbruch wegen ungespeicherter Änderungen Aufträge laufen und fragt beim nächsten Schließen erneut', async () => {
    leave.askToLeave.mockResolvedValueOnce(false).mockResolvedValue(true)
    const stop = vi.fn(async () => {})
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, { stop })
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(mayCloseShells).not.toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
    expect(leave.closed).not.toHaveBeenCalled()
    expect(window.close).toHaveBeenCalledOnce()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents)))
  })

  it('verwirft die Zustimmung bei einer offenen Frage und fragt beim nächsten Schließen nach Shells', async () => {
    let answer: (allowed: boolean) => void = () => {}
    leave.askToLeave.mockReturnValueOnce(new Promise<boolean>((resolve) => (answer = resolve))).mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, true)
    answer(false)
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents)))
  })

  it('Neuladen fragt weder nach ungespeicherten Änderungen noch nach Shells (Entscheidung 9)', async () => {
    const window = openWindow(environment)
    window.webContents.reload()
    window.webContents.emit('did-navigate')
    await Promise.resolve()
    expect(leave.askToLeave).not.toHaveBeenCalled()
    expect(mayCloseShells).not.toHaveBeenCalled()
    expect(window.close).not.toHaveBeenCalled()
  })

  it('fragt nicht mehr, wenn der Ablauf zum Beenden die Rückfrage hinter sich hat', () => {
    const window = openWindow(environment)
    quitting = true
    const event = closeEvent()
    window.emit('close', event)
    expect(leave.closed).not.toHaveBeenCalled()
    window.emit('closed')
    expect(leave.closed).toHaveBeenCalledExactlyOnceWith(asContents(window.webContents).id, environment.path)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(leave.askToLeave).not.toHaveBeenCalled()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('die Startseite fragt nie', () => {
    windows.showStartWindow()
    const window = created()[0]!
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})
