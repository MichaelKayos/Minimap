import type { gitRevision as German } from '../de/git-revision'
export const gitRevision: typeof German = {
  admin: {
    addRemote: 'Add remote',
    renameRemote: 'Rename remote',
    setRemote: 'Change remote URL',
    removeRemote: 'Remove remote',
    deleteTag: 'Delete local tag',
    publishTag: 'Publish tag',
    warning: 'Changes local configuration or references. Removing a remote also removes its tracking branches.'
  },
  rewrite: {
    title: 'Rewrite local history?',
    start: 'Start rebase',
    warning: 'Commit IDs will change. Dropped commits leave the branch. Other working trees stay unchanged.',
    split: 'Split commit',
    splitHint: 'Reset the index to the parent commit. Changes remain in the working tree.',
    part: 'Commit staged part'
  },
  revision: {
    branch: 'Create branch',
    tag: 'Create tag',
    rename: 'Rename branch',
    'stash-files': 'Stash selection',
    'cherry-pick': 'Cherry-pick',
    revert: 'Revert commit',
    merge: 'Merge',
    rebase: 'Rebase',
    soft: 'Reset · Soft',
    mixed: 'Reset · Mixed',
    continue: 'Continue',
    abort: 'Abort',
    skip: 'Skip',
    done: 'Completed',
    command: 'Local Git action',
    name: 'New name',
    clean: 'This action needs a checked-out branch and a clean working tree.',
    hints: {
      branch: 'Creates the branch without checking it out.',
      tag: 'Creates an unsigned local tag.',
      rename: 'Renames the checked-out branch.',
      'stash-files': 'Stores the selected changes in a stash and removes them from the working tree.',
      'cherry-pick': 'Applies this change as a new commit. Git pauses on conflicts.',
      revert: 'Creates a commit that reverses this change.',
      merge: 'Merges the selected commit into the checked-out branch. Conflicts are possible.',
      rebase: 'Replays commits onto this base and changes commit IDs. Avoid rewriting shared history.',
      soft: 'Moves the branch. Keeps the index and working files. Check for published commits first.',
      mixed: 'Moves the branch and replaces the index. Keeps working files. Check for published commits first.',
      resume: 'Abort or skip can discard changes and conflict resolutions. Continue uses the staged resolution.'
    }
  }
}
