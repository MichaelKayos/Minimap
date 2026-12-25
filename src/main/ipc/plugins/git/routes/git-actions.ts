/** Anfragen der schreibenden Aktionen der Git-Leiste (ADR 0022, git-integration/04). */
import type { PromptTextOf } from '../../../../../shared/prompts/text-of'
import type { AbsolutePath } from '../../../../../shared/brands'
import { gitActions } from '../../../../../shared/contract/git-actions'
import { needsSessionGuard } from '../../../../../shared/git/git-actions'
import { sessionsInMainFolder } from '../../../../../shared/git/main-folder-sessions'
import { sameFolder, type PathPlatform } from '../../../../../shared/path-containment'
import {
  createCommitSuggest,
  createGitActions,
  inspectRepository,
  type GitAuthorization,
  type GitCheckoutWatch
} from '../../../../git'
import { windowQuestions } from '../../../../page/window-question'
import { publish } from '../../../../page/publish'
import { WindowPart, type ScopeOf } from '../../../../page/connection-scope'
import type { Disposable } from '../../../../ports/disposable'
import type { GitCli } from '../../../../ports/git-cli'
import type { GitFiles } from '../../../../ports/git-files'
import type { HostPlatform } from '../../../../ports/host-platform'
import type { UnattendedAccount } from '../../../../ports/unattended-account'
import type { CliCalls } from '../../../../ports/agent-cli'
import type { WindowConnection } from '../../../../ports/connection'
import type { PtyPort } from '../../../../ports/pty'
import type { WindowRegistry } from '../../../../ports/window-registry'
import type { Sessions } from '../../../../sessions'
import type { AppRouter } from '../../../sender'

export interface GitActionsRouteParts {
  authorize?: (...args: [...Parameters<GitAuthorization>, WindowConnection]) => ReturnType<GitAuthorization>
  gitCli: GitCli
  gitFiles: GitFiles
  pty: Pick<PtyPort, 'spawn'>
  platform: Pick<HostPlatform, 'gitTerminal' | 'gitSupport'>
  /** Der Startdienst für den Commit-Vorschlag (`claude.commit-suggestion`, cli-aufrufe/03). */
  claudeCalls: Pick<CliCalls, 'pipes' | 'start' | 'forAccount'>
  /** Der Vorschlag läuft im Standardkonto des Ordners und nie in einem anderen (mehrere-konten/08). */
  unattendedAccount: Pick<UnattendedAccount, 'of' | 'stopIn'>
  pathPlatform: PathPlatform
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  scopeOf: ScopeOf
  checkouts: Pick<GitCheckoutWatch, 'refreshGitCheckout'>
  sessions: Pick<Sessions, 'environmentSessions'>
  /** Die Prompttexte für den Commit-Vorschlag (cli-aufrufe/22). */
  promptText: PromptTextOf
}

export function routeGitActions(
  router: AppRouter,
  {
    gitCli,
    gitFiles,
    pty,
    platform,
    claudeCalls,
    unattendedAccount,
    pathPlatform,
    registry,
    scopeOf,
    checkouts,
    sessions,
    authorize,
    promptText
  }: GitActionsRouteParts
): Disposable {
  /** Nach einer Aktion: jedes Fenster mit diesem Ordner liest den Zustand des Checkouts gleich neu. */
  const refresh = (folder: AbsolutePath): void => {
    for (const { environment, page } of registry.environmentPages())
      if (sameFolder(environment.path, folder, pathPlatform)) checkouts.refreshGitCheckout(page, scopeOf)
  }
  const actions = createGitActions({
    cli: gitCli,
    files: gitFiles,
    visible: { pty, gitTerminal: () => platform.gitTerminal() },
    refresh,
    platform: pathPlatform
  })
  const suggest = createCommitSuggest({
    cli: gitCli,
    files: gitFiles,
    calls(folder) {
      const account = unattendedAccount.of(folder)
      const off = account && unattendedAccount.stopIn(folder, account)
      if (off) return { reason: off }
      return account && (claudeCalls.forAccount?.(account) ?? claudeCalls)
    },
    promptText,
    platform: pathPlatform
  })
  const pageCleanups = new WindowPart<Disposable>()
  /** Bricht laufende Aktionen und Vorschläge dieses Fensters ab, sobald es schließt oder neu lädt. */
  const trackPage = (sender: WindowConnection): void => {
    pageCleanups.of(scopeOf(sender), () => ({
      dispose() {
        actions.cancelPage(sender.pageId)
        suggest.cancelPage(sender.pageId)
      }
    }))
  }
  const questions = windowQuestions(false)
  const pending = new Map<string, () => void>()
  const route = router.area(gitActions, {
    answer: ({ requestId, confirmed }, sender) => questions.answer(requestId, confirmed, sender),
    requirement: async ({ refresh }, sender) => {
      const installation = (await platform.gitSupport?.check(refresh)) ?? {
        state: 'unusable' as const,
        file: null,
        version: null
      }
      return inspectRepository(installation, registry.environmentOf(sender)?.path, gitFiles, gitCli, pathPlatform)
    },
    discardPreview: (selection, sender) => {
      const folder = registry.environmentOf(sender)?.path
      return folder ? actions.previewDiscard(folder, selection) : null
    },
    run: async ({ requestId, action }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'missing' }
      if (!authorize && needsSessionGuard(action.kind)) return { ok: false, reason: 'refused' }
      trackPage(sender)
      const scope = scopeOf(sender)
      return actions.run(environment.path, action, {
        page: sender.pageId,
        publishing: (force) => publish(sender, gitActions.publishing, { requestId, force }),
        confirm: (question) => {
          const key = sender.pageId + ':' + requestId
          return questions
            .ask(sender, scopeOf, (id) => {
              pending.set(key, () => questions.answer(id, false, sender))
              publish(sender, gitActions.question, { requestId: id, ...question })
            })
            .finally(() => pending.delete(key))
        },
        current: () => scope.alive && registry.environmentOf(sender)?.path === environment.path,
        ...(authorize && { authorize: (...args: Parameters<GitAuthorization>) => authorize(...args, sender) }),
        requestId,
        output: (data) => publish(sender, gitActions.output, { requestId, data }),
        prompt: () => publish(sender, gitActions.prompt, { requestId })
      })
    },
    input: ({ requestId, data }, sender) => actions.input(sender.pageId, requestId, data),
    resize: ({ requestId, cols, rows }, sender) => actions.resize(sender.pageId, requestId, cols, rows),
    cancel: async ({ requestId }, sender) => {
      actions.cancel(sender.pageId, requestId)
      pending.get(sender.pageId + ':' + requestId)?.()
    },
    sessionsInFolder: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return null
      const current = await sessions.environmentSessions(environment.path, { fresh: true }).catch(() => undefined)
      // Nur die ergänzende Liste ist entbehrlich. Der Schreiber muss im Main
      // weiterhin die vollständige, aktuelle Reservierung erhalten.
      if (!current) return 'preview-unavailable'
      if (current.some((item) => !item.worktree && !item.location && item.status !== 'ended')) return null
      return sessionsInMainFolder(current)
    },
    suggestCommit: async ({ requestId }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'no-repo' }
      trackPage(sender)
      return suggest.suggest(environment.path, sender.pageId, requestId)
    },
    cancelSuggest: async ({ requestId }, sender) => suggest.cancel(sender.pageId, requestId)
  })
  return {
    dispose() {
      route.dispose()
      actions.dispose()
      for (const cancel of pending.values()) cancel()
      suggest.dispose()
    }
  }
}
