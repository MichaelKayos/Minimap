import type { FakePage } from '@tests/fakes/connection'
import { memoryHistory } from '@tests/fakes/native-history'
import { agentPrograms } from '@src/main/adapters/agent-programs'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { extensionSettingValues, jsonSettingValues } from '@src/main/adapters/app-data/setting-values'
import { jsonFolderData } from '@src/main/adapters/app-data/folder-data'
/**
 * Ersatzteile für die Tests des Zusammenbaus unter `tests/unit/main/app/compose*.test.ts`
 * (architecture/64): Hülle, Fenster, Menüs, Aufzeichnung, PTY und Plattform als Attrappen.
 */
import { memoryAgentDoor } from '../../../fakes/agent-door'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWhiteboards } from '@src/main/adapters/app-data/whiteboard-profile'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import type { AppParts } from '@src/main/app/app-parts'
import { costParts, type CostBookNeeds } from '@src/main/app/cost-parts'
import { memorySecretStore } from '@tests/fakes/secret-store'
import { settingsLayerOver } from '@src/main/app/settings-layer-parts'
import type { ScopeOf } from '@src/main/page/connection-scope'
import type { MenuParts } from '@src/main/menu/menu'
import type { Diagnostics } from '@src/main/ports/diagnostics'
import type { MenuHost } from '@src/main/ports/menu-host'
import type { AppShell, AppShellEvents, StartKind } from '@src/main/ports/app-shell'
import type { ClaudeCli } from '@src/main/ports/claude-cli'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '@src/main/ports/git-files'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeGitCli } from '@tests/fakes/git-cli'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { realPlaces } from '@src/main/adapters/node-files/real-places'
import { fakeSandboxGit } from '@tests/fakes/sandbox-git'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import type { HostPlatform, PlatformId } from '@src/main/ports/host-platform'
import type { PtyPort } from '@src/main/ports/pty'
import type { AppIpcEvent } from '@src/main/ipc/sender'
import { createViews } from '@src/main/view'
import type { AppWindows, WindowParts } from '@src/main/windows/windows'
import { absolutePath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { fakeSystemHost } from '@tests/unit/fake-system-host'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeTextSearch } from '@tests/fakes/text-search'
import { memoryMarkdownSource } from '@tests/fakes/markdown-source'
import { memoryImportPlanner } from '@tests/fakes/import-planner'
import { fakeProcessMetrics } from '@tests/fakes/process-metrics'
import { memoryJournal } from '@tests/fakes/event-journal'
import { channelMain } from '@tests/connection-ipc/node-port'
import { coreConnectionIpc } from '@src/main/adapters/electron/core-connection'
import { fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { memoryCertificateFile } from '@tests/fakes/certificate-file'
import { memoryDeviceFile } from '@tests/fakes/devices'
import { memoryGrantJournalFile } from '@tests/fakes/grant-journal'
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Was beim Start geschieht, in dieser Reihenfolge: Hülle, Fenster, Menü und die Prüfung von Claude Code. */
export const started = {
  order: [] as string[],
  environmentPages: [] as FakePage[],
  pages: [] as unknown[],
  visible: true,
  minimized: false
}
/** Was die Teile vom Zusammenbau bekommen: den Bereich der Fenster und wie viele Menüs gerade angemeldet sind. */
export const host = { scopeOf: undefined as ScopeOf | undefined, menus: 0, windowParts: [] as WindowParts[] }

/** Die Fenster: zählen nur mit; `scopeOf` hält der Test fest (architecture/84). */
function fakeWindows(windowParts: WindowParts): AppWindows {
  const { scopeOf } = windowParts
  const step = (name: string) => vi.fn(() => void started.order.push(name))
  started.order.push('fenster.anlegen')
  host.scopeOf = scopeOf
  host.windowParts.push(windowParts)
  const environmentOf = () => ({ path: absolutePath(run.project || run.folder), name: run.project || run.folder })
  const registry = {
    pages: () => started.pages,
    focusedPage: () => null,
    environmentPages: () => started.environmentPages.map((page) => ({ page, environment: environmentOf() })),
    // Jede Seite zeigt den Testordner als Umgebung; so erreichen Nachrichten die Teile je Fenster.
    environmentOf,
    // Kein Fenster hat eine Lage: Für die Agenten-API ist jedes `tray`.
    windowPresence: () => null,
    startPage: () => null,
    focusPage: () => {
      throw new Error('Fenster weg')
    }
  }
  const views = createViews({ registry, scopeOf })
  return {
    isAppPage: () => true,
    // Jede Seite im Test gehört zu einem Fenster der App (`ipc/sender.ts`).
    hasAppWindow: () => true,
    showAppMenu: vi.fn(),
    showStartWindow: step('fenster.start'),
    bringAppToFront: step('fenster.nachVorn'),
    hasOpenWindow: () => started.visible,
    // Wie Windows und macOS: Ein minimiertes Fenster ist offen, aber nicht sichtbar.
    hasVisibleWindow: () => started.visible && !started.minimized,
    hidesOnClose: () => windowParts.hidesOnClose(),
    showEnvironmentWindow: vi.fn(),
    updateStartWindow: vi.fn(),
    zoomPage: vi.fn(),
    closeWindow: vi.fn(),
    views,
    registry: { ...registry, reportView: views.changed }
  } as unknown as AppWindows
}

/** Das Menü: Fehlt im Zusammenbau das `own(...)` darum, bleibt es nach dem Abbau angemeldet. */
function fakeMenu(_parts: MenuParts) {
  started.order.push('menü')
  host.menus++
  return { dispose: () => void host.menus--, run: () => {}, recording: () => false }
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
    crashFolder: () => join(run.folder, 'crashDumps'),
    startCrashReports: vi.fn(() => void started.order.push('absturzberichte')),
    diagnosticFolder: () => join(run.folder, 'diagnostics'),
    diagnosticsRecording: () => false,
    startDiagnostics: vi.fn(async () => {}),
    stopDiagnostics: vi.fn(async () => {}),
    finishDiagnostics: () => undefined
  }
}

