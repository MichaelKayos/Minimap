/** Die Variable eines Worktrees (worktree-management/10); ohne Worktree ohne Wert, also leer. Branch und Basis: `git.ts`. */
import type { TemplateVariable } from './types'

export const worktreeVariables: readonly TemplateVariable[] = [
  {
    id: 'worktree',
    names: { de: 'worktree', en: 'worktree' },
    description: 'worktree',
    context: 'worktree',
    uses: [{ use: 'worktree' }, { use: 'start' }],
    resolve: ({ worktree }) => worktree?.name
  }
]
