import type { WebContents } from 'electron'
import { beforeEach, expect, it, vi } from 'vitest'
import { app } from '@src/shared/contract/app'
import { absolutePath } from '@src/shared/brands'
import { fakeSystemHost } from '../../../fake-system-host'
import { routeHarness } from '@tests/support/route-harness'
import { createWindowScopes } from '@src/main/page/window-scope'
import { routeApp, type AppRouteDependencies } from '@src/main/ipc/routes/app'
import { createLanguage } from '@src/main/i18n'
import type { LanguageSetting } from '@src/shared/i18n'

const host = fakeSystemHost()
const openExternal = host.shell.openUrl

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn(), uiError: vi.fn() }

/** Was der Zusammenbau den Routen gibt; hier zählen nur Links und Menü. */
const dependencies = (windows: AppRouteDependencies['windows']): AppRouteDependencies => ({
  claude: { status: vi.fn(), recheck: vi.fn() },
  providersStatus: { status: vi.fn(), recheck: vi.fn() },
  windows,
  commands: { run: vi.fn(), recording: vi.fn(() => false) },
  registry: { environmentOf: vi.fn(), focusPage: vi.fn() },
  scopes,
  shell: host.shell,
  leave: { answerLeave: vi.fn(), checkingLeave: vi.fn() },
  quit: { quitAnswerReceived: vi.fn() },
  language: { chosenLanguage: vi.fn(), setLanguageSetting: vi.fn() },
  layouts: { remembered: vi.fn(), writer: vi.fn() },
  workspaceLibrary: { read: vi.fn(), change: vi.fn() },
  files: { kind: vi.fn() },
  log,
  startReport: { rendered: vi.fn() },
  tray: { available: vi.fn(() => true) }
})

let lastId = 0
/** Eine Seite; `id` nur, wenn der Test dieselbe Seite als anderes Objekt braucht. */
const page = (id = ++lastId) => ({ id, isDestroyed: () => false }) as unknown as WebContents

/** Meldet die Routen der App am echten Router an. */
const routes = (windows: AppRouteDependencies['windows']) =>
  routeHarness<WebContents>((router) => routeApp(router, dependencies(windows)))

/** Die Nachricht „Link öffnen“, wie sie aus einem Fenster kommt. */
function openRoute(): (url: string, sender: WebContents) => void {
  const route = routes({ showStartPage: vi.fn(), showMenu: vi.fn() })
  return (url, sender) => route.send(app.openExternal, { url }, sender)
}

it.each([true, false])('meldet, ob ein Tray steht: %s (app-rahmen/81)', async (available) => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  deps.tray.available = vi.fn(() => available)
  const route = routeHarness<WebContents>((router) => routeApp(router, deps))
  await expect(route.call(app.trayAvailable, undefined, page())).resolves.toBe(available)
})

