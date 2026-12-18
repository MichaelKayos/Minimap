import type { AbsolutePath } from '../../shared/brands'
import type { Session } from '../../shared/session'
import type { IndependentState } from '../../shared/workflow/independent-review'
import type { InboxCoordinator, InboxReadModel } from '../agent-inbox'
import type { Worktrees } from '../git'
import type { AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { GitCli } from '../ports/git-cli'
import type { WindowRegistry } from '../ports/window-registry'
import type { Board } from './board'

export type ReviewTrees = Pick<Worktrees, 'details' | 'viewsOf' | 'reviewDiff' | 'reviewText'>
export interface ReturnSources {
  git?: Pick<GitCli, 'changedFiles' | 'isMerged'>
  trees: ReviewTrees
  sessions: (root: AbsolutePath) => Promise<Session[]>
  inbox: Pick<InboxReadModel, 'current'>
}

/** Was Rückgabe, schnelle Abnahme und Übernahme der Prüfung brauchen. Die Routen des Boards reichen ihre Teile durch. */
export interface ReviewParts {
  returnSources?: ReturnSources
  reviewBusy?: (root: AbsolutePath, path: string) => boolean | Promise<boolean>
  automaticReview?: { read(root: AbsolutePath, path: string): Promise<IndependentState> } | undefined
  inboxCoordinator?: Pick<InboxCoordinator, 'reviewRoot'> | undefined
  files: EnvironmentFiles
  board: Pick<Board, 'state'>
  appData: AppData
  registry: Pick<WindowRegistry, 'environmentOf'>
}
