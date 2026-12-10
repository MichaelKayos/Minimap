/**
 * Der Zusammenbau ohne Electron (technik/123), ohne `vi.mock` (technik/168): Alle
 * Teile kommen als `AppParts` und Hülle herein. Fenster, Menüs, Aufzeichnung und PTY sind hier
 * ersetzt und zählen nur in der Reihenfolge des Starts mit; App-Daten, Sprache,
 * Sessions und Routen sind die echten.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { compose, type AppParts } from '@src/main/app/compose'
import type { MenuParts } from '@src/main/menu/menu'
import type { Diagnostics } from '@src/main/ports/diagnostics'
import type { MenuHost } from '@src/main/ports/menu-host'
import type { AppShell, AppShellEvents } from '@src/main/ports/app-shell'
import type { ClaudeCli } from '@src/main/ports/claude-cli'
import type { ClaudeData } from '@src/main/ports/claude-data'
import type { GitFiles } from '@src/main/ports/git-files'
import { fakeGitCli } from '@tests/fakes/git-cli'
import type { HostPlatform, PlatformId } from '@src/main/ports/host-platform'
import type { Page } from '@src/main/ports/page'
import type { PtyPort } from '@src/main/ports/pty'
import type { AppIpcEvent } from '@src/main/ipc/sender'
import { WindowPart, type ScopeOf } from '@src/main/page/window-scope'
import type { AppWindows, WindowParts } from '@src/main/windows/windows'
import type { Leave } from '@src/main/windows/leave'
import { app } from '@src/shared/contract/app'
import { canvas } from '@src/shared/contract/canvas'
import { explorer } from '@src/shared/contract/explorer'
import { git } from '@src/shared/contract/git'
import { preview } from '@src/shared/contract/preview'
import { search } from '@src/shared/contract/search'
import { memoryFiles } from '../../../fakes/memory-files'
import { fakeSystemHost } from '../../fake-system-host'
import { fakeFileWatcher } from '../../../fakes/file-watcher'
import { asContents, createFakeWebContents } from '../../fake-window'

/** Was beim Start geschieht, in dieser Reihenfolge: Hülle, Fenster, Menü und die Prüfung von Claude Code. */
const started = { order: [] as string[], pages: [] as unknown[] }
/** Was die Teile vom Zusammenbau bekommen: den Bereich der Fenster und wie viele Menüs gerade angemeldet sind. */
const host = { scopeOf: undefined as ScopeOf | undefined, menus: 0, windowParts: [] as WindowParts[] }

/** Die Fenster: zählen nur mit; `scopeOf` hält der Test fest (technik/156). */
function fakeWindows(windowParts: WindowParts): AppWindows {
  const { scopeOf } = windowParts
  const step = (name: string) => vi.fn(() => void started.order.push(name))
  started.order.push('fenster.anlegen')
  host.scopeOf = scopeOf
  host.windowParts.push(windowParts)
  return {
    isAppPage: () => true,
    // Jede Seite im Test gehört zu einem Fenster der App (`ipc/sender.ts`).
    hasAppWindow: () => true,
    showAppMenu: vi.fn(),
    showStartWindow: step('fenster.start'),
    bringAppToFront: step('fenster.nachVorn'),
    showEnvironmentWindow: vi.fn(),
    updateStartWindow: vi.fn(),
    zoomPage: vi.fn(),
    registry: {
      pages: () => started.pages,
      focusedPage: () => null,
      environmentPages: () => [],
      // Jede Seite zeigt den Testordner als Umgebung; so erreichen Nachrichten die Teile je Fenster.
      environmentOf: () => ({ path: folder }),
      startPage: () => null,
      focusPage: () => {
        throw new Error('Fenster weg')
      }
    }
  } as unknown as AppWindows
}

/** Das Menü: Fehlt im Zusammenbau das `own(...)` darum, bleibt es nach dem Abbau angemeldet. */
function fakeMenu(_parts: MenuParts) {
  started.order.push('menü')
  host.menus++
  return { dispose: () => void host.menus-- }
}

/** Das native Menü und die Kontextmenüs (Port `MenuHost`): Hier geht kein Menü auf. */
function fakeMenus(): MenuHost {
  return {
    popup: vi.fn(async () => undefined),
    setAppMenu: vi.fn(),
    setEnabled: vi.fn(),
    setChecked: vi.fn(),
    popupAppMenu: vi.fn()
  }
}

