import type { gitDiscard as German } from '../de/git-discard'

export const gitDiscard: typeof German = {
  button: 'Discard …',
  buttonAll: 'Discard all …',
  titleOne: (name) => `Discard ${name}?`,
  titleMany: (count) => `Discard ${count} changes?`,
  files: 'Files',
  untrackedLabel: 'Untracked',
  untrackedBlocked: 'Selection could not be verified. Select the files again.',
  recovery: (count: number) =>
    (count === 1 ? '1 untracked file' : count + ' untracked files') +
    ' will be moved into a recovery folder in the Git directory.',
  saved: 'Moved to recovery',
  restored: 'Restored from index',
  remaining: 'Check before retrying',
  close: 'Dismiss recovery details',
  copy: 'Copy folder path',
  recover: 'To recover, copy files back to their original paths without overwriting existing files.',
  sessionsLabel: 'Sessions in this folder',
  sessionsNamed: (sentence, names) => `${sentence}: ${names}`,
  unnamedSession: 'Untitled session',
  action: 'Discard',
  running: 'Discarding …',
  outcome: (word) => `Discard: ${word}`
}
