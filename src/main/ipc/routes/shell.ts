/** Anfragen des Bereichs Shell: „Neues Terminal“ (terminal/42) und „Terminal hier öffnen“ (terminal/46). */
import { shell } from '../../../shared/contract/shell'
import { ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import type { ShellOpened } from '../../../shared/terminal'
import type { ShellProgram } from '../../../shared/terminal/shell-program'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { WindowRegistry } from '../../ports/window-registry'
import { WindowPart, type ScopeOf } from '../../page/window-scope'
import type { Terminals } from '../../terminal'
import type { Worktrees } from '../../git'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'

interface ShellDependencies {
  platform: Pick<HostPlatform, 'shellTerminal'>
  terminals: Pick<
    Terminals,
    | 'openShell'
    | 'writeShell'
    | 'resizeShell'
    | 'ackShell'
    | 'shellPrograms'
    | 'shellsOf'
    | 'forgetShell'
    | 'closeShell'
    | 'numberShell'
    | 'renameShell'
  >
  worktrees: Pick<Worktrees, 'reserveShellFolder'>
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: Pick<EnvironmentFiles, 'resolve' | 'kind'>
  scopeOf: ScopeOf
}

const NO_ENVIRONMENT = { ok: false, reason: 'no-environment' } as const
const CANCELLED = { ok: false, reason: 'cancelled' } as const
const NO_FOLDER = { ok: false, reason: 'no-folder' } as const

function pendingOpening(connection: string | undefined) {
  let resolve!: (result: ShellOpened) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<ShellOpened>((accept, refuse) => {
    resolve = accept
    reject = refuse
  })
  let folderUse: Disposable | undefined
  function takeFolderUse(): Disposable | undefined {
    const held = folderUse
    folderUse = undefined
    return held
  }
  return {
    connection,
    promise,
    resolve,
    reject,
    holdFolderUse: (held: Disposable) => void (folderUse = held),
    takeFolderUse,
    release: () => takeFolderUse()?.dispose()
  }
}

type PendingOpening = ReturnType<typeof pendingOpening>

function cancelOpening(attempt: PendingOpening, result: ShellOpened): void {
  attempt.release()
  attempt.resolve(result)
}

/** Ausstehende Öffnungen dieses Fensterbereichs, noch bevor eine PTY existiert. */
function shellOpenings() {
  const openings = new Map<string, PendingOpening>()
  return {
    open(
      shellId: string,
      connection: string | undefined,
      start: (current: () => boolean, attempt: PendingOpening) => Promise<ShellOpened>
    ): Promise<ShellOpened> {
      const existing = openings.get(shellId)
      if (existing && existing.connection === connection) return existing.promise
      if (existing) cancelOpening(existing, CANCELLED)
      const attempt = pendingOpening(connection)
      openings.set(shellId, attempt)
      const current = (): boolean => openings.get(shellId) === attempt
      void start(current, attempt)
        .finally(() => {
          attempt.release()
          if (current()) openings.delete(shellId)
        })
        .then(attempt.resolve, attempt.reject)
      return attempt.promise
    },
    cancel(shellId: string): void {
      const attempt = openings.get(shellId)
      openings.delete(shellId)
      if (attempt) cancelOpening(attempt, CANCELLED)
    },
    dispose(): void {
      for (const attempt of openings.values()) cancelOpening(attempt, NO_ENVIRONMENT)
      openings.clear()
    }
  }
}

/**
 * Der kanonische Startordner: die Wurzel der Umgebung oder der aufgelöste
 * Eintrag. Den Typ prüft der Aufruf danach, solange der Ort reserviert ist.
 */
async function startFolder(
  files: ShellDependencies['files'],
  environment: AbsolutePath,
  folder: EntryPath
): Promise<AbsolutePath | undefined> {
  const found = await files.resolve(environment, folder)
  return found.kind === 'entry' ? found.target : undefined
}

export function routeShell(
  router: AppRouter,
  { platform, terminals, registry, files, scopeOf, worktrees }: ShellDependencies
): Disposable {
  const pending = new WindowPart<ReturnType<typeof shellOpenings>>()
  return router.area(shell, {
    /** Im Wurzelordner der Umgebung des Fensters oder in einem ihrer Ordner; ohne Umgebung keine Shell. */
    open: async ({ shellId, size, folder, connection, retained }, sender): Promise<ShellOpened> => {
      const environment = sender.isDestroyed() ? null : registry.environmentOf(sender)
      if (!environment) return NO_ENVIRONMENT
      const scope = scopeOf(sender)
      if (!scope.alive) return NO_ENVIRONMENT

      const spawn = (cwd: AbsolutePath, takeFolderUse?: PendingOpening['takeFolderUse']): ShellOpened => {
        const running = terminals.openShell(sender, shellId, size, {
          command: platform.shellTerminal(),
          cwd,
          ...(connection !== undefined && { connection }),
          ...(takeFolderUse && { takeFolderUse })
        })
        return { ok: true, ...running }
      }

      // Eine Shell, die schon läuft (etwa nach dem Neuladen, terminal/48), bleibt mit ihrem Ordner; nur eine neue prüft ihn.
      if (terminals.shellsOf(sender).some((kept) => kept.shellId === shellId)) return spawn(environment.path)
      if (retained) return CANCELLED

      return pending.of(scope, shellOpenings).open(shellId, connection, async (isCurrent, attempt) => {
        const current = (): boolean => isCurrent() && scope.alive && !sender.isDestroyed()
        const entry = folder ?? ROOT_ENTRY
        const cwd = entry ? await startFolder(files, environment.path, entry) : environment.path
        if (!current()) return NO_ENVIRONMENT
        if (!cwd) return NO_FOLDER
        const folderUse = worktrees.reserveShellFolder(cwd)
        if (!folderUse) return NO_FOLDER
        attempt.holdFolderUse(folderUse)
        const kind = await files.kind(environment.path, entry)
        if (!current()) return NO_ENVIRONMENT
        return kind === 'folder' ? spawn(cwd, attempt.takeFolderUse) : NO_FOLDER
      })
    },
    kept: (_input, sender) => (sender.isDestroyed() ? [] : terminals.shellsOf(sender)),
    numbered: ({ shellId, number }, sender) => terminals.numberShell(sender, shellId, number),
    rename: ({ shellId, name }, sender) => terminals.renameShell(sender, shellId, name),
    forget: ({ shellId }, sender) => {
      pending.find(scopeOf(sender))?.cancel(shellId)
      terminals.forgetShell(sender, shellId)
    },
    close: ({ shellId }, sender) => {
      pending.find(scopeOf(sender))?.cancel(shellId)
      terminals.closeShell(sender, shellId)
    },
    write: ({ shellId, data, connection }, sender) => terminals.writeShell(sender, shellId, data, connection),
    resize: ({ shellId, size, connection }, sender) => terminals.resizeShell(sender, shellId, size, connection),
    ack: ({ shellId, chars, connection }, sender) => terminals.ackShell(sender, shellId, chars, connection),
    /** Nur Shells dieses Fensters; eine, die nicht offen ist, hat kein Programm (terminal/49). */
    program: async ({ shellId }, sender): Promise<ShellProgram> => {
      const [found] = await terminals.shellPrograms({ owner: sender, shellId })
      return found?.program ?? { running: false }
    }
  })
}