/** Der PTY-Port: Sein Ende steht in der Reihenfolge (architecture/81, architecture/89). */
function fakePty(): PtyPort {
  return {
    spawn: vi.fn(),
    warmUp: vi.fn(),
    beginQuit: vi.fn(),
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
export function fakeShell({
  single = true,
  ready = Promise.resolve(),
  display = true
}: { single?: boolean; ready?: Promise<void>; display?: boolean } = {}) {
  const { order } = started
  const handlers = new Map<string, unknown>()
  const listeners = new Map<string, unknown>()
  const events = new Map<keyof AppShellEvents, Set<Listener>>()
  const permissions = { active: 0, allows: undefined as ((permission: string) => boolean) | undefined }
  const schemes = new Set<string>()
  let isReady = false
  const shell = {
    setAppUserModelId: vi.fn(() => void order.push('hülle.appId')),
    requestSingleInstance: vi.fn((_start: StartKind) => {
      order.push('hülle.einzigeInstanz')
      return single
    }),
    canShowWindows: () => display,
    showInDock: vi.fn(),
    info: vi.fn(() => {
      order.push('hülle.angaben')
      return {
        userData: run.folder,
        logs: join(run.folder, 'logs'),
        appPath: run.folder,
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
    const sender = { kind: 'window', isClosed: () => false, ...page, mainFrame: frame }
    ;(listeners.get(channel) as (event: unknown, ...given: unknown[]) => void)({ sender, senderFrame: frame }, ...args)
  }
  /** Ruft eine Anfrage aus dem Hauptrahmen der Seite `page`. */
  const invoke = (channel: string, page: object, ...args: unknown[]): unknown => {
    const frame = { url: 'app://index.html' }
    const sender = { kind: 'window', isClosed: () => false, ...page, mainFrame: frame }
    return (handlers.get(channel) as (...given: unknown[]) => unknown)({ sender, senderFrame: frame }, ...args)
  }
  return { invoke, shell: shell as AppShell<AppIpcEvent>, spy: shell, emit, registered, permissions, send }
}

function platformFor(id: PlatformId): HostPlatform {
  return {
    id,
    locateClaude: async () => {
      started.order.push('claude.prüfen')
      return { file: '/bin/claude' }
    },
    claudeMissing: async () => false,
    runClaude: async () => ({ stdout: '', stderr: '', exitCode: 0 }),
    readsLocalSettingsAtRepositoryRoot: false,
    shellVariables: async () => ({}),
    agentEnvironment: async () => ({}),
    managedSettingsDir: () => run.folder,
    claudeDir: () => run.folder,
    desktopSessionsDirs: () => [],
    defaultProfileDirs: () => ({ userData: run.folder, sandboxes: join(run.folder, 'Sandboxes') }),
    claudeInstallCommand: 'npm i -g claude'
  } as unknown as HostPlatform
}

/** Die Teile von außen; `system` hält der Test, `logged` gibt sie dem Zusammenbau. `given` ersetzt Teile der Plattform. */
export function parts(id: PlatformId = 'linux', given: Partial<HostPlatform> = {}) {
  const system = fakeSystemHost()
  const pty = fakePty()
  const platform = { ...platformFor(id), ...given }
  const { data } = fakeClaudeData()
  // Die Ports der Kern-Erweiterungen als eigenes Objekt, nicht als Literal in `satisfies AppParts`: Ohne eine von
  // ihnen (Probe „Entfernen“, erweiterungen/22) bleibt ihr Port übrig, statt dass der Ersatz nicht übersetzt.
  const pluginPorts = {
    pullRequestGit: {
      inspect: async () => ({ reason: 'unavailable' as const }),
      sync: async () => ({ reason: 'offline' as const }),
      watched: async () => ({ reason: 'offline' as const }),
      claims: async () => ({ reason: 'offline' as const }),
      fastlane: async () => ({ reason: 'offline' as const }),
      run: async () => ({ reason: 'unsupported' as const })
    },
    azureDevOps: () => fakeAzureDevOps(),
    azurePullRequestWrites: () => fakeAzureWrites(),
    azureOrigin: async () => undefined,
    processMetrics: fakeProcessMetrics(),
    systemProcesses: { list: async () => undefined },
    inboxJournal: () => async () => ({ reason: 'unavailable' as const }),
    captureStore: () => fakeCaptureStore(),
    whiteboardProfile: (...parts: Parameters<typeof createAppData>) => jsonWhiteboards(createAppData(...parts))
  }
  return {
    canonicalPath: async (path: string) => path,
    canonicalPathNow: (path: string) => path,
    system,
    pty: vi.fn(() => pty),
    platform,
    files: memoryFiles({}),
    realPlaces,
    watcher: fakeFileWatcher(),
    textSearch: fakeTextSearch(),
    workflowPorts: { markdownSource: memoryMarkdownSource({}), importPlanner: memoryImportPlanner() },
    accountFolders: {
      home: () => '/heim',
      real: async (path) => path,
      kind: async () => 'folder' as const,
      create: async () => ({ created: true as const })
    },
    imageNetwork: async () => ({ reason: 'blocked' as const }),
    costs: (needs: CostBookNeeds) =>
      costParts({ usageTranscripts: { read: async () => ({ sessions: {} }) }, platform }, needs),
    gitFiles: { kind: async () => 'missing' } as unknown as GitFiles & WorktreeFiles & PreparationFiles,
    gitCli: fakeGitCli(),
    setupShell: fakeSetupShell(),
    sandbox: {
      folders: sandboxFolders(),
      git: fakeSandboxGit(),
      data: (file, log, paths) => jsonFolderData(createAppData(file, log), file, log, paths),
      lock: () => ({ acquire: () => true, dispose: vi.fn() })
    },
    profile: (file, log, paths) => {
      const data = createAppData(file, log)
      return { ...jsonProfile(data, log, paths), history: memoryHistory(data, log) }
    },
    settingsLayer: settingsLayerOver((file, log, paths) => {
      const data = createAppData(file, log)
      const store = jsonSettingValues(data, memoryFiles({}), paths)
      return { store, extensions: extensionSettingValues(data, store), secrets: memorySecretStore() }
    }),
    workContexts: () => memoryWorkContextStore(),
    eventJournal: () => memoryJournal(),
    mcpEndpoint: () => ({ http: fakeMcpHttpHost(), tokenFile: memoryTokenFile() }),
    clientTokenFile: () => memoryClientTokenFile(),
    grantJournalFile: () => memoryGrantJournalFile(),
    deviceJournal: () => ({ seen() {}, record() {}, read: async () => ({}) }),
    deviceFile: () => memoryDeviceFile(),
    certificateFile: () => memoryCertificateFile(),
    agentDoorHost: () => memoryAgentDoor().host,
    agentJournalKey: () => memoryTokenFile(),
    windowCapture: fakeWindowCapture().capture,
    browserHost: () => fakeBrowserHost(),
    native: { codex: () => ({ ...fakeNativeProvider(), dispose: vi.fn() }) },
    windows: fakeWindows,
    claudeCalls: (stored, programs) => cliCallsOn(platform, stored, programs),
    // Claude sucht die Plattform; Codex und `agy` gibt es hier nicht (cli-aufrufe/07).
    agentPrograms: () => ({
      ...agentPrograms(platform),
      find: async (provider, search) => (provider === 'claude' ? platform.locateClaude(search) : undefined),
      identity: async (file) => file
    }),
    menus: fakeMenus(),
    menu: fakeMenu,
    diagnostics: fakeDiagnostics,
    github: {
      kind: 'github' as const,
      feedback: {
        account: async () => ({ reason: 'offline' as const }),
        create: async () => ({ reason: 'offline' as const }),
        find: async () => ({ reason: 'offline' as const })
      },
      repositoryOf: () => undefined,
      account: async () => ({ reason: 'forbidden' }),
      login: async () => undefined,
      remotePulls: async () => new Map<string, string>(),
      nativeAction: async () => ({ reason: 'failed' as const }),
      list: async () => ({ reason: 'offline' as const }),
      watched: async () => ({ reason: 'offline' as const }),
      claims: (repository: string) => ({
        repository,
        list: async () => ({ reason: 'offline' as const }),
        read: async () => ({ reason: 'offline' as const }),
        create: async () => ({ reason: 'offline' as const }),
        remove: async () => ({ reason: 'offline' as const }),
        closedAt: async () => ({ reason: 'offline' as const })
      }),
      fastlane: async () => ({ reason: 'offline' as const }),
      inspect: async () => ({ reason: 'offline' as const }),
      publish: async () => ({ reason: 'offline' as const }),
      merge: async () => ({ reason: 'offline' as const }),
      pair: async () => ({ reason: 'offline' as const }),
      interact: async () => ({ reason: 'offline' as const })
    },
    // Die Kern-Erweiterungen sprechen ihre API v1 über ein Kanalpaar von Node (erweiterungen/19).
    coreConnection: coreConnectionIpc(channelMain),
    pluginPorts,
    logged: vi.fn(() => ({
      accounts: claudeAccounts(),
      agentProvider: claudeProvider(cliCallsOn(platform), fakeCli(), data),
      sessionPreferences: data,
      ...system
    }))
  } satisfies AppParts & { system: unknown }
}

/** Bis alle Versprechen des Starts durch sind. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

export const processListeners = () =>
  process.listenerCount('unhandledRejection') + process.listenerCount('uncaughtExceptionMonitor')

/**
 * Der Ordner des laufenden Falls; `useComposeFolder` legt ihn an und räumt ihn weg. `project`: die Umgebung der Fenster,
 * wenn sie nicht im Datenordner der App liegen darf; ohne Angabe derselbe Ordner.
 */
export const run = { folder: '', project: '' }

/** Legt vor jedem Fall den Ordner an, setzt den Zähler zurück und räumt danach auf. */
export function useComposeFolder(): void {
  beforeEach(() => {
    // Aufgelöst: Unter Windows kann TEMP ein Kurzname sein, und Sandboxes gelten nur unter ihrem echten Pfad.
    run.folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-compose-')))
    run.project = ''
    started.order.length = 0
    started.pages = []
    started.environmentPages = []
    started.visible = true
    started.minimized = false
    host.scopeOf = undefined
    host.menus = 0
    host.windowParts = []
  })
  afterEach(() => rmSync(run.folder, { recursive: true, force: true }))
}
