/**
 * Branch und Basis (cli-aufrufe/36, Q12): im Worktree die des Worktrees, wie
 * bisher; sonst liest der Hauptprozess sie beim Start im Startordner über den
 * Git-Port (`main/sessions/branch-and-base.ts`). Ohne Repository ohne Wert, also leer.
 */
import type { TemplateVariable } from './types'

export const gitVariables: readonly TemplateVariable[] = [
  {
    id: 'branch',
    names: { de: 'branch', en: 'branch' },
    description: 'branch',
    context: 'git',
    uses: [{ use: 'worktree' }, { use: 'start' }, { use: 'cli' }],
    resolve: ({ worktree, git }) => worktree?.branch ?? git?.branch
  },
  {
    id: 'base',
    names: { de: 'base', en: 'base' },
    description: 'base',
    context: 'git',
    uses: [{ use: 'worktree' }, { use: 'start' }, { use: 'cli' }],
    // Im Worktree seine Basis, sonst der Hauptzweig (`origin/HEAD`, `main`, `master`).
    resolve: ({ worktree, git }) => worktree?.base ?? git?.base
  }
]
