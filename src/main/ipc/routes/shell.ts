/** Anfragen des Bereichs Shell: „Neues Terminal“ (terminal/42) und „Terminal hier öffnen“ (terminal/46). */
import { shell } from '../../../shared/contract/shell'
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import { sameFolder, type PathPlatform } from '../../../shared/path-containment'
import type { ShellOpened } from '../../../shared/terminal'
import type { ShellProgram } from '../../../shared/terminal/shell-program'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ScopeOf } from '../../page/window-scope'
import type { Terminals } from '../../terminal'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { Worktrees } from '../../git'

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
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: Pick<EnvironmentFiles, 'resolve' | 'kind'>
  scopeOf: ScopeOf
  /** Die Worktrees der Umgebung, wie Git sie nennt („Im Terminal öffnen“, worktree-management/22). */
  worktrees: Pick<Worktrees, 'rootsOf' | 'noteUsed'>
  /** Wie das System Pfade vergleicht: Derselbe Worktree in anderer Schreibweise ist derselbe. */
  pathPlatform: PathPlatform
}

/**
 * Der Startordner: ohne Angabe die Wurzel der Umgebung, sonst der Ordner aus
 * der Oberfläche, nur wenn er ein Ordner in der Umgebung ist (auch über einen
 * Verweis nach drinnen), mit seinem aufgelösten Pfad. Sonst `undefined`.
 */
async function startFolder(
  files: ShellDependencies['files'],
  environment: AbsolutePath,
  folder: EntryPath | undefined
): Promise<AbsolutePath | undefined> {
  if (!folder) return environment
  const found = await files.resolve(environment, folder)
  if (found.kind !== 'entry') return undefined
  return (await files.kind(environment, folder)) === 'folder' ? found.target : undefined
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

export function routeShell(
  router: AppRouter,
  { platform, terminals, registry, files, scopeOf, ...worktreeParts }: ShellDependencies
): Disposable {
  /** Der gewünschte Startordner einer neuen Shell: ein Worktree oder ein Ordner der Umgebung. */
  const requestedFolder = async (
    environment: AbsolutePath,
    folder: EntryPath | undefined,
    worktree: string | undefined
  ): Promise<string | undefined> =>
    worktree === undefined
      ? startFolder(files, environment, folder)
      : worktreeFolder(worktreeParts, environment, worktree)

  return router.area(shell, {
    /**
     * Im Wurzelordner der Umgebung des Fensters, in einem ihrer Ordner oder im
     * Ordner eines ihrer Worktrees (`worktree`, absolut); ohne Umgebung keine Shell.
     */
    open: async ({ shellId, size, folder, worktree }, sender): Promise<ShellOpened> => {
      const environment = sender.isDestroyed() ? null : registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'no-environment' }
      // Eine Shell, die schon läuft (etwa nach dem Neuladen, terminal/48), bleibt mit ihrem Ordner; nur eine neue prüft ihn.
      const known = terminals.shellsOf(sender).some((kept) => kept.shellId === shellId)
      // Vor dem Warten festgehalten: Lädt die Seite inzwischen neu, startet für sie keine Shell (src/main/terminal/CLAUDE.md).
      const scope = scopeOf(sender)
      const cwd = known ? environment.path : await requestedFolder(environment.path, folder, worktree)
      if (!scope.alive || sender.isDestroyed()) return { ok: false, reason: 'no-environment' }
      if (!cwd) return { ok: false, reason: 'no-folder' }
      // Eine Shell im Worktree: Er ist nicht mehr der halbe aus diesem Lauf, `--force` nähme ihre Arbeit mit (Q42).
      if (worktree !== undefined && !known) worktreeParts.worktrees.noteUsed(environment.path, cwd)
      const running = terminals.openShell(sender, shellId, size, { command: platform.shellTerminal(), cwd })
      return { ok: true, ...running }
    },
    kept: (_input, sender) => (sender.isDestroyed() ? [] : terminals.shellsOf(sender)),
    numbered: ({ shellId, number }, sender) => terminals.numberShell(sender, shellId, number),
    rename: ({ shellId, name }, sender) => terminals.renameShell(sender, shellId, name),
    forget: ({ shellId }, sender) => terminals.forgetShell(sender, shellId),
    close: ({ shellId }, sender) => terminals.closeShell(sender, shellId),
    write: ({ shellId, data }, sender) => terminals.writeShell(sender, shellId, data),
    resize: ({ shellId, size }, sender) => terminals.resizeShell(sender, shellId, size),
    ack: ({ shellId, chars }, sender) => terminals.ackShell(sender, shellId, chars),
    /** Nur Shells dieses Fensters; eine, die nicht offen ist, hat kein Programm (terminal/49). */
    program: async ({ shellId }, sender): Promise<ShellProgram> => {
      const [found] = await terminals.shellPrograms({ owner: sender, shellId })
      return found?.program ?? { running: false }
    }
  })
}
