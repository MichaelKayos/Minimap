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
  type IpcMainInvokeEvent
} from 'electron'
import type { AppShell, AppShellEvents } from '../../ports/app-shell'
import type { Disposable } from '../../ports/disposable'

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

export const electronAppShell: AppShell<IpcMainEvent | IpcMainInvokeEvent> = {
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
  ipc: ipcMain,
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
    emitter.on(event, listener)
    return { dispose: () => void emitter.removeListener(event, listener) }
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
