import type { WindowConnection } from '@src/main/ports/connection'
import { beforeEach, expect, it, vi } from 'vitest'
import { app } from '@src/shared/contract/app'
import { errorLine } from '@src/main/diagnostics/logger'
import { operationStreams } from '@src/shared/contract/operation-streams'
import { view } from '@src/shared/contract/view'
import { absolutePath } from '@src/shared/brands'
import { fakeSystemHost } from '../../../fake-system-host'
import { routeHarness } from '@tests/support/route-harness'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { routeApp, type AppRouteDependencies } from '@src/main/ipc/routes/app'
import { createLanguage } from '@src/main/i18n'
import type { LanguageSetting } from '@src/shared/i18n'
import { fakePage } from '@tests/fakes/connection'

const host = fakeSystemHost()
const openExternal = host.shell.openUrl

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn<AppRouteDependencies['log']['error']>(), info: vi.fn(), uiError: vi.fn() }

/** Was der Zusammenbau den Routen gibt; hier zählen nur Links und Menü. */
const dependencies = (windows: AppRouteDependencies['windows']): AppRouteDependencies => ({
  claude: { status: vi.fn(), recheck: vi.fn() },
  providersStatus: { status: vi.fn(), recheck: vi.fn() },
  windows,
  commands: { run: vi.fn(), recording: vi.fn(() => false) },
  registry: { environmentOf: vi.fn(), focusPage: vi.fn(), reportView: vi.fn(), answerSteering: vi.fn() },
  scopes,
  shell: host.shell,
  agentGate: { answer: vi.fn(), subscribe: vi.fn() },
  leave: { answerLeave: vi.fn(), answerUnsaved: vi.fn(), checkingLeave: vi.fn() },
  quit: { quitAnswerReceived: vi.fn(), quitQuestionShown: vi.fn() },
  switchOff: { panesAnswered: vi.fn() },
  switchPlugin: vi.fn(async () => true),
  coreLifecycle: () => [{ id: 'git', lifecycle: 'ready' }],
  plugins: { failures: () => new Map([['inbox', 'load-failed' as const]]) },
  language: { chosenLanguage: vi.fn(), setLanguageSetting: vi.fn() },
  layouts: { remembered: vi.fn(), writer: vi.fn() },
  rightSidebars: { remembered: vi.fn(() => null), remember: vi.fn() },
  workspaceLibrary: { read: vi.fn(), change: vi.fn() },
  files: { kind: vi.fn() },
  log,
  startReport: { rendered: vi.fn() },
  tray: { available: vi.fn(() => true) }
})

let lastId = 0
/** Eine Seite; `id` nur, wenn der Test dieselbe Seite als anderes Objekt braucht. */
const page = (id = ++lastId) => ({ ...fakePage(id), isClosed: () => false }) as unknown as WindowConnection

/** Meldet die Routen der App am echten Router an. */
const routes = (windows: AppRouteDependencies['windows']) =>
  routeHarness<WindowConnection>((router) => routeApp(router, dependencies(windows)))

/** Die Nachricht „Link öffnen“, wie sie aus einem Fenster kommt. */
function openRoute(): (url: string, sender: WindowConnection) => void {
  const route = routes({ showStartPage: vi.fn(), showMenu: vi.fn() })
  return (url, sender) => route.send(app.openExternal, { url }, sender)
}

it('Abschalten einer Kern-Erweiterung: Frage und Antwort der Felder gehen an die Rückfragen (erweiterungen/08)', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  const sender = page()
  await expect(route.call(app.switchPlugin, { id: 'inbox', action: 'disable' }, sender)).resolves.toBe(true)
  expect(deps.switchPlugin).toHaveBeenCalledWith({ id: 'inbox', action: 'disable' }, sender)
  expect(await route.call(app.pluginLifecycle, undefined, sender)).toEqual([{ id: 'git', lifecycle: 'ready' }])
  await route.send(app.answerPluginLeaving, { requestId: 4, allowed: false }, sender)
  expect(deps.switchOff.panesAnswered).toHaveBeenCalledWith(4, false, sender)
  await expect(route.call(app.switchPlugin, { id: 'Keine Kennung', action: 'disable' }, sender)).rejects.toThrow()
})

it('nennt die Kern-Erweiterungen, deren Start fehlschlug, mit Grund (erweiterungen/07)', async () => {
  const route = routes({ showStartPage: vi.fn(), showMenu: vi.fn() })
  await expect(route.call(app.pluginFailures, undefined, page())).resolves.toEqual([
    { id: 'inbox', reason: 'load-failed' }
  ])
})

it.each([true, false])('meldet, ob ein Tray steht: %s (app-rahmen/81)', async (available) => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  deps.tray.available = vi.fn(() => available)
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  await expect(route.call(app.trayAvailable, undefined, page())).resolves.toBe(available)
})