/** Die Aufzeichnung (Port `Diagnostics`): Es läuft keine, das Beenden hat nichts zu speichern. */
function fakeDiagnostics(): Diagnostics {
  return {
    crashFolder: () => join(folder, 'crashDumps'),
    startCrashReports: vi.fn(() => void started.order.push('absturzberichte')),
    diagnosticFolder: () => join(folder, 'diagnostics'),
    diagnosticsRecording: () => false,
    startDiagnostics: vi.fn(async () => {}),
    stopDiagnostics: vi.fn(async () => {}),
    finishDiagnostics: () => undefined
  }
}

/** Der PTY-Port: Sein Ende steht in der Reihenfolge (technik/148, technik/163). */
function fakePty(): PtyPort {
  return {
    spawn: vi.fn(),
    warmUp: vi.fn(),
    waitsForExitsOnQuit: false,
    shutdown: vi.fn(() => void started.order.push('pty.ende'))
  }
}

/** Die CLI: Die Prüfung von Claude Code bekommt Antworten, die nicht passen; das genügt hier. */
const fakeCli = (): ClaudeCli => {
  const empty = async () => ({ stdout: '', stderr: '', exitCode: 0 })
  return {
    probeList: empty,
    probeAttach: empty,
    version: async () => undefined,
    listAgents: async () => []
  } as unknown as ClaudeCli
}

type Listener = (...args: never[]) => void

/** Die Hülle als Fake: merkt sich, was angemeldet ist, und wann. */
function fakeShell({ single = true, ready = Promise.resolve() }: { single?: boolean; ready?: Promise<void> } = {}) {
  const { order } = started
  const handlers = new Map<string, unknown>()
  const listeners = new Map<string, unknown>()
  const events = new Map<keyof AppShellEvents, Set<Listener>>()
  const permissions = { active: 0, allows: undefined as ((permission: string) => boolean) | undefined }
  const schemes = new Set<string>()
  let isReady = false
  const shell = {
    setAppUserModelId: vi.fn(() => void order.push('hülle.appId')),
    requestSingleInstance: vi.fn(() => {
      order.push('hülle.einzigeInstanz')
      return single
    }),
    info: vi.fn(() => {
      order.push('hülle.angaben')
      return {
        userData: folder,
        logs: join(folder, 'logs'),
        appPath: folder,
        version: '1.0.0',
        packaged: false,
        runtime: '1'
      }
    }),
    whenReady: vi.fn(() =>
      ready.then(() => {
        isReady = true
        order.push('hülle.bereit')
      })
    ),
    isReady: () => isReady,
    ipc: {
      handle: (channel: string, listener: unknown) => void handlers.set(channel, listener),
      removeHandler: (channel: string) => void handlers.delete(channel),
      on: (channel: string, listener: unknown) => void listeners.set(channel, listener),
      removeListener: (channel: string) => void listeners.delete(channel)
    },
    restrictPermissions: vi.fn((allows: (permission: string) => boolean) => {
      order.push('hülle.rechte')
      permissions.active++
      permissions.allows = allows
      return { dispose: () => void permissions.active-- }
    }),
    on<E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]) {
      order.push(`hülle.on:${event}`)
      const set = events.get(event) ?? new Set<Listener>()
      events.set(event, set.add(listener))
      return { dispose: () => void set.delete(listener) }
    },
    handleScheme: vi.fn((scheme: string) => {
      order.push(`hülle.schema:${scheme}`)
      schemes.add(scheme)
      return { dispose: () => void schemes.delete(scheme) }
    }),
    frameOf: () => null,
    useDarkTheme: vi.fn(() => void order.push('hülle.dunkel')),
    workAreas: () => [{ x: 0, y: 0, width: 1920, height: 1040 }],
    preferredLanguages: vi.fn(() => {
      order.push('sprache')
      return ['de-DE']
    }),
    quit: vi.fn(),
    exit: vi.fn()
  } satisfies AppShell<AppIpcEvent>
  /** Löst ein Ereignis aus, wie die Hülle es täte. */
  const emit = (event: keyof AppShellEvents, ...args: unknown[]): void =>
    (events.get(event) ?? new Set()).forEach((listener) => (listener as (...given: unknown[]) => void)(...args))
  /** Was noch angemeldet ist: IPC, Ereignisse, Rechte, Schemata und das Menü. */
  const registered = () => ({
    ipc: handlers.size + listeners.size,
    events: [...events].filter(([, set]) => set.size > 0).map(([event]) => event),
    permissions: permissions.active,
    schemes: [...schemes],
    menus: host.menus
  })
  /** Schickt eine Nachricht aus dem Hauptrahmen der Seite `page`, wie die Oberfläche es täte. */
  const send = (channel: string, page: object, ...args: unknown[]): void => {
    const frame = { url: 'app://index.html' }
    const sender = { isDestroyed: () => false, ...page, mainFrame: frame }
    ;(listeners.get(channel) as (event: unknown, ...given: unknown[]) => void)({ sender, senderFrame: frame }, ...args)
  }
  return { shell: shell as AppShell<AppIpcEvent>, spy: shell, emit, registered, permissions, send }
}

