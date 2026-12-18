/** Englische Texte der Git-Leiste und ihrer Aktionen. */
import { gitActions } from './git-actions'
import { gitBar } from './git-bar'
import { gitBranches } from './git-branches'
import { gitCommit } from './git-commit'
import { gitCommitSuggest } from './git-commit-suggest'
import { gitConflicts } from './git-conflicts'
import { gitDiscard } from './git-discard'
import { gitStashes } from './git-stashes'
import { gitSync } from './git-sync'

export const gitEn = {
  gitBar,
  gitActions,
  gitCommit,
  gitStashes,
  gitDiscard,
  gitSync,
  gitCommitSuggest,
  gitConflicts,
  gitBranches
}
