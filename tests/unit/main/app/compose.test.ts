/**
 * Der Zusammenbau ohne Electron (technik/123): eine falsche Hülle statt `app`,
 * `ipcMain`, `session` und `nativeTheme`. Die Fenster (`windows.ts`) sind hier
 * ersetzt und zählen nur in der Reihenfolge des Starts mit. Das Menü ist das
 * echte (`menu.ts`) über einem nachgebauten `Menu`; der PTY-Helfer unter Windows
 * läuft über einen nachgebauten `utilityProcess` (technik/148).
 */
import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppShell, AppShellEvents } from '../../../../src/main/ports/app-shell'
import type { ClaudeData } from '../../../../src/main/ports/claude-data'
import type { GitFiles } from '../../../../src/main/ports/git-files'
import type { HostPlatform, PlatformId } from '../../../../src/main/ports/host-platform'
import type { Page } from '../../../../src/main/ports/page'
import type { AppIpcEvent } from '../../../../src/main/ipc/sender'
import type { WindowScopes } from '../../../../src/main/page/window-scope'
import { app } from '../../../../src/shared/contract/app'
import { memoryFiles } from '../../../fakes/memory-files'
import { fakeSystemHost } from '../../fake-system-host'

/** Was beim Start geschieht, in dieser Reihenfolge: Hülle, Fenster, Menü und die Prüfung von Claude Code. */
const started = vi.hoisted(() => ({ order: [] as string[], pages: [] as unknown[] }))
/** Die gestarteten PTY-Helfer und die Zuhörer, die `onAttachmentsChanged` gerade hält. */
const host = vi.hoisted(() => ({
  helpers: [] as { kill: () => void }[],
  attachmentListeners: 0,
  languageListeners: 0,
  scopes: undefined as WindowScopes | undefined
}))

// Nur Menü und PTY-Helfer brauchen Electron, beide nachgebaut; jeder andere Zugriff schlüge fehl.
vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events')
  return {
    Menu: {
      buildFromTemplate: () => ({ getMenuItemById: () => null }),
      setApplicationMenu: () => void started.order.push('menü'),
      getApplicationMenu: () => null
    },
    utilityProcess: {
      fork: () => {
        const kill = vi.fn(() => void started.order.push('pty.helfer.ende'))
        const helper = Object.assign(new Emitter(), { postMessage: vi.fn(), kill, stderr: new Emitter() })
        host.helpers.push(helper)
        return helper
      }
    }
  }
})
vi.mock('../../../../src/main/adapters/node-pty/win32/process?modulePath', () => ({ default: 'helper.js' }))
vi.mock('../../../../src/main/windows/windows', () => {
  const step = (name: string) => vi.fn(() => void started.order.push(name))
  return {
    createWindows: vi.fn(() => {
      started.order.push('fenster.anlegen')
      return {
        isAppPage: () => true,
        showStartWindow: step('fenster.start'),
        bringAppToFront: step('fenster.nachVorn'),
        showEnvironmentWindow: vi.fn(),
        updateStartWindow: vi.fn(),
        zoomPage: vi.fn(),
        registry: {
          pages: () => started.pages,
          focusedPage: () => null,
          environmentPages: () => [],
          startPage: () => null,
          focusPage: () => {
            throw new Error('Fenster weg')
          }
        }
      }
    }),
    showAppMenuOn: vi.fn(),
    pageOfWindow: () => null,
    // Jede Seite im Test gehört zu einem Fenster der App (`ipc/sender.ts`).
    hasAppWindow: () => true
  }
})
// Zählt die Zuhörer: Fehlt im Zusammenbau das `own(...)` darum, bleibt einer nach dem Abbau.
vi.mock('../../../../src/main/terminal/terminals', async (original) => {
  const terminals = await original<typeof import('../../../../src/main/terminal/terminals')>()
  return {
    ...terminals,
    onAttachmentsChanged: (listener: (exitedId?: string) => void) => {
      const subscription = terminals.onAttachmentsChanged(listener)
      host.attachmentListeners++
      return {
        dispose() {
          host.attachmentListeners--
          subscription.dispose()
        }
      }
    }
  }
})
// Hält die Bereiche fest, die der Zusammenbau baut (technik/156).
vi.mock('../../../../src/main/page/window-scope', async (original) => {
  const scope = await original<typeof import('../../../../src/main/page/window-scope')>()
  return {
    ...scope,
    createWindowScopes: (...given: Parameters<typeof scope.createWindowScopes>) =>
      (host.scopes = scope.createWindowScopes(...given))
  }
})
vi.mock('../../../../src/main/i18n/language', async (original) => {
  const { createLanguage } = await original<typeof import('../../../../src/main/i18n/language')>()
  return {
    createLanguage: (...given: Parameters<typeof createLanguage>) => {
      const language = createLanguage(...given)
      return {
        ...language,
        useChosenLanguage: vi.fn(() => void started.order.push('sprache')),
        // Zählt die Zuhörer des Menüs an der Sprache (technik/148).
        onLanguageChanged: (listener: Parameters<typeof language.onLanguageChanged>[0]) => {
          const stop = language.onLanguageChanged(listener)
          host.languageListeners++
          return () => {
            host.languageListeners--
            return stop()
          }
        }
      }
    }
  }
})
vi.mock('../../../../src/main/claude-check/claude-check', () => ({
  checkClaude: vi.fn(() => {
    started.order.push('claude.prüfen')
    return Promise.resolve({ ok: true })
  })
}))

