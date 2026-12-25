import type { GitSyncMessages } from '../de/git-sync'

export const gitSync: GitSyncMessages = {
  fetch: 'Fetch',
  pull: 'Pull',
  push: 'Push',
  through: {
    title: 'Push through this commit?',
    action: 'Push through here',
    body: (hash, target) =>
      `Push ${hash} and its missing ancestors to ${target}. Later commits stay local. No force push.`
  },
  pullCount: (count) => (count > 0 ? `Pull (${count})` : 'Pull'),
  pushCount: (count) => (count > 0 ? `Push (${count})` : 'Push'),
  pushUpstream: 'Push (set upstream)',
  cancel: 'Cancel',
  dismiss: 'Dismiss notice',
  fetchedStand: (when) => `Fetched: ${when}`,
  neverFetched: 'never fetched',
  justNow: 'just now',
  terminalLabel: 'Git terminal',
  commitKept: 'Commit kept',
  changed: {
    title: 'Reviewed the changed commit?',
    body: (commit, target) => commit + ' differs from the original selection.\nPush to ' + target + '?',
    action: 'Push'
  },
  force: {
    title: 'Push rejected',
    body: (target, source, expected) =>
      target +
      '\nReplace remote tip ' +
      expected +
      ' with ' +
      source +
      '? Commits not included will lose their branch reference.',
    action: 'Force Push'
  },
  targetPicker: {
    title: 'Choose push destination',
    body: (branch: string) => 'Select one destination for ' + branch + '. Only this branch will be updated.',
    label: 'Destination',
    action: 'Push'
  },
  chooseTarget: 'Push · Choose destination …',
  remotePicker: {
    title: 'Choose remote for push',
    body: (branch) => `No upstream is set for “${branch}” yet. Which remote should it push to?`,
    label: 'Remote',
    action: 'Push'
  }
}