function platformFor(id: PlatformId): HostPlatform {
  return {
    id,
    findClaude: async () => {
      started.order.push('claude.prüfen')
      return { stdout: '/bin/claude', stderr: '', exitCode: 0 }
    },
    runClaude: async () => ({ stdout: '', stderr: '', exitCode: 0 }),
    readsLocalSettingsAtRepositoryRoot: false,
    shellVariables: async () => ({}),
    managedSettingsDir: () => folder,
    claudeDir: () => folder,
    desktopSessionsDirs: () => [],
    claudeInstallCommand: 'npm i -g claude'
  } as unknown as HostPlatform
}

/** Die Teile von außen; `system` hält der Test, `logged` gibt sie dem Zusammenbau. */
function parts(id: PlatformId = 'linux') {
  const system = fakeSystemHost()
  const pty = fakePty()
  return {
    system,
    pty: vi.fn(() => pty),
    platform: platformFor(id),
    files: memoryFiles({}),
    watcher: fakeFileWatcher(),
    gitFiles: {} as GitFiles,
    gitCli: fakeGitCli(),
    cli: fakeCli(),
    appData: createAppData,
    windows: fakeWindows,
    menus: fakeMenus(),
    menu: fakeMenu,
    diagnostics: fakeDiagnostics,
    logged: vi.fn(() => ({ claudeData: {} as ClaudeData, ...system }))
  } satisfies AppParts & { system: unknown }
}