const { compose } = await import('../../../../src/main/app/compose')

type Listener = (...args: never[]) => void

/** Die Hülle als Fake: merkt sich, was angemeldet ist, und wann. */
function fakeShell({ single = true, ready = Promise.resolve() }: { single?: boolean; ready?: Promise<void> } = {}) {
  const { order } = started
  const handlers = new Map<string, unknown>()
  const listeners = new Map<string, unknown>()
  const events = new Map<keyof AppShellEvents, Set<Listener>>()
  const permissions = { active: 0, allows: undefined as ((permission: string) => boolean) | undefined }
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
    useDarkTheme: vi.fn(() => void order.push('hülle.dunkel')),
    quit: vi.fn(),
    exit: vi.fn()
  } satisfies AppShell<AppIpcEvent>
  /** Löst ein Ereignis aus, wie die Hülle es täte. */
  const emit = (event: keyof AppShellEvents, ...args: unknown[]): void =>
    (events.get(event) ?? new Set()).forEach((listener) => (listener as (...given: unknown[]) => void)(...args))
  /** Was noch angemeldet ist: IPC, Ereignisse, Rechte und die Zuhörer an den Terminals. */
  const registered = () => ({
    ipc: handlers.size + listeners.size,
    events: [...events].filter(([, set]) => set.size > 0).map(([event]) => event),
    permissions: permissions.active,
    attachments: host.attachmentListeners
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
    findClaude: async () => ({ stdout: '/bin/claude', stderr: '', exitCode: 0 }),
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
  return {
    system,
    platform: platformFor(id),
    files: memoryFiles({}),
    gitFiles: {} as GitFiles,
    logged: vi.fn(() => ({ claudeData: {} as ClaudeData, ...system }))
  }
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
  host.helpers.length = 0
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
      'hülle.dunkel',
      'hülle.on:web-contents-created',
      'hülle.on:before-quit',
      'hülle.on:will-quit',
      'hülle.on:query-session-end',
      'hülle.on:session-end',
      'hülle.on:second-instance',
      'hülle.on:window-all-closed',
      'hülle.bereit',
      'hülle.rechte',
      'sprache',
      'menü',
      'hülle.on:browser-window-focus',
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
    expect(registered().events).toHaveLength(9)
    expect(registered().events).toContain('browser-window-focus')
    expect(registered().permissions).toBe(1)
    expect(registered().attachments).toBe(1)
    expect(host.languageListeners).toBe(1)
    expect(processListeners()).toBe(before + 2)

    composed.dispose()
    composed.dispose()

    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, attachments: 0 })
    // Auch das Menü hört nicht mehr auf die Sprache.
    expect(host.languageListeners).toBe(0)
    expect(processListeners()).toBe(before)
  })

  it('hängt die Bereiche der Fenster an den Abbau: Fehler im Bereich landen im Protokoll, danach hört niemand mehr auf neue Seiten (technik/156)', async () => {
    const { shell, emit, registered } = fakeShell()
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})
    const composed = compose(parts(), shell)
    await settle()
    expect(registered().events).toContain('web-contents-created')

    // Eine Seite entsteht; was an ihrem Bereich hängt, endet mit ihr, auch wenn es scheitert.
    const page = Object.assign(new EventEmitter(), { id: 4711, isDestroyed: () => false })
    emit('web-contents-created', {}, page)
    host.scopes!.scopeOf(page).own({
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

    const later = Object.assign(new EventEmitter(), { id: 4712, isDestroyed: () => false })
    const held = { dispose: vi.fn() }
    host.scopes!.scopeOf(later).own(held)
    composed.dispose()
    expect(registered().events).not.toContain('web-contents-created')
    expect(held.dispose).toHaveBeenCalledOnce()
    printed.mockRestore()
  })

  it('beendet unter Windows mit dem Abbau den PTY-Helfer, und er startet nicht neu (technik/148)', async () => {
    const { shell } = fakeShell()

    const composed = compose(parts('win32'), shell)
    await settle()
    expect(host.helpers).toHaveLength(1)
    const [helper] = host.helpers as (EventEmitter & { kill: ReturnType<typeof vi.fn> })[]

    composed.dispose()

    expect(helper!.kill).toHaveBeenCalledOnce()
    // Das Ende des Helfers kommt danach; es ist kein Absturz und startet keinen neuen.
    helper!.emit('exit', 0)
    expect(host.helpers).toHaveLength(1)
  })

  it('gibt nach dem Beenden jede Ressource frei, die own() bekommen hat: erst die Bereiche der Fenster, dann den PTY-Port (technik/163)', async () => {
    const before = processListeners()
    const { shell, spy, emit, registered } = fakeShell()
    compose(parts('win32'), shell)
    await settle()
    const [helper] = host.helpers
    // Ein Terminal im Bereich eines Fensters, das beim Beenden noch lebt.
    const page = Object.assign(new EventEmitter(), { id: 7, isDestroyed: () => false })
    emit('web-contents-created', {}, page)
    host.scopes!.scopeOf(page).own({ dispose: () => void started.order.push('bereich.terminal') })
    started.order.length = 0

    // Wie Electron: `before-quit`, dann `will-quit`. Keine Umgebung offen: keine Rückfrage (app-rahmen/37).
    const passed = vi.fn()
    emit('before-quit', { preventDefault: passed })
    emit('will-quit', { preventDefault: passed })

    expect(passed).not.toHaveBeenCalled()
    expect(spy.quit).not.toHaveBeenCalled()
    expect(started.order).toEqual(['bereich.terminal', 'pty.helfer.ende'])
    expect(helper!.kill).toHaveBeenCalledOnce()
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, attachments: 0 })
    expect(host.languageListeners).toBe(0)
    expect(processListeners()).toBe(before)
  })

  it('meldet nach einem Abbau vor „bereit“ nichts mehr an', async () => {
    let ready = (): void => {}
    const { shell, registered } = fakeShell({ ready: new Promise<void>((resolve) => (ready = resolve)) })

    compose(parts(), shell).dispose()
    ready()
    await settle()

    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, attachments: 0 })
    expect(started.order).not.toContain('fenster.start')
  })

  it('endet beim zweiten Start sofort, ohne etwas anzumelden', () => {
    const { shell, spy, registered } = fakeShell({ single: false })
    const host = parts()

    compose(host, shell)

    expect(spy.exit).toHaveBeenCalledWith(0)
    expect(spy.info).not.toHaveBeenCalled()
    expect(host.logged).not.toHaveBeenCalled()
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, attachments: 0 })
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
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, attachments: 0 })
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
    expect(permissions.allows?.('media')).toBe(false)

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
})
