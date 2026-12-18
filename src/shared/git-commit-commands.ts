/**
 * Der Pfeil neben „Commit (n)“ im Commit-Feld der Git-Leiste
 * (git-integration/05, I10, I17) als Teil des Registers (`commands.ts`):
 * Commit, „Commit & Push“ und Amend. Mod+Enter in der Nachricht committet.
 */
import type { Group } from './command-types'

/** Was das Menü über das Commit-Feld weiß (`canCommit` in `git-bar/commit-rules.ts`). */
interface GitCommitMenuState {
  canCommit: boolean
  canAmend: boolean
}

export const gitCommitMenuCommands = {
  'git-commit': {
    title: (m) => m.gitCommit.menu.commit,
    keys: 'Mod+Enter',
    scope: 'git-commit-message',
    enabled: (s) => s.canCommit,
    section: 'commit'
  },
  'git-commit-push': {
    title: (m) => m.gitCommit.menu.commitPush,
    enabled: (s) => s.canCommit,
    section: 'commit'
  },
  'git-amend': {
    title: (m) => m.gitCommit.menu.amend,
    enabled: (s) => s.canAmend,
    section: 'amend'
  }
} as const satisfies Group<string, GitCommitMenuState>

export type GitCommitMenuCommandId = keyof typeof gitCommitMenuCommands
