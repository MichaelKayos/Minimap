import type { AbsolutePath } from '../../shared/brands'
import { terminalOccupancy } from '../../shared/sessions/checkout-occupancy'
import type { PathPlatform } from '../../shared/path-containment'
import { createNativeFolders, type createWorktrees } from '../git'
import type { WindowConnection } from '../ports/connection'
import type { DialogHost } from '../ports/host-dialog'
import { runningShells, type Quit } from '../quit'
import { messages } from '../../shared/i18n/current'
import type { ClosePermission, WindowRegistry } from '../ports/window-registry'
import { createNativeSessions, type Sessions } from '../sessions'
import type { SessionOwnership } from '../providers'
import type { registeredChat } from './provider-registry'
import type { AppData } from '../ports/app-data'
import type { NativeFolders } from '../ports/native-folders'
import type { createTerminals } from '../terminal'
import type { AppParts } from './app-parts'
import { createChatPreview } from '../browser'
import type { ScopeOf } from '../page/connection-scope'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'

export function nativePreview(
  parts: AppParts,
  appData: AppData,
  scopeOf: ScopeOf,
  log: Logger,
  pty: PtyPort,
  folders: NativeFolders,
  guests: Parameters<typeof createChatPreview>[1]
) {
  const { files, platform, watcher } = parts
  return createChatPreview(
    {
      files,
      appData,
      scopeOf,
      log,
      platform,
      pty,
      watcher,
      folders,
      browserHost: (_, line) => parts.browserHost(log, line)
    },
    guests
  )
}

export function nativeRegistry(
  chat: ReturnType<typeof registeredChat>,
  appData: AppData,
  folders: NativeFolders,
  files: AppParts['files'],
  ownership: SessionOwnership,
  native: AppParts['native']
) {
  return createNativeSessions(
    appData,
    chat.provider,
    folders,
    files,
    chat.allows,
    ownership,
    chat.others,
    native.index,
    native.inventory
  )
}

export async function confirmHistory(
  page: WindowConnection | null,
  dialog: Pick<DialogHost, 'message'>,
  saved: boolean
) {
  if (saved) return true
  const text = messages().nativeChat.historySave
  return (
    (await dialog.message(page, {
      kind: 'warning',
      message: text.warning,
      detail: text.detail,
      buttons: [text.stay, text.leave],
      defaultId: 0,
      cancelId: 0
    })) === 1
  )
}

interface ActiveRuns {
  runningCount(root: AbsolutePath): number
  stop(root: AbsolutePath): Promise<void>
}

export async function allowClose(
  page: WindowConnection,
  windows: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  native: ActiveRuns,
  shells: number,
  ask: (count: number) => Promise<boolean>,
  confirmSave?: (root: AbsolutePath) => Promise<boolean>
): Promise<ClosePermission | false> {
  const root = windows.environmentOf(page)?.path
  const another = () =>
    windows.environmentPages().some((item) => item.page.id !== page.id && item.environment.path === root)
  const count = root && !another() ? native.runningCount(root) : 0
  if ((shells || count) && !(await ask(count))) return false
  if (!root || another()) return true
  if (!count) return confirmSave ? confirmSave(root) : true
  return {
    async stop() {
      if (another()) return
      await native.stop(root)
      // Das Stoppen selbst kann die letzte Antwort oder den Abschluss liefern.
      return confirmSave?.(root)
    }
  }
}

export async function closeNativeWindow(
  page: WindowConnection,
  windows: WindowRegistry,
  native: ReturnType<typeof nativeRegistry>,
  terminals: ReturnType<typeof createTerminals>,
  quit: Quit,
  dialog: DialogHost,
  scopeOf: ScopeOf,
  confirmSave: (root: AbsolutePath) => Promise<boolean>
) {
  const count = await runningShells(terminals, page)
  return allowClose(
    page,
    windows,
    native,
    count,
    (runs) => quit.askCloseWindow(page, count, { dialog, scopeOf, windows }, runs),
    confirmSave
  )
}

/** Nur das unmittelbar vom letzten Fenster ausgelöste Beenden darf dessen Entscheidung übernehmen. */
export function nativeHistoryGuard(
  native: Pick<ReturnType<typeof nativeRegistry>, 'stop' | 'flushHistory' | 'historyRevision'>,
  windows: Pick<WindowRegistry, 'pages' | 'focusedPage'>,
  dialog: Pick<DialogHost, 'message'>
) {
  let accepted: string | undefined
  let immediate: string | undefined

  async function confirm(page: WindowConnection | null, root?: AbsolutePath, prior?: string, closing = false) {
    if (native.flushHistory(root)) return true
    const revision = native.historyRevision(root)
    if (!(await confirmHistory(page, dialog, revision === prior))) return false
    // Während der Rückfrage kann noch ein weiterer Textteil angekommen sein.
    const current = native.historyRevision(root)
    if (current !== revision) return !current
    if (closing && windows.pages().length === 1) accepted = revision
    return true
  }

  function lastWindowClosed(request?: () => void) {
    immediate = accepted
    accepted = undefined
    try {
      request?.()
    } finally {
      immediate = undefined
    }
  }

  async function ask(mayQuit: Promise<boolean>) {
    const prior = immediate
    immediate = undefined
    if (!(await mayQuit)) return false
    await native.stop()
    return confirm(windows.focusedPage(), undefined, prior)
  }

  return {
    ask,
    lastWindowClosed,
    closing(page: WindowConnection, root: AbsolutePath, closing: boolean) {
      accepted = undefined
      return confirm(page, root, undefined, closing)
    }
  }
}

export function nativeFoldersFor(
  platform: PathPlatform,
  worktrees: Pick<ReturnType<typeof createWorktrees>, 'linkedFolders' | 'reserveShellFolder' | 'previousWriter'>,
  gitFiles: Pick<AppParts['gitFiles'], 'realPath' | 'directoryId'>,
  sessions: Pick<Sessions, 'environmentSessions'>,
  terminals: Pick<ReturnType<typeof createTerminals>, 'isStartingIn' | 'isResuming' | 'isStopping'>
) {
  return createNativeFolders({
    platform,
    linked: worktrees.linkedFolders,
    previousWriter: worktrees.previousWriter,
    realPath: gitFiles.realPath,
    directoryId: gitFiles.directoryId,
    reserve: worktrees.reserveShellFolder,
    async occupied(root) {
      const active = await sessions.environmentSessions(root, { fresh: true })
      return (path, owner) => {
        // Der manuelle Terminalstart hat bereits beginStart durchlaufen.
        const starting = (owner?.kind !== 'terminal' || !!owner.reuse) && terminals.isStartingIn(path)
        const rows = active.map((item) => ({
          ...item,
          resuming: terminals.isResuming(item.id),
          stopping: terminals.isStopping(item.id)
        }))
        return terminalOccupancy(platform, path, rows, starting, owner?.reuse)
      }
    }
  })
}
