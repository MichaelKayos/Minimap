/**
 * Schließen verbirgt das Fenster (ADR 0025, app-rahmen/79): `windows/windows.ts` mit dem
 * Adapter für Electron über einem nachgebauten `BrowserWindow`.
 */
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { watchPageHealth } from '@src/main/page/page-health'
import { messages } from '@src/shared/i18n/current'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { asContents, type FakeWindow } from '../../fake-window'
import { type Windows, closeHint, dialog, environment, leave, loaderFor, mayCloseShells } from './windows.testutil'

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
let quitting = false
/** Verbirgt Schließen das Fenster? Ohne Tray oder mit „beenden“ nicht (Tickets 80, 81). */
let hides = true
const load = loaderFor(
  electron,
  () => quitting,
  () => hides
)
const created = (): FakeWindow[] => electron.created as FakeWindow[]
const windowOf = (page: { pageId: number }): FakeWindow =>
  created().find((window) => window.webContents.id === page.pageId)!
const openWindow = (shown: OpenEnvironment): FakeWindow => windowOf(windows.showEnvironmentWindow(shown).page)
const closeEvent = () => ({ preventDefault: vi.fn() })
/** Die Hinweise, die die Seite des Fensters bekam. */
const noticesOf = (window: FakeWindow) =>
  window.webContents.send.mock.calls.filter(([channel]) => channel === 'app.notice').map(([, notice]) => notice)

beforeEach(async () => {
  electron.created.length = 0
  electron.options.length = 0
  electron.focused = undefined
  vi.clearAllMocks()
  state.windowStateOf.mockReturnValue({ x: 10, y: 20, width: 900, height: 600, maximized: false })
  quitting = false
  hides = true
  closeHint.done = false
  leave.askToLeave.mockResolvedValue(true)
  mayCloseShells.mockResolvedValue(true)
  windows = await load()
})

describe('Schließen verbirgt das Fenster (app-rahmen/79)', () => {
  it('verbirgt das Fenster der Umgebung, ohne zu fragen; es bleibt offen und zählt weiter als offener Ordner', async () => {
    const inbox = { dispose: vi.fn() }
    windows = await load('win32', () => inbox)
    const window = openWindow(environment)
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(window.hide).toHaveBeenCalledOnce()
    expect(window.isDestroyed()).toBe(false)
    // Keine Frage nach ungespeicherten Änderungen oder laufenden Shells: Sie kommt erst beim Beenden.
    expect(leave.askToLeave).not.toHaveBeenCalled()
    expect(mayCloseShells).not.toHaveBeenCalled()
    expect(leave.closed).not.toHaveBeenCalled()
    // Autopilot und Inbox sehen den Ordner weiter offen (ADR 0025, Q19).
    expect(windows.registry.environmentPages().map(({ environment }) => environment.path)).toEqual([environment.path])
    expect(windows.registry.environmentOf(asContents(window.webContents))).toEqual(environment)
    expect(inbox.dispose).not.toHaveBeenCalled()
  })

  it('ohne Bremse im Hintergrund: Ein verborgenes Fenster verarbeitet und bestätigt die Ausgabe seiner Terminals (terminal/78)', () => {
    openWindow(environment)
    windows.showStartWindow()
    // Gebremst liefe xterm kaum, und die Flusskontrolle hielte die PTY an (`output-flow.ts`).
    expect(electron.options).toHaveLength(2)
    for (const options of electron.options)
      expect(options).toMatchObject({ webPreferences: { backgroundThrottling: false, sandbox: true } })
  })

  it('pageShown: zu sehen nur offen, nicht verborgen und nicht minimiert (Systemmonitor, Spec Q28)', () => {
    const window = openWindow(environment)
    const id = window.webContents.id
    expect(windows.registry.pageShown(id)).toBe(true)
    window.emit('close', closeEvent())
    expect(windows.registry.pageShown(id)).toBe(false)
    windows.registry.focusPage(id)
    expect(windows.registry.pageShown(id)).toBe(true)
    Object.assign(window, { minimized: true })
    expect(windows.registry.pageShown(id)).toBe(false)
    expect(windows.registry.pageShown(id + 1000)).toBe(false)
  })

  it('verbirgt auch die Startseite: jedes Fenster für sich', () => {
    windows.showStartWindow()
    const start = created()[0]!
    const event = closeEvent()
    start.emit('close', event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(start.hide).toHaveBeenCalledOnce()
    expect(windows.registry.startPage()).toBe(asContents(start.webContents))
  })

  it('zeigt ein verborgenes Fenster mit unverändertem Inhalt wieder: „Zeigen“, Linksklick, erneutes Öffnen', () => {
    const window = openWindow(environment)
    window.emit('focus')
    window.emit('close', closeEvent())
    expect(windows.hasVisibleWindow()).toBe(false)
    windows.registry.focusPage(window.webContents.id)
    expect(window.isVisible()).toBe(true)
    window.emit('close', closeEvent())
    windows.bringAppToFront()
    expect(window.isVisible()).toBe(true)
    window.emit('close', closeEvent())
    expect(windows.showEnvironmentWindow(environment)).toEqual({ page: asContents(window.webContents), opened: false })
    expect(window.isVisible()).toBe(true)
    expect(windows.hasVisibleWindow()).toBe(true)
    expect(window.webContents.reload).not.toHaveBeenCalled()
  })

  it('schließt wie bisher, wenn Schließen nicht verbirgt (ohne Tray, Tickets 80 und 81)', async () => {
    hides = false
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    expect(window.hide).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledOnce())
    expect(mayCloseShells).toHaveBeenCalledOnce()
  })

  it('verbirgt nicht, wenn die App sich beendet: dann schließen alle Fenster', () => {
    const window = openWindow(environment)
    quitting = true
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(window.hide).not.toHaveBeenCalled()
  })

  it('`closePage` beim Wechsel der Umgebung schließt wirklich, mit den Fragen von heute', async () => {
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id)
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(2))
    expect(window.hide).not.toHaveBeenCalled()
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    expect(window.isDestroyed()).toBe(true)
  })

  it('verbirgt wieder, wenn ein Schließen über `closePage` abgebrochen wurde', async () => {
    leave.askToLeave.mockResolvedValueOnce(false)
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id)
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await vi.waitFor(() => {
      window.emit('close', closeEvent())
      expect(window.hide).toHaveBeenCalled()
    })
    expect(leave.askToLeave).toHaveBeenCalledOnce()
  })

  it('„Schließen“ nach einem Absturz schließt wirklich; die Frage zeigt ein verborgenes Fenster vorher', async () => {
    const window = openWindow(environment)
    const [, ask, close] = vi.mocked(watchPageHealth).mock.calls.at(-1)!
    window.emit('close', closeEvent())
    dialog.message.mockResolvedValueOnce(1)
    await ask('crashed')
    expect(window.show).toHaveBeenCalledBefore(dialog.message)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    close()
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(2))
    expect(window.hide).toHaveBeenCalledOnce()
  })
})

