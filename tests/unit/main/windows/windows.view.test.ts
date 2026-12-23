/**
 * Die Ansicht je Fenster (agenten-zugriff/05) über den echten Fenstern (`windows/windows.ts`) und einem
 * nachgebauten `BrowserWindow`: melden, Sichtbarkeit, Fokusfolge und Ende mit dem Fensterbereich.
 */
import { absolutePath } from '@src/shared/brands'
import type { ViewReport } from '@src/shared/agent-api/view'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FakeWindow } from '../../fake-window'
import { type Windows, environment, loaderFor, mayCloseShells, scopes } from './windows.testutil'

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
const load = loaderFor(electron, () => false)
const created = (): FakeWindow[] => electron.created as FakeWindow[]
const windowOf = (page: { pageId: number }): FakeWindow =>
  created().find((window) => window.webContents.id === page.pageId)!
const report: ViewReport = { subject: { kind: 'file', entry: 'src/a.ts' }, included: false }

// Das erste Laden der Fenster übersetzt auch den Katalog der Texte; das braucht unter Last länger als ein Hook.
beforeAll(async () => void (await import('@src/main/windows/windows')), 60_000)

beforeEach(async () => {
  electron.created.length = 0
  electron.options.length = 0
  vi.clearAllMocks()
  state.windowStateOf.mockReturnValue({ x: 10, y: 20, width: 900, height: 600, maximized: false })
  mayCloseShells.mockResolvedValue(true)
  windows = await load()
})

describe('Ansicht je Fenster (agenten-zugriff/05)', () => {
  it('hält die gemeldete Ansicht mit dem Schalter und leitet die Sichtbarkeit aus dem Fenster ab', () => {
    const { page } = windows.showEnvironmentWindow(environment)
    const window = windowOf(page)
    window.focused = true
    windows.registry.reportView(page, report)
    expect(windows.views.snapshotOf(page.id)).toMatchObject({
      environment: environment.path,
      included: false,
      visibility: 'shown'
    })
    window.focused = false
    expect(windows.views.snapshotOf(page.id)?.visibility).toBe('unfocused')
    Object.assign(window, { minimized: true })
    expect(windows.views.snapshotOf(page.id)?.visibility).toBe('minimized')
    Object.assign(window, { minimized: false })
    window.hide()
    expect(windows.views.snapshotOf(page.id)?.visibility).toBe('tray')
  })

  it('merkt sich das zuletzt fokussierte Fenster je Umgebung', () => {
    const other = { path: absolutePath('/a/polarstern'), name: 'polarstern' }
    const first = windows.showEnvironmentWindow(environment).page
    const second = windows.showEnvironmentWindow(other).page
    windows.registry.reportView(first, report)
    windows.registry.reportView(second, report)
    for (const window of created()) window.focused = false
    windowOf(first).emit('focus')
    expect(windows.views.windowFor(environment.path)).toEqual({ window: { kind: 'window', windowId: first.id } })
    expect(windows.views.windowFor(environment.path, second.id)).toEqual({ reason: 'outside-scope' })
  })

  it('entfernt den Stand, wenn der Bereich des Fensters endet', () => {
    const { page } = windows.showEnvironmentWindow(environment)
    windows.registry.reportView(page, report)
    scopes.endScopeOf(page)
    expect(windows.views.snapshotOf(page.id)).toBeUndefined()
  })
})
