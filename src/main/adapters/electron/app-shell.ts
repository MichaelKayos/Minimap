/** Port `AppShell` mit `app`, `ipcMain`, `nativeTheme`, `protocol`, `screen`, `session` und `webFrameMain` von Electron (architecture/64). */
import {
  app,
  BrowserWindow,
  BaseWindow,
  powerMonitor,
  ipcMain,
  nativeTheme,
  protocol,
  screen,
  session,
  webFrameMain,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type WebContents
} from 'electron'
import type { AppShell, AppShellEvents, RouterIpc, StartKind } from '../../ports/app-shell'
import type { Disposable } from '../../ports/disposable'
import { isRecord } from '../../../shared/util/as-object'
import { pageOf, type ElectronPage } from './window-connection'

/** Ohne Rechte: nach dem Abbau. Ohne Handler gäbe Electron jedes Recht. */
const denyAll = (): void => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, decide) => decide(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
}

/**
 * Abmelden und Herunterfahren unter Windows meldet Electron nur an den Fenstern
 * (`BaseWindow`, Electron 45), nicht an `app`: Der Zuhörer hängt an jedem
 * Fenster, das es gibt oder noch entsteht (app-rahmen/37).
 */
const windowEvents: ReadonlySet<keyof AppShellEvents> = new Set(['query-session-end', 'session-end'] as const)

function onEveryWindow(event: string, listener: Parameters<NodeJS.EventEmitter['on']>[1]): Disposable {
  // Die Überladungen der Fenster kennen nur je ein Ereignis; der Emitter nimmt jedes.
  const windows = (): NodeJS.EventEmitter[] => BrowserWindow.getAllWindows()
  const created = (_event: unknown, window: NodeJS.EventEmitter): void => void window.on(event, listener)
  for (const window of windows()) window.on(event, listener)
  app.on('browser-window-created', created)
  return {
    dispose() {
      app.removeListener('browser-window-created', created)
      for (const window of windows()) window.removeListener(event, listener)
    }
  }
}

/**
 * Nur solange kein Browserfenster die Meldung empfängt. So bleibt das letzte echte Fenster auch für
 * Electron das letzte. Ein BaseWindow besitzt keine Seite und kommt nie ins Register der App.
 */
function watchWindowsEnd(end: () => void, query?: () => void): Disposable {
  let receiver: BaseWindow | undefined
  function listen() {
    if (receiver || BrowserWindow.getAllWindows().length || app.isReady() === false) return
    receiver = new BaseWindow({ show: false, skipTaskbar: true, focusable: false })
    if (query) receiver.on('query-session-end', query)
    receiver.on('session-end', () => end())
    receiver.on('closed', () => {
      receiver = undefined
    })
  }
  function release() {
    receiver?.destroy()
  }
  listen()
  app.on('browser-window-created', release)
  app.on('window-all-closed', listen)
  return {
    dispose() {
      app.off('browser-window-created', release)
      app.off('window-all-closed', listen)
      release()
    }
  }
}

/**
 * Unter Linux aktiviert Electron 45.7.0 den Aufschub nicht, wenn shutdown das erste Abonnement ist.
 * Die Typen lassen außerdem das im Kommentar beschriebene Ereignis aus (agenten-zugriff/67).
 */
function watchShutdown(monitor: NodeJS.EventEmitter, end: (event: { preventDefault(): void }) => void): Disposable {
  const suspend = () => {}
  monitor.on('suspend', suspend)
  monitor.on('shutdown', end)
  return {
    dispose() {
      monitor.off('shutdown', end)
      monitor.off('suspend', suspend)
    }
  }
}

type EmitterListener = Parameters<NodeJS.EventEmitter['on']>[1]

/** Was der zweite Start mitgab; es kommt aus einem anderen Prozess, vielleicht einer anderen Fassung. */
function startOf(data: unknown): StartKind | undefined {
  const start = isRecord(data) ? data['start'] : undefined
  return start === 'app' || start === 'serve' ? start : undefined
}

/** Ereignisse, deren Angaben der Adapter übersetzt: die Seite als Verbindung (architecture/112), die Art des Starts. */
const translated: { [E in keyof AppShellEvents]?: (listener: AppShellEvents[E]) => EmitterListener } = {
  'web-contents-created': (listener) => (event: unknown, contents: WebContents) => listener(event, pageOf(contents)),
  'second-instance': (listener) => (_event: unknown, _argv: unknown, _cwd: unknown, data: unknown) =>
    listener(startOf(data))
}

