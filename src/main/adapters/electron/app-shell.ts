/** Port `AppShell` mit `app`, `ipcMain`, `nativeTheme`, `protocol` und `session` von Electron (technik/123). */
import { app, ipcMain, nativeTheme, protocol, session, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import type { AppShell } from '../../ports/app-shell'

/** Ohne Rechte: nach dem Abbau. Ohne Handler gäbe Electron jedes Recht. */
const denyAll = (): void => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, decide) => decide(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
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
  useDarkTheme: () => {
    nativeTheme.themeSource = 'dark'
  },
  // Der einzige Aufrufer ist der Ablauf zum Beenden (`app/quit-flow.ts`).
  quit: () => app.quit(),
  exit: (code) => app.exit(code)
}