describe('Hinweis beim ersten Verbergen (app-rahmen/79)', () => {
  // Ruhig (`calm`): auf der Startseite `role="status"`, kein Alarm (ADR 0025).
  const hint = () => ({
    message: messages().menu.tray.hidden,
    detail: messages().menu.tray.hiddenDetail(false),
    calm: true
  })

  it('kommt einmal im nächsten Fenster mit Fokus und ist dann in den Einstellungen gemerkt', () => {
    windows.showStartWindow()
    const start = created()[0]!
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    expect(closeHint.remember).not.toHaveBeenCalled()
    start.emit('focus')
    expect(noticesOf(start)).toEqual([hint()])
    expect(closeHint.remember).toHaveBeenCalledOnce()
    // Nicht noch einmal: weder beim Zeigen noch beim nächsten Verbergen.
    window.emit('focus')
    start.emit('close', closeEvent())
    window.emit('focus')
    expect(noticesOf(window)).toEqual([])
    expect(noticesOf(start)).toHaveLength(1)
  })

  it('kommt im verborgenen Fenster selbst, wenn es wieder den Fokus bekommt', () => {
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    windows.registry.focusPage(window.webContents.id)
    expect(noticesOf(window)).toEqual([hint()])
  })

  it('wartet auf eine Seite, die noch lädt: Sie hört noch nicht zu', () => {
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    window.webContents.loading = true
    window.emit('focus')
    expect(noticesOf(window)).toEqual([])
    window.webContents.loading = false
    window.emit('focus')
    expect(noticesOf(window)).toEqual([hint()])
  })

  it('kommt nicht, wenn er schon gemerkt ist, und nicht ohne Verbergen', () => {
    const window = openWindow(environment)
    window.emit('focus')
    expect(noticesOf(window)).toEqual([])
    closeHint.done = true
    window.emit('close', closeEvent())
    window.emit('focus')
    expect(noticesOf(window)).toEqual([])
    expect(closeHint.remember).not.toHaveBeenCalled()
  })

  it('nennt unter macOS die Menüleiste', async () => {
    windows = await load('darwin')
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    window.emit('focus')
    expect(noticesOf(window)).toEqual([
      { message: messages().menu.tray.hidden, detail: messages().menu.tray.hiddenDetail(true), calm: true }
    ])
  })
})
