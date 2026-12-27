/**
 * Welche Pfade Minimap an einen schreibenden Git-Befehl gibt (ADR 0022):
 * relativ zum Hauptordner, mit `/`, wie `git status` sie nennt, und nie aus
 * ihm heraus. Dazu, ob ein Git-Ordner zu einem Worktree gehört (I12). Reine
 * Funktionen; Fälle in `fixtures/git/repo-path.json`.
 */

/** Darf `path` als Datei an `add`, `restore` oder `clean` gehen (nach `--` und mit `--literal-pathspecs`)? */
export function isSafeRepoPath(path: string): boolean {
  if (path === '' || path.length > 4096) return false
  // Absolut (`/x`, `C:/x`, `\\server`), Steuerzeichen und Trenner von Windows: nie.
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path) || path.includes('\\')) return false
  if ([...path].some((char) => char < ' ' || char === '\u007f')) return false
  return path.split('/').every((part) => part !== '' && part !== '.' && part !== '..')
}

/**
 * Gehört der Git-Ordner zu einem verknüpften Worktree? Dessen `.git` ist eine
 * Datei mit `gitdir: <repo>/.git/worktrees/<name>`; ein Submodul zeigt auf
 * `.git/modules/<name>` und zählt nicht.
 */
export function isWorktreeGitDir(gitDir: string): boolean {
  const parts = gitDir.split(/[\\/]+/).filter((part) => part !== '')
  return parts.length >= 2 && parts[parts.length - 2] === 'worktrees'
}
