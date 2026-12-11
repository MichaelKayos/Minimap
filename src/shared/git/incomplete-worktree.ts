/**
 * Den halb angelegten Worktree verwerfen (worktree-management/17, Q42): mit
 * `git worktree remove --force` und `branch -D`, aber nur, wenn alle drei
 * Bedingungen frisch gelten. Reine Entscheidung; Fälle in
 * `fixtures/git/incomplete-worktree.json`. Auch für das Abbrechen des
 * Anlegens (worktree-management/19).
 */

/**
 * Warum Minimap ihn nicht verwirft: `unknown` Git führt ihn nicht (mehr),
 * `not-incomplete` nicht in diesem Lauf von Minimap selbst halb angelegt,
 * `ahead` sein Branch hat eigene Commits, `git` Git antwortete nicht,
 * `remove-refused` und `timeout` beim Entfernen, `branch-kept` der Ordner ist
 * weg, der Branch blieb.
 */
export const DISCARD_INCOMPLETE_REASONS = [
  'unknown',
  'not-incomplete',
  'ahead',
  'git',
  'remove-refused',
  'timeout',
  'branch-kept'
] as const
export type DiscardIncompleteReason = (typeof DISCARD_INCOMPLETE_REASONS)[number]

/** Was die Entscheidung frisch braucht. `ahead`: Commits des Branches seit der Basis, `undefined` unlesbar. */
export interface DiscardFacts {
  /** In diesem Lauf von Minimap angelegt und als unvollständig erkannt. */
  halfCreated: boolean
  /** Als eigener Worktree gemerkt, mit Branch und Basis. */
  own: boolean
  ahead: number | undefined
}

/** Der Grund, ihn nicht zu verwerfen; ohne Grund darf `--force` laufen. */
export function discardRefusal({ halfCreated, own, ahead }: DiscardFacts): DiscardIncompleteReason | undefined {
  if (!halfCreated || !own) return 'not-incomplete'
  if (ahead === undefined) return 'git'
  return ahead > 0 ? 'ahead' : undefined
}