/** Ein Ereignis von `ipcMain` mit der Seite als Verbindung (architecture/112). */
interface PageIpcEvent {
  readonly sender: ElectronPage
  readonly senderFrame: IpcMainEvent['senderFrame']
}

type IpcListener = (event: PageIpcEvent, ...args: unknown[]) => unknown

/** Erst beim Lesen: Der Rahmen kann schon weg sein, wenn der Router prüft. */
const asPageEvent = (event: IpcMainEvent | IpcMainInvokeEvent): PageIpcEvent => ({
  sender: pageOf(event.sender),
  get senderFrame() {
    return event.senderFrame
  }
})

/**
 * `ipcMain` mit Seiten als Verbindungen: Der Router und die Routen sehen nie
 * `WebContents`. Je Kanal und Zuhörer eine Hülle, damit das Abmelden sie findet.
 */
function pageIpc(): RouterIpc<PageIpcEvent> {
  const listeners = new Map<string, WeakMap<IpcListener, (event: IpcMainEvent, ...args: unknown[]) => void>>()
  return {
    handle: (channel, listener) =>
      ipcMain.handle(channel, (event, ...args: unknown[]) => listener(asPageEvent(event), ...args)),
    removeHandler: (channel) => ipcMain.removeHandler(channel),
    on(channel, listener) {
      const wrapped = (event: IpcMainEvent, ...args: unknown[]): void => void listener(asPageEvent(event), ...args)
      const ofChannel = listeners.get(channel) ?? new WeakMap()
      listeners.set(channel, ofChannel.set(listener, wrapped))
      ipcMain.on(channel, wrapped)
    },
    removeListener(channel, listener) {
      const wrapped = listeners.get(channel)?.get(listener)
      if (!wrapped) return
      listeners.get(channel)?.delete(listener)
      ipcMain.removeListener(channel, wrapped)
    }
  }
}

export const electronAppShell: AppShell<PageIpcEvent> = {
  setAppUserModelId: (id) => app.setAppUserModelId(id),
  requestSingleInstance: (start) => app.requestSingleInstanceLock({ start }),
  canShowWindows: () => app.commandLine.getSwitchValue('ozone-platform') !== 'headless',
  showInDock: (shown) => void (shown ? app.dock?.show() : app.dock?.hide()),
  info: () => ({
    userData: app.getPath('userData'),
    logs: app.getPath('logs'),
    appPath: app.getAppPath(),
    version: app.getVersion(),
    packaged: app.isPackaged,
    runtime: process.versions.electron
  }),
  whenReady: () => app.whenReady(),
  watchSessionEnd(system, end, query) {
    if (system === 'win32') return watchWindowsEnd(end, query)
    return watchShutdown(powerMonitor, end)
  },
  isReady: () => app.isReady(),
  ipc: pageIpc(),
  restrictPermissions(allows) {
    session.defaultSession.setPermissionRequestHandler((_contents, permission, decide) => decide(allows(permission)))
    // Auch die stille Abfrage, etwa `navigator.permissions.query`, sagt nein (A12).
    session.defaultSession.setPermissionCheckHandler(() => false)
    return { dispose: denyAll }
  },
  on(event, listener) {
    if (windowEvents.has(event)) return onEveryWindow(event, listener)
    // Die Überladungen von `app.on` kennen nur je ein Ereignis; der Emitter nimmt jedes.
    const emitter: NodeJS.EventEmitter = app
    const handler = translated[event]?.(listener) ?? listener
    emitter.on(event, handler)
    return { dispose: () => void emitter.removeListener(event, handler) }
  },
  handleScheme(scheme, respond) {
    protocol.handle(scheme, async (request) => {
      const { status, headers, body } = await respond(request.url)
      // Eine Kopie: `Response` nimmt nur Bytes mit eigenem `ArrayBuffer`.
      return new Response(body ? new Uint8Array(body) : null, { status, ...(headers && { headers }) })
    })
    return { dispose: () => protocol.unhandle(scheme) }
  },
  frameOf: (processId, routingId) => webFrameMain.fromId(processId, routingId) ?? null,
  useDarkTheme: () => {
    nativeTheme.themeSource = 'dark'
  },
  preferredLanguages: () => app.getPreferredSystemLanguages(),
  workAreas: () => screen.getAllDisplays().map(({ workArea }) => workArea),
  // Der einzige Aufrufer ist der Ablauf zum Beenden (`app/quit-flow.ts`).
  quit: () => app.quit(),
  exit: (code) => app.exit(code)
}
