/** Anfragen des Bereichs Shell: „Neues Terminal“ (terminal/42) und „Terminal hier öffnen“ (terminal/46). */
import { shell } from '../../../shared/contract/shell'
import { ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import { sameFolder, type PathPlatform } from '../../../shared/path-containment'
import type { ShellOpened } from '../../../shared/terminal'
import type { ShellProgram } from '../../../shared/terminal/shell-program'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { WindowPart, type ScopeOf } from '../../page/connection-scope'
import type { Terminals } from '../../terminal'
import type { GitWorktrees } from '../../ports/git'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { startDirect, type DirectParts } from './start-direct'

export interface ShellDependencies {
  direct?: DirectParts
  platform: Pick<HostPlatform, 'shellTerminal'>
  terminals: Pick<Terminals, 'prepareSession'> &
    Pick<Terminals, 'openShell' | 'close' | 'shellPrograms' | 'shellsOf' | 'numberShell' | 'renameShell'>
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: Pick<EnvironmentFiles, 'resolve' | 'kind'>
  scopeOf: ScopeOf
  /** Die Worktrees der Umgebung, wie Git sie nennt („Im Terminal öffnen“, worktree-management/22). */
  worktrees: Pick<GitWorktrees, 'rootsOf' | 'noteUsed' | 'reserveShellFolder' | 'reserveWorktreeShell'>
  /** Wie das System Pfade vergleicht: Derselbe Worktree in anderer Schreibweise ist derselbe. */
  pathPlatform: PathPlatform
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

/** Ein Direktstart ist kein gebundenes Gespräch. Nur eine neue Verbindung
 * derselben Seite zur eigenen aufbewahrten PTY darf den Puffer übernehmen.
 * Alte Kennungen bleiben auch nach dem Ende der Seite verbraucht. Tippen ohne
 * die aktuelle Verbindung weist der Weg hinein ab (`refusesWithout`, terminal/77). */
function directConnections() {
  const used = new WeakMap<WindowConnection, Set<string>>()
  function bind(page: WindowConnection, connection?: string) {
    if (!connection) return false
    const seen = used.get(page) ?? new Set<string>()
    if (seen.has(connection)) return false
    seen.add(connection)
    used.set(page, seen)
    return true
  }
  return { bind }
}

/**
 * Der Ordner eines Worktrees der Umgebung, in der Schreibweise von Git, wenn
 * `worktree` einer ist (auch in anderer Schreibweise); sonst `undefined`. Ein
 * Ordner darin oder der Hauptordner sind keiner.
 */
function worktreeFolder(
  { worktrees, pathPlatform }: Pick<ShellDependencies, 'worktrees' | 'pathPlatform'>,
  environment: AbsolutePath,
  worktree: string
): string | undefined {
  return worktrees.rootsOf(environment).find((known) => sameFolder(known, worktree, pathPlatform))
}

export function routeShell(router: AppRouter, parts: ShellDependencies): Disposable {
  const { platform, terminals, registry, files, scopeOf, worktrees } = parts
  const direct = directConnections()
  const pending = new WindowPart<ReturnType<typeof shellOpenings>>()
  return router.area(shell, {
    startAgent: (input, sender) => startDirect(parts, sender, input),
    /**
     * Im Wurzelordner der Umgebung des Fensters, in einem ihrer Ordner oder im
     * Ordner eines ihrer Worktrees (`worktree`, absolut); ohne Umgebung keine Shell.
     */
    open: async ({ shellId, size, folder, worktree, connection, retained }, sender): Promise<ShellOpened> => {
      const environment = sender.isClosed() ? null : registry.environmentOf(sender)
      if (!environment) return NO_ENVIRONMENT
      const scope = scopeOf(sender)
      if (!scope.alive) return NO_ENVIRONMENT

      const spawn = (cwd: string, takeFolderUse?: PendingOpening['takeFolderUse']): ShellOpened => {
        const running = terminals.openShell(sender, shellId, size, {
          command: platform.shellTerminal(),
          cwd,
          ...(connection !== undefined && { connection }),
          ...(takeFolderUse && { takeFolderUse })
        })
        return { ok: true, ...running }
      }

      // Eine Shell, die schon läuft (etwa nach dem Neuladen, terminal/48), bleibt mit ihrem Ordner; nur eine neue prüft ihn.
      const kept = terminals.shellsOf(sender).find((item) => item.shellId === shellId)
      if (shellId.startsWith('agent-')) {
        if (!kept?.agent || !direct.bind(sender, connection)) return CANCELLED
        return spawn(environment.path)
      }
      if (kept) return spawn(environment.path)
      if (retained) return CANCELLED

      return pending.of(scope, shellOpenings).open(shellId, connection, async (isCurrent, attempt) => {
        const current = (): boolean => isCurrent() && scope.alive && !sender.isClosed()
        if (worktree !== undefined) {
          // Im Worktree (worktree-management/22): in der Schreibweise von Git, reserviert am kanonischen Ordner.
          const cwd = worktreeFolder(parts, environment.path, worktree)
          if (!cwd) return NO_FOLDER
          const folderUse = await worktrees.reserveWorktreeShell(cwd)
          if (!folderUse) return NO_FOLDER
          attempt.holdFolderUse(folderUse)
          if (!current()) return NO_ENVIRONMENT
          // Er ist nicht mehr der halbe aus diesem Lauf, `--force` nähme ihre Arbeit mit (Q42).
          worktrees.noteUsed(environment.path, cwd)
          return spawn(cwd, attempt.takeFolderUse)
        }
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
    kept: (_input, sender) => (sender.isClosed() ? [] : terminals.shellsOf(sender)),
    numbered: ({ shellId, number }, sender) => terminals.numberShell(sender, shellId, number),
    rename: ({ shellId, name }, sender) => terminals.renameShell(sender, shellId, name),
    // Auch vor der Kennung: Ein ausstehendes Öffnen bricht ab, eine offene endet, eine beendete fällt heraus.
    forget: ({ shellId }, sender) => {
      pending.find(scopeOf(sender))?.cancel(shellId)
      terminals.close({ kind: 'shell', shellId }, sender)
    },
    /** Nur Shells dieses Fensters; eine, die nicht offen ist, hat kein Programm (terminal/49). */
    program: async ({ shellId }, sender): Promise<ShellProgram> => {
      const [found] = await terminals.shellPrograms({ owner: sender, shellId })
      return found?.program ?? { running: false }
    }
  })
}
