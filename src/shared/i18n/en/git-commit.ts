import type { gitCommit as German } from '../de/git-commit'

export const gitCommit: typeof German = {
  stage: 'Stage',
  unstage: 'Unstage',
  stageAll: 'Stage all',
  unstageAll: 'Unstage all',
  field: 'Commit',
  message: 'Message',
  messageLabel: 'Commit message',
  commit: (staged) => (staged > 0 ? `Commit (${staged})` : 'Commit'),
  more: 'More commit actions',
  menu: {
    commit: 'Commit',
    commitPush: 'Commit & Push',
    amend: 'Amend last commit'
  },
  steps: {
    stage: 'Stage',
    unstage: 'Unstage',
    commit: 'Commit',
    amend: 'Amend',
    push: 'Push after commit'
  },
  failure: (step, reason) => `${step}: ${reason}`,
  refused: 'The selection or target changed. Review it again.',
  unavailable: 'No verified selection. Review the current state.',
  pushFailed: (reason) => 'Commit kept · ' + reason,
  amendWarning: {
    title: 'Amend last commit?',
    body: (branch, head) =>
      branch +
      ' · ' +
      head +
      '\nThis commit is published or its publication status is unknown. A later push may require Force Push.',
    action: 'Amend commit'
  }
}
