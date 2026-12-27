/** Port `AppShell` mit `app`, `ipcMain`, `nativeTheme`, `protocol`, `screen`, `session` und `webFrameMain` von Electron (architecture/64). */
import {
  app,
  BrowserWindow,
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
import type { AppShell, AppShellEvents, RouterIpc } from '../../ports/app-shell'
import type { Disposable } from '../../ports/disposable'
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

type EmitterListener = Parameters<NodeJS.EventEmitter['on']>[1]

/** Ereignisse, deren Seite der Adapter als Verbindung weitergibt (architecture/112). */
const translated: { [E in keyof AppShellEvents]?: (listener: AppShellEvents[E]) => EmitterListener } = {
  'web-contents-created': (listener) => (event: unknown, contents: WebContents) => listener(event, pageOf(contents))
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
    handle: (channel, listener) => ipcMain.handle(channel, (event, ...args) => listener(asPageEvent(event), ...args)),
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
  requestSingleInstance: () => app.requestSingleInstanceLock(),
  info: () => ({
    userData: app.getPath('userData'),
    logs: app.getPath('logs'),
    appPath: app.getAppPath(),
    version: app.getVersion(),
    packaged: app.isPackaged,
    runtime: process.versions.electron
  }),
  whenReady: () => app.whenReady(),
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
