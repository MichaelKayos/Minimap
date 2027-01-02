import type { SessionOutcome } from '../ports/quit-effects'
import type { SessionRemains } from '../ports/session-remains'
import type { NativeHistory } from '../ports/native-history'
import type { AbsolutePath } from '../../shared/brands'
import { terminalOccupancy } from '../../shared/sessions/checkout-occupancy'
import { pathPlatformFor, type PathPlatform } from '../../shared/path-containment'
import type { HostPlatform } from '../ports/host-platform'
import type { WindowConnection } from '../ports/connection'
import type { DialogHost } from '../ports/host-dialog'
import { runningShells, type Quit } from '../quit'
import { messages } from '../../shared/i18n/current'
import type { ClosePermission, WindowRegistry } from '../ports/window-registry'
import { createNativeSessions, type SessionEventSource, type Sessions } from '../sessions'
import type { ProviderPolicy, SessionOwnership } from '../providers'
import type { registeredChat } from './provider-registry'
import type { WindowProfile } from '../ports/window-profile'
import type { CheckoutWriter, NativeFolders } from '../ports/native-folders'
import type { createTerminals } from '../terminal'
import type { WorkflowProfile } from '../ports/workflow-profile'
import { settledSessions } from '../workflows'
import type { AppParts } from './app-parts'
import { createChatPreview } from '../chat-preview'
import type { ScopeOf } from '../page/connection-scope'
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import type { Prompts } from '../prompts'

/** Die Chat-Vorschau der nativen Sessions auf den Gästen des Kerns (erweiterungen/30), ohne Studio. */
export function nativePreview(
  parts: Pick<AppParts, 'files' | 'watcher' | 'browserHost'> & {
    platform: Parameters<typeof createChatPreview>[0]['platform']
  },
  tabStore: WindowProfile['tabs'],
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
      tabStore,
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

/** Das Register der nativen Sessions; Status und Ende melden sie über die Quelle `session.*` der Sessions. */
export function nativeRegistry(
  chat: ReturnType<typeof registeredChat> & Pick<ProviderPolicy, 'accountStop'>,
  history: NativeHistory,
  folders: NativeFolders,
  { files, native }: Pick<AppParts, 'files' | 'native'>,
  ownership: SessionOwnership,
  sessions: Pick<SessionEventSource, 'watchNative'> & {
    sessionRegister?: import('../sessions').SessionService | undefined
  },
  prompts?: Pick<Prompts, 'filled'>,
  /** Was außerhalb der Chats mit ihnen geht (remote-control/382). */
  remains?: readonly SessionRemains[]
) {
  return createNativeSessions(history, chat.provider, folders, files, chat.allows, ownership, chat.others, {
    index: native.index,
    readInventory: native.inventory,
    readFolderFacts: native.folderFacts,
    laterProvider: chat.later,
    accountStop: chat.accountStop,
    sessions,
    sessionRegister: sessions.sessionRegister,
    remains,
    // Der Auftrag der unabhängigen Prüfung in der Sprache der App, mit Abweichungen (cli-aufrufe/16).
    promptText: prompts && ((id) => prompts.filled(id))
  })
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

  async function ask(mayQuit: Promise<boolean>, isCurrent: () => boolean = () => true, outcome?: SessionOutcome) {
    const prior = immediate
    immediate = undefined
    if (!(await mayQuit) || !isCurrent()) return false
    await native.stop(undefined, isCurrent, outcome)
    if (!isCurrent()) return false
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

/**
 * Wer in einem Ordner der Umgebung gerade arbeitet (ADR 0024), für die Gruppe `nativeFolders` des Ports `Git`. Nur für
 * einen Lauf zählen die ruhenden Sessions abgeschlossener Läufe (`settledSessions`) nicht mit (workflows/74).
 */
export function nativeOccupancy(
  host: Pick<HostPlatform, 'id'> | PathPlatform,
  sessions: () => Pick<Sessions, 'environmentSessions'>,
  terminals: Pick<ReturnType<typeof createTerminals>, 'isStartingIn' | 'isResuming' | 'isStopping'>,
  /** Mit den Läufen: ihr Journal belegt, welche Session ein Lauf gestartet und abgeschlossen hat. */
  workflows?: WorkflowProfile
) {
  const platform = typeof host === 'string' ? host : pathPlatformFor(host.id)
  return async (root: AbsolutePath) => {
    const active = await sessions().environmentSessions(root, { fresh: true })
    return (path: string, owner?: CheckoutWriter) => {
      // Der manuelle Terminalstart hat bereits beginStart durchlaufen.
      const starting = (owner?.kind !== 'terminal' || !!owner.reuse) && terminals.isStartingIn(path)
      const rows = active.map((item) => ({
        ...item,
        resuming: terminals.isResuming(item.id),
        stopping: terminals.isStopping(item.id)
      }))
      const ended = owner?.kind === 'workflow' && workflows ? settledSessions(workflows, root) : undefined
      return terminalOccupancy(platform, path, rows, starting, owner?.reuse, ended)
    }
  }
}

export function nativeTools({ native, handedPulls }: AppParts) {
  const { extensions, remote, ideaPublish, workPublish } = native
  return { extensions, remote, ideaPublish, workPublish, handedPulls }
}
