/** Was der PR-Dienst aus dem Zusammenbau braucht, und der Stand eines Projekts, wie ihn ein Vorgang liest. */
import type { AbsolutePath } from '../../shared/brands'
import type { PrSnapshot, PullRequest } from '../../shared/pull-requests'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Git } from '../ports/git'
import type { PersonalGit } from '../ports/personal-git'
import type { BranchTip, PullRequestGit } from '../ports/pull-request-git'
import type { PullRequestProfile } from '../ports/pull-request-profile'
import type { WorkflowProfile } from '../ports/workflow-profile'
import type { WorkContexts } from '../work-contexts'
import type { Catalog } from './files'
import type { ProjectState } from './state'

export interface PrParts {
  packageTickets?: (root: AbsolutePath, target: AbsolutePath, id: string) => Promise<Map<string, string> | undefined>
  git: Git
  files: EnvironmentFiles
  prProfile: PullRequestProfile
  workflows: WorkflowProfile
  workContexts: Pick<WorkContexts, 'projectId' | 'as' | 'assign' | 'assignments'>
  ports: { pullRequestGit: PullRequestGit; prPersonalGit?: PersonalGit | undefined }
}

export interface Workspace {
  root: AbsolutePath
  project: string
  catalog: Catalog
  state: ProjectState
  view: PrSnapshot
  /** Branches, zu denen kein offener Pull Request bekannt ist. */
  unassigned: BranchTip[]
}

/** Weder gemergt noch geschlossen. */
export const open = (p: PullRequest): boolean => !p.merged && !p.closed
