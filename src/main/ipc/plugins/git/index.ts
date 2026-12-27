import type { CoreFields } from '../core-fields'
/**
 * Haupt-Teil der festen Kern-Erweiterung Git (architecture/130, Plan E3): Er meldet die Bereiche `git`,
 * `gitActions` und `gitBar` mit den alten Kanälen an und besitzt die Wächter von Branch und Checkout je Fenster
 * (`provides`, beim ersten Gebrauch, erweiterungen/19; sie enden mit ihm), und meldet aus ihnen die Ereignisse `git.*` (`./events.ts`, architecture/131). Was Worktrees hält, mit einer laufenden Vorbereitung (`worktreeHolds`), baut
 * `routeAll` einmal für sie und die Erweiterung Worktrees: Eine Erweiterung importiert keine andere, auch nicht für
 * den Typ ihres Dienstes. `GitCli` und `GitFiles` bleiben Ports des Kerns; Anlegen und Vorbereiten von Worktrees für
 * Sessions und Autopilot bleiben bei ihren Besitzern im Zusammenbau.
 */
import { pathPlatformFor } from '../../../../shared/path-containment'
import { createBranchWatch, createCheckoutWatch } from '../../../git'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { DialogHost } from '../../../ports/host-dialog'
import type { ShellHost } from '../../../ports/host-shell'
import type { HostPlatform } from '../../../ports/host-platform'
import type { NativeFolders } from '../../../ports/native-folders'
import type { StopDependencies } from '../../../quit'
import type { Sessions } from '../../../sessions'
import type { Prompts } from '../../../prompts'
import { routeGit, type WorktreeRouteParts } from './routes/git'
import { routeGitBarAreas, type GitBarRouteParts } from './routes/git-bar-routes'
import { gitWriterAuthorization } from './routes/git-writer'
import type { WorktreeHoldChecks } from '../../routes/worktree-holds'
import type { CoreContext } from '../core-context'
import { gitWithContract } from '../../../../shared/plugins/git/contract'
import { defineMainPlugin } from '../define'
import { createGitEvents } from './events'
import type { GitInternals } from './service'
import { followLinkedCheckouts } from './worktree-checkouts'

/** Was der Teil aus dem Zusammenbau braucht (`core`); `routeAll` prüft beim Übersetzen, dass es da ist. */
interface GitCore {
  pty: GitBarRouteParts['pty']
  platform: GitBarRouteParts['platform'] & Pick<HostPlatform, 'id'>
  registry: GitBarRouteParts['registry'] & Parameters<typeof routeGit>[3]
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  reviewProfile: WorktreeRouteParts['reviewProfile']
  /** Darf eine Vorbereitung Befehle aus dem Repo ausführen (Q34); `routeAll` gibt die Richtlinie der Anbieter. */
  setupAllowed: NonNullable<WorktreeRouteParts['setupAllowed']>
  previews: WorktreeRouteParts['previews']
  system: { shell: Pick<ShellHost, 'openPath'>; dialog: Pick<DialogHost, 'message'> }
  list: Pick<Sessions, 'environmentSessions'>
  terminals: WorktreeRouteParts['terminals']
  sessions: { stop: StopDependencies }
  nativeSessions: Pick<NativeFolders, 'claimWriter'>
  /** „Vorbereiten“ und was Worktrees hält, geteilt mit der Erweiterung Worktrees: eine Instanz je `routeAll`. */
  worktreeHolds: WorktreeHoldChecks
  /** Der Startdienst über `claude` für den Commit-Vorschlag (cli-aufrufe/03). */
  claudeCalls: GitBarRouteParts['claudeCalls']
  unattendedAccount: GitBarRouteParts['unattendedAccount']
  /** Die Prompttexte in der Sprache der App (cli-aufrufe/22). */
  prompts: Pick<Prompts, 'filled'>
}

export function bindGit(internals: GitInternals) {
  return defineMainPlugin(gitWithContract, {
    fields: {
      pty: true,
      platform: true,
      registry: true,
      scopes: { scopeOf: true },
      reviewProfile: true,
      setupAllowed: true,
      previews: true,
      system: { shell: { openPath: true }, dialog: { message: true } },
      list: { environmentSessions: true },
      terminals: true,
      sessions: { stop: true },
      nativeSessions: { claimWriter: true },
      worktreeHolds: true,
      claudeCalls: true,
      unattendedAccount: { of: true, stopIn: true },
      prompts: { filled: true }
    } satisfies CoreFields<GitCore>,
    // Die Wächter von Branch und Checkout je Fenster: einmal je Start, sie enden mit der Erweiterung. Was sie und der
    // Beobachter der Worktrees sehen, meldet sie als `git.*` (architecture/131).
    provides: (scope: CoreContext<GitCore, Record<never, never>, typeof gitWithContract>) => {
      const events = scope.own(createGitEvents(scope))
      scope.own(followLinkedCheckouts(internals.worktrees, internals.files, events))
      const checkouts = scope.own(createCheckoutWatch(events))
      return { checkouts, branches: scope.own(createBranchWatch(checkouts)) }
    },
    routes: (router, { core: parts }, { provided }) => {
      const { files: gitFiles, cli: gitCli, worktrees, setupApprovals } = internals
      const { registry, system } = parts
      const { scopeOf } = parts.scopes
      const pathPlatform = pathPlatformFor(parts.platform.id)
      const { gitActions, gitBar } = routeGitBarAreas(router, {
        authorize: gitWriterAuthorization(parts.nativeSessions, system.dialog, gitCli),
        gitCli,
        gitFiles,
        pty: parts.pty,
        platform: parts.platform,
        pathPlatform,
        registry,
        scopeOf,
        checkouts: provided.checkouts,
        sessions: parts.list,
        claudeCalls: parts.claudeCalls,
        unattendedAccount: parts.unattendedAccount,
        promptText: (id) => parts.prompts.filled(id)
      })
      return {
        git: routeGit(router, gitFiles, gitCli, registry, scopeOf, provided.branches, provided.checkouts, {
          reviewProfile: parts.reviewProfile,
          worktrees,
          platform: pathPlatform,
          shell: system.shell,
          sessions: parts.list,
          terminals: parts.terminals,
          stop: parts.sessions.stop,
          holds: parts.worktreeHolds,
          approvals: setupApprovals,
          setupAllowed: parts.setupAllowed,
          previews: parts.previews
        }),
        gitActions,
        gitBar
      }
    }
  })
}

export type GitMain = ReturnType<typeof bindGit>