it('liest und ändert die Workspace-Bibliothek nur für die Umgebung des Absenders', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WebContents>((router) => routeApp(router, deps))
  const sender = page()
  const edit = { kind: 'activate', id: null } as const
  await expect(route.call(app.workspaceLibrary, undefined, sender)).resolves.toEqual({
    ok: false,
    reason: 'no-environment'
  })
  await expect(route.call(app.changeWorkspace, edit, sender)).resolves.toEqual({ ok: false, reason: 'no-environment' })
  expect(deps.workspaceLibrary.change).not.toHaveBeenCalled()

  const path = absolutePath('/nordlicht')
  vi.mocked(deps.registry.environmentOf).mockReturnValue({ path, name: 'Nordlicht' })
  const ready = { ok: true as const, library: { presets: [], views: [], draft: null, active: null } }
  vi.mocked(deps.workspaceLibrary.read).mockReturnValue(ready)
  vi.mocked(deps.workspaceLibrary.change).mockReturnValue({ ok: true })
  await expect(route.call(app.workspaceLibrary, undefined, sender)).resolves.toEqual(ready)
  await expect(route.call(app.changeWorkspace, edit, sender)).resolves.toEqual({ ok: true })
  expect(deps.workspaceLibrary.read).toHaveBeenCalledWith(path)
  expect(deps.workspaceLibrary.change).toHaveBeenCalledWith(path, edit)
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

it('öffnet http und https im Browser (A2)', () => {
  const open = openRoute()
  const sender = page()
  open('http://example.com/a', sender)
  open('https://example.com/b', sender)
  expect(openExternal.mock.calls).toEqual([['http://example.com/a'], ['https://example.com/b']])
})

it('öffnet weder andere Schemas noch Adressen mit Zugangsdaten', () => {
  const open = openRoute()
  const sender = page()
  for (const url of [
    'file:///C:/Windows/System32/calc.exe',
    'javascript:alert(1)',
    'ms-settings:privacy',
    'https://user:geheim@example.com/',
    'nur Text',
    ''
  ]) {
    open(url, sender)
  }
  expect(openExternal).not.toHaveBeenCalled()
})

it('verwirft den sechsten Link eines Fensters in zehn Sekunden, ein anderes Fenster zählt für sich (Nachlauf 01)', () => {
  vi.useFakeTimers({ now: 1_000_000 })
  const open = openRoute()
  const sender = page()
  for (let index = 0; index < 6; index++) open(`https://example.com/${index}`, sender)
  expect(openExternal).toHaveBeenCalledTimes(5)
  open('https://example.com/anderes-fenster', page())
  expect(openExternal).toHaveBeenCalledTimes(6)
  vi.setSystemTime(1_010_000)
  open('https://example.com/spaeter', sender)
  expect(openExternal).toHaveBeenCalledTimes(7)
})

it('zählt Links nach der id der Seite, nicht nach dem Objekt', () => {
  const open = openRoute()
  const sender = page(900)
  for (let index = 0; index < 5; index++) open(`https://example.com/${index}`, sender)
  open('https://example.com/als-anderes-objekt', page(900))
  expect(openExternal).toHaveBeenCalledTimes(5)
})

it('„Menü“ aus der Titelzeile öffnet das App-Menü am Fenster, das fragt (app-rahmen/28)', () => {
  const shell = { showStartPage: vi.fn(), showMenu: vi.fn() }
  const route = routes(shell)

  const sender = page()
  route.send(app.showMenu, { x: 6, y: 35 }, sender)
  expect(shell.showMenu).toHaveBeenCalledExactlyOnceWith(sender, { x: 6, y: 35 })
})

it('gibt eine ausstehende Pfadprüfung beim Neuladen nicht an den neuen Fenster-Bereich weiter', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  vi.mocked(deps.registry.environmentOf).mockReturnValue({ path: absolutePath('/repo'), name: 'Repo' })
  vi.mocked(deps.layouts.remembered).mockReturnValue({
    root: { kind: 'pane', content: { kind: 'file', path: 'notiz.md' } },
    active: 0
  })
  let answer!: (kind: 'file') => void
  vi.mocked(deps.files.kind).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const route = routeHarness<WebContents>((router) => routeApp(router, deps))
  const sender = page()
  const pending = route.call(app.layout, undefined, sender)
  scopes.endScopeOf(sender, 'reload')
  scopes.scopeOf(sender)
  answer('file')

  await expect(pending).resolves.toBe('unavailable')
})

it('führt einen Befehl aus der Suche im Hauptprozess aus, nur mit bekannter Kennung (suche/02)', () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WebContents>((router) => routeApp(router, deps))
  const sender = page()

  route.send(app.runCommand, 'open-folder', sender)
  route.send(app.runCommand, 'go-features', sender)
  route.send(app.runCommand, 'language' as never, sender)
  route.send(app.runCommand, 'rm -rf' as never, sender)

  expect(vi.mocked(deps.commands.run).mock.calls).toEqual([
    [sender, 'open-folder'],
    [sender, 'go-features']
  ])
})

it('stellt die Sprache von der Seite Einstellungen über setLanguageSetting um, wie das Menü (app-rahmen/75)', () => {
  let stored: LanguageSetting = 'system'
  const language = createLanguage(
    { get: () => stored, set: (_key: string, value: unknown) => void (stored = value as LanguageSetting) } as never,
    () => ['de-DE']
  )
  const changed = vi.fn()
  // Darauf baut `menu.ts` das Menü neu und schickt `languageChanged` an alle Fenster.
  language.onLanguageChanged(changed)
  const deps = { ...dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() }), language }
  const route = routeHarness<WebContents>((router) => routeApp(router, deps))

  route.send(app.setLanguage, 'en', page())
  expect(stored).toBe('en')
  expect(changed).toHaveBeenCalledOnce()
  route.send(app.setLanguage, 'fr' as never, page())
  expect(stored).toBe('en')
  expect(changed).toHaveBeenCalledOnce()
})

it('sagt der Suche, ob eine Aufzeichnung läuft (suche/02)', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WebContents>((router) => routeApp(router, deps))
  expect(await route.call(app.recording, undefined, page())).toBe(false)
  vi.mocked(deps.commands.recording).mockReturnValue(true)
  expect(await route.call(app.recording, undefined, page())).toBe(true)
})
