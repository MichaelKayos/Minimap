import type { GitActionOutcome, GitActionReason } from '../../shared/git/git-actions'
import type { GitCli, GitRun } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import type { VisibleGitEnd } from './visible-git'
import type { Resources } from './action-resources'

export interface PanelQuestion {
  title: string
  body: string
  action: string
}

/** Ein manueller Auftrag behält Seite, Ressourcen und Abbruch über alle Teilschritte. */
export interface PanelRun {
  cli: GitCli
  files: GitFiles
  target: Resources
  current(): boolean
  uncertain(): void
  pendingReview: Map<string, Set<string>>
  validate(): Promise<boolean>
  confirm(question: PanelQuestion): Promise<boolean>
  launch(
    args: string[],
    verify: () => Promise<boolean>,
    options?: { indexFile?: string; publishing?: boolean }
  ): Promise<VisibleGitEnd>
}

export const failure = (reason: GitActionReason, gitMessage?: string): GitActionOutcome =>
  gitMessage ? { ok: false, reason, gitMessage } : { ok: false, reason }

export function output(result: GitRun) {
  return 'reason' in result || result.exitCode !== 0 || result.stdout.includes('\ufffd') ? undefined : result.stdout
}

export function readHead(status: string | undefined) {
  if (!status) return
  const [oid, ref] = ['# branch.oid ', '# branch.head '].map((prefix) =>
    status
      .split('\0')
      .find((r) => r.startsWith(prefix))
      ?.slice(prefix.length)
  )
  return oid && ref ? { head: oid, branch: ref } : undefined
}