/** Bis alle Versprechen des Starts durch sind. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const processListeners = () =>
  process.listenerCount('unhandledRejection') + process.listenerCount('uncaughtExceptionMonitor')

let folder: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-compose-'))
  started.order.length = 0
  started.pages = []
  host.scopeOf = undefined
  host.menus = 0
  host.windowParts = []
})

afterEach(() => rmSync(folder, { recursive: true, force: true }))

describe('compose', () => {
  it('startet in fester Reihenfolge: erst die Instanz, dann Ordner und Ereignisse, nach „bereit“ Rechte, Routen, Menü und Fenster', async () => {
    const { shell } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()

    expect(started.order).toEqual([
      'hülle.einzigeInstanz',
      'hülle.angaben',
      'fenster.anlegen',
      // Vor „bereit“ (technik/183).
      'absturzberichte',
      'hülle.dunkel',
      'hülle.on:web-contents-created',
      // Der Schutz jeder Seite, vor dem ersten Fenster (technik/182).
      'hülle.on:web-contents-created',
      'hülle.on:web-contents-created',
      'hülle.on:before-quit',
      'hülle.on:will-quit',
      'hülle.on:query-session-end',
      'hülle.on:session-end',
      'hülle.on:second-instance',
      'hülle.on:window-all-closed',
      'hülle.bereit',
      'hülle.rechte',
      'hülle.schema:minimap-preview',
      'sprache',
      'menü',
      'fenster.start',
      // Nach dem ersten Fenster: Es lädt, während `claude` antwortet.
      'claude.prüfen',
      'hülle.on:activate'
    ])
    composed.dispose()
  })

  it('baut alles wieder ab: Danach ist kein Handler, kein Ereignis und kein Recht mehr angemeldet', async () => {
    const before = processListeners()
    const { shell, registered } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()
    expect(registered().ipc).toBeGreaterThan(0)
    expect(registered().events).toHaveLength(8)
    expect(registered().permissions).toBe(1)
    expect(registered().schemes).toEqual(['minimap-preview'])
    expect(registered().menus).toBe(1)
    expect(processListeners()).toBe(before + 2)

    composed.dispose()
    composed.dispose()

    // Auch das Menü ist abgemeldet.
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
  })

  it('hängt die Bereiche der Fenster an den Abbau: Fehler im Bereich landen im Protokoll, danach hört niemand mehr auf neue Seiten (technik/156)', async () => {
    const { shell, emit, registered } = fakeShell()
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})
    const composed = compose(parts(), shell)
    await settle()
    expect(registered().events).toContain('web-contents-created')

    // Eine Seite entsteht; was an ihrem Bereich hängt, endet mit ihr, auch wenn es scheitert.
    const page = createFakeWebContents()
    emit('web-contents-created', {}, page)
    host.scopeOf!(page).own({
      dispose: () => {
        throw new Error('Bereich kaputt')
      }
    })
    page.emit('destroyed')

    const lines = readFileSync(join(folder, 'logs', 'main.log'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: 'Fenster-Bereich beenden', message: 'Bereich kaputt' })
    )

    const later = createFakeWebContents()
    const held = { dispose: vi.fn() }
    host.scopeOf!(later).own(held)
    composed.dispose()
    expect(registered().events).not.toContain('web-contents-created')
    expect(held.dispose).toHaveBeenCalledOnce()
    printed.mockRestore()
  })

  it('wärmt den PTY-Port nach „bereit“ vor und beendet ihn mit dem Abbau genau einmal (technik/148)', async () => {
    const { shell } = fakeShell()
    const given = parts('win32')

    const composed = compose(given, shell)
    await settle()
    const [pty] = given.pty.mock.results.map((result) => result.value as PtyPort)
    expect(pty!.warmUp).toHaveBeenCalledOnce()

    composed.dispose()
    composed.dispose()

    // Dass der Helfer danach nicht neu startet, prüft der Adapter (`win32/pty.test.ts`).
    expect(pty!.shutdown).toHaveBeenCalledOnce()
  })

  it('gibt nach dem Beenden jede Ressource frei, die own() bekommen hat: erst die Bereiche der Fenster, dann den PTY-Port (technik/163)', async () => {
    const before = processListeners()
    const { shell, spy, emit, registered } = fakeShell()
    compose(parts('win32'), shell)
    await settle()
    // Ein Terminal im Bereich eines Fensters, das beim Beenden noch lebt.
    const page = createFakeWebContents()
    emit('web-contents-created', {}, page)
    host.scopeOf!(page).own({ dispose: () => void started.order.push('bereich.terminal') })
    started.order.length = 0

    // Wie Electron: `before-quit`, dann `will-quit`. Keine Umgebung offen: keine Rückfrage (app-rahmen/37).
    const passed = vi.fn()
    emit('before-quit', { preventDefault: passed })
    emit('will-quit', { preventDefault: passed })

    expect(passed).not.toHaveBeenCalled()
    expect(spy.quit).not.toHaveBeenCalled()
    expect(started.order).toEqual(['bereich.terminal', 'pty.ende'])
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
  })

  it('meldet nach einem Abbau vor „bereit“ nichts mehr an', async () => {
    let ready = (): void => {}
    const { shell, registered } = fakeShell({ ready: new Promise<void>((resolve) => (ready = resolve)) })

    compose(parts(), shell).dispose()
    ready()
    await settle()

    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(started.order).not.toContain('fenster.start')
  })

  it('endet beim zweiten Start sofort, ohne etwas anzumelden', () => {
    const { shell, spy, registered } = fakeShell({ single: false })
    const host = parts()

    compose(host, shell)

    expect(spy.exit).toHaveBeenCalledWith(0)
    expect(spy.info).not.toHaveBeenCalled()
    expect(host.logged).not.toHaveBeenCalled()
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
  })

  it('hält die Rahmen jeder Seite bei einem gültigen Ticket der HTML-Vorschau (html-vorschau 4.3)', async () => {
    const { shell, emit } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    const page = createFakeWebContents()
    emit('web-contents-created', {}, page)
    const away = {
      url: 'https://fremd.example/',
      isMainFrame: false,
      frame: { url: `minimap-preview://${'b'.repeat(64)}/?v=1` },
      preventDefault: vi.fn()
    }
    page.emit('will-frame-navigate', away)
    expect(away.preventDefault).toHaveBeenCalledOnce()
    // Ohne gültiges Ticket erfährt die Oberfläche davon nichts.
    expect(page.send).not.toHaveBeenCalled()
    composed.dispose()
  })

  it('setzt unter Windows zuerst die App-ID', () => {
    const { shell, spy } = fakeShell({ single: false })

    compose(parts('win32'), shell)

    expect(spy.setAppUserModelId).toHaveBeenCalledWith('local.minimap')
    expect(started.order[0]).toBe('hülle.appId')
  })

  it('zeigt einen Fehler beim Start und endet mit 1', async () => {
    const host = parts()
    const { shell, spy } = fakeShell({ ready: Promise.reject(new Error('kaputt')) })
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    const composed = compose(host, shell)
    await settle()

    expect(host.system.dialog.fatal).toHaveBeenCalledOnce()
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(printed).toHaveBeenCalledWith('Start der App:', expect.any(Error))
    printed.mockRestore()
    composed.dispose()
  })

  it('ein Fehler im Zusammenbau vor „bereit“ endet mit Meldung, Abbau und exit(1) (app-rahmen/37)', async () => {
    const before = processListeners()
    const host = parts()
    const { shell, spy, registered } = fakeShell()
    spy.useDarkTheme.mockImplementation(() => {
      throw new Error('Thema kaputt')
    })
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => compose(host, shell)).not.toThrow()
    await settle()

    expect(host.system.dialog.fatal).toHaveBeenCalledWith(
      'Minimap konnte nicht starten.',
      expect.stringContaining('Thema kaputt')
    )
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(printed).toHaveBeenCalledWith('Start der App:', new Error('Thema kaputt'))
    // Abgebaut, was schon angemeldet war; kein Fenster entsteht.
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
    expect(started.order).not.toContain('fenster.start')
    printed.mockRestore()
  })

  it('auch ein Fehler vor dem Protokoll endet mit exit(1), der Fehler steht auf der Konsole (app-rahmen/37)', () => {
    const { shell, spy } = fakeShell()
    spy.info.mockImplementation(() => {
      throw new Error('kein Profil')
    })
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => compose(parts(), shell)).not.toThrow()

    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(printed).toHaveBeenCalledWith('Start der App:', new Error('kein Profil'))
    printed.mockRestore()
  })

  it('öffnet kein Fenster, solange das Beenden läuft: second-instance und activate bleiben still (app-rahmen/37)', async () => {
    const { shell, emit } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    started.order.length = 0

    // Beschlossen: Electron schließt jetzt die Fenster, `will-quit` steht noch aus.
    emit('before-quit', { preventDefault: vi.fn() })
    emit('second-instance')
    emit('activate')

    expect(started.order).toEqual([])
    composed.dispose()
  })

  it('reicht sein Protokoll an die Routen: Fehler landen in der Datei im Ordner der Protokolle (technik/147)', async () => {
    const { shell, send } = fakeShell()
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    const composed = compose(parts(), shell)
    await settle()
    // Die Route der App meldet einen Fehler der Oberfläche über ihr Protokoll.
    send(
      app.reportError.channel,
      { id: 1 },
      { operation: 'Board laden', type: 'TypeError', message: 'kaputt', frames: [] }
    )
    // Der Router protokolliert eine gescheiterte Nachricht.
    send(app.focusWindow.channel, { id: 2 })
    await settle()

    const lines = readFileSync(join(folder, 'logs', 'main.log'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: 'renderer: Board laden', type: 'TypeError', message: 'kaputt' })
    )
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: `Nachricht ${app.focusWindow.channel}`, message: 'Fenster weg' })
    )
    printed.mockRestore()
    composed.dispose()
  })

  it('schreibt eine Zeile „start“ mit den Abschnitten, sobald die Oberfläche bedienbar ist (technik/151)', async () => {
    const { shell, send } = fakeShell()
    let at = 5_000
    const startClock = { origin: 5_000, now: () => (at += 40) }

    const composed = compose({ ...parts(), startClock }, shell)
    await settle()
    send(app.reportStart.channel, { id: 1 }, { firstPaint: 5_300, usable: 5_450 })
    send(app.reportStart.channel, { id: 1 }, { firstPaint: 5_500, usable: 5_900 })
    await settle()

    const lines = readFileSync(join(folder, 'logs', 'main.log'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines.filter((line) => line['operation'] === 'start')).toEqual([
      expect.objectContaining({ level: 'info', ready: 40, window: 80, 'first-paint': 300, usable: 450 })
    ])
    composed.dispose()
  })

  it('verweigert jedes Recht und folgt dem Lebenszyklus', async () => {
    const { shell, spy, emit, permissions } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()
    for (const permission of ['media', 'geolocation', 'notifications', 'clipboard-read', 'openExternal', 'unknown']) {
      expect(permissions.allows?.(permission), permission).toBe(false)
    }

    // Ein zweiter Start holt die App nach vorn.
    emit('second-instance')
    expect(started.order).toContain('fenster.nachVorn')
    // Ohne Fenster öffnet die Aktivierung die Startseite.
    started.order.length = 0
    emit('activate')
    expect(started.order).toEqual(['fenster.start'])
    started.pages = [{ id: 1 } satisfies Pick<Page, 'id'>]
    emit('activate')
    expect(started.order).toEqual(['fenster.start'])
    // Unter Linux endet die App mit dem letzten Fenster, über den Ablauf zum Beenden.
    emit('window-all-closed')
    expect(spy.quit).toHaveBeenCalledOnce()
    composed.dispose()
  })

  it('bleibt auf macOS ohne Fenster offen', async () => {
    const { shell, spy, emit } = fakeShell()
    const composed = compose(parts('darwin'), shell)
    await settle()

    emit('window-all-closed')

    expect(spy.quit).not.toHaveBeenCalled()
    composed.dispose()
  })
})

describe('zwei Aufrufe von compose (technik/170)', () => {
  it('teilen keinen Zustand: Eine offene Rückfrage der einen Instanz sieht die andere nicht', async () => {
    const first = fakeShell()
    const second = fakeShell()
    const one = compose(parts(), first.shell)
    const two = compose(parts(), second.shell)
    await settle()
    const [windowsOne, windowsTwo] = host.windowParts
    expect(host.windowParts).toHaveLength(2)
    // Die Fenster nehmen nur `askToLeave`; das Objekt dahinter hat auch `answerLeave`.
    const leaveOne = windowsOne!.leave as Leave
    const leaveTwo = windowsTwo!.leave as Leave
    // Eigene Bereiche der Fenster und eigene Rückfragen je Instanz.
    expect(windowsOne!.scopeOf).not.toBe(windowsTwo!.scopeOf)
    expect(leaveOne).not.toBe(leaveTwo)

    const page = createFakeWebContents()
    first.emit('web-contents-created', {}, page)
    let settled: boolean | undefined
    const asked = leaveOne
      .askToLeave(asContents(page), { message: vi.fn(async () => 1) }, windowsOne!.scopeOf)
      .then((allowed) => (settled = allowed))
    const requestId = page.send.mock.lastCall![1] as number

    // Die andere Instanz kennt die Nummer nicht: Ihre Antwort ändert nichts.
    leaveTwo.answerLeave(requestId, true, asContents(page))
    await settle()
    expect(settled).toBeUndefined()

    leaveOne.answerLeave(requestId, false, asContents(page))
    await asked
    expect(settled).toBe(false)

    one.dispose()
    two.dispose()
  })

  it('teilen keinen WindowPart: Explorer, Vorschau, Canvas, Suche, Branch und Checkout baut jeder Zusammenbau selbst (technik/177)', async () => {
    const used = [vi.spyOn(WindowPart.prototype, 'of'), vi.spyOn(WindowPart.prototype, 'find')]
    const partsOf = (shell: ReturnType<typeof fakeShell>): Set<unknown> => {
      for (const spy of used) spy.mockClear()
      const page = { id: 7 }
      shell.send(explorer.showFolders.channel, page, [])
      shell.send(preview.show.channel, page, { slot: 'p1' })
      shell.send(canvas.show.channel, page, { slot: 'p1' })
      shell.send(search.stop.channel, page)
      shell.send(git.watchBranch.channel, page)
      shell.send(git.watchCheckout.channel, page)
      return new Set(used.flatMap((spy) => spy.mock.contexts))
    }
    const first = fakeShell()
    const second = fakeShell()
    const one = compose(parts(), first.shell)
    const two = compose(parts(), second.shell)
    await settle()

    const partsOne = partsOf(first)
    const partsTwo = partsOf(second)

    // Je Bereich ein Teil: Explorer, Vorschau, Canvas, Suche, Branch, Checkout.
    expect(partsOne.size).toBe(6)
    expect(partsTwo.size).toBe(6)
    expect([...partsOne].filter((part) => partsTwo.has(part))).toEqual([])
    for (const spy of used) spy.mockRestore()
    one.dispose()
    two.dispose()
  })
})