it('liest und merkt die rechte Seitenleiste nur für die Umgebung des Absenders (D50)', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  const sender = page()
  const shell = { kind: 'shell', shell: 'shell-1' } as const
  await expect(route.call(app.rightSidebar, undefined, sender)).resolves.toBeNull()
  await route.send(app.setRightSidebar, shell, sender)
  expect(deps.rightSidebars.remember).not.toHaveBeenCalled()

  const path = absolutePath('/nordlicht')
  vi.mocked(deps.registry.environmentOf).mockReturnValue({ path, name: 'Nordlicht' })
  vi.mocked(deps.rightSidebars.remembered).mockReturnValue(shell)
  await expect(route.call(app.rightSidebar, undefined, sender)).resolves.toEqual(shell)
  await route.send(app.setRightSidebar, null, sender)
  expect(deps.rightSidebars.remembered).toHaveBeenCalledWith(path)
  expect(deps.rightSidebars.remember).toHaveBeenCalledWith(path, null)
})

it('liest und ändert die Workspace-Bibliothek nur für die Umgebung des Absenders', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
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

it.each(['Wurf', 'Ablehnung'])('gibt bei %s beim Öffnen weder Link noch Token aus', async (kind) => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const opened: string[] = []
  // Ein Mock mit vi.fn würde die Ablehnung selbst behandeln und damit im Test verdecken.
  deps.shell = {
    openUrl(address) {
      opened.push(address)
      const failure = new Error(`Öffnen fehlgeschlagen: ${address}`)
      failure.stack = `Error: ${failure.message}\n    at openUrl (${address}:42:7)`
      if (kind === 'Wurf') throw failure
      return Promise.reject(failure)
    }
  }
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  const link = 'https://example.org/issues/privater-link-734'
  const token = 'PrivaterLinkToken829'
  const url = `${link}?token=${token}`
  const sender = fakePage(++lastId)
  route.send(app.openExternal, { url }, sender)
  await new Promise<void>((done) => setImmediate(done))

  expect(opened).toEqual([url])
  expect(route.log).not.toHaveBeenCalled()
  expect(route.messageFailed).not.toHaveBeenCalled()
  expect(sender.send).not.toHaveBeenCalled()
  expect(log.info).not.toHaveBeenCalled()
  expect(log.uiError).not.toHaveBeenCalled()
  expect(log.error).toHaveBeenCalledExactlyOnceWith('Link im Browser öffnen', expect.any(Error))
  const [operation, error] = log.error.mock.calls[0]!
  expect(error).toMatchObject({ name: 'Error', message: '' })
  const line = errorLine(operation, error, new Date(0))
  expect(JSON.parse(line)).toMatchObject({ operation: 'Link im Browser öffnen', level: 'error', message: '' })
  expect(line).not.toContain('privater-link-734')
  expect(line).not.toContain(token)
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
    tabs: {
      version: 2,
      tabs: [
        {
          kind: 'workspace',
          layout: { root: { kind: 'pane', content: { kind: 'file', path: 'notiz.md' } }, active: 0 }
        }
      ],
      front: 0
    }
  })
  let answer!: (kind: 'file') => void
  vi.mocked(deps.files.kind).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  const sender = page()
  const pending = route.call(app.layout, undefined, sender)
  scopes.endScopeOf(sender, 'reload')
  scopes.scopeOf(sender)
  answer('file')

  await expect(pending).resolves.toBe('unavailable')
})

it('führt einen Befehl aus der Suche im Hauptprozess aus, nur mit bekannter Kennung (suche/02)', () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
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
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))

  route.send(app.setLanguage, 'en', page())
  expect(stored).toBe('en')
  expect(changed).toHaveBeenCalledOnce()
  route.send(app.setLanguage, 'fr' as never, page())
  expect(stored).toBe('en')
  expect(changed).toHaveBeenCalledOnce()
})

it('sagt der Suche, ob eine Aufzeichnung läuft (suche/02)', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  expect(await route.call(app.recording, undefined, page())).toBe(false)
  vi.mocked(deps.commands.recording).mockReturnValue(true)
  expect(await route.call(app.recording, undefined, page())).toBe(true)
})

it('gibt die Ansicht des Fensters (view.changed) an das Fenster-Register (agenten-zugriff/05)', () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const route = routeHarness<WindowConnection>((router) => routeApp(router, deps))
  const sender = page()
  const report = { subject: { kind: 'page' as const, page: 'archive' }, included: false }
  route.send(view.changed, report, sender)
  expect(deps.registry.reportView).toHaveBeenCalledWith(sender, report)
})

it('Der Abbau der Routen beendet auch die Ströme der Fenster (agenten-zugriff/43)', async () => {
  const deps = dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() })
  const signals: (AbortSignal | undefined)[] = []
  deps.registry.environmentOf = () => ({ path: absolutePath('/u'), name: 'u' })
  deps.agentGate.subscribe = async ({ signal }) => {
    signals.push(signal)
    return (async function* () {
      yield { seq: 0, snapshot: {} }
    })()
  }
  const routed: { dispose(): void }[] = []
  const route = routeHarness<WindowConnection>((router) => routed.push(routeApp(router, deps)))
  const subscription = '11111111-1111-4111-8111-111111111111'
  await route.call(operationStreams.subscribe, { subscription, operation: 'demo.follow', input: {} }, page())
  expect(signals.map((signal) => signal?.aborted)).toEqual([false])
  routed[0]?.dispose()
  expect(signals.map((signal) => signal?.aborted)).toEqual([true])
})
