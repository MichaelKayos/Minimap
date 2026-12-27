/**
 * Warum ein Worktree nicht entfernt wurde, gleich in „Aufräumen“, „Worktree
 * entfernen …“ (Abschnitt `sidebar`) und beim Verwerfen eines halb angelegten
 * Worktrees (Abschnitt `start`, worktree-management/17, 18). Kein eigener Abschnitt.
 */
export const removalFailed = {
  unknown: 'Git kennt diesen Worktree nicht mehr.',
  git: 'Git hat nicht geantwortet. Nichts wurde entfernt.',
  'pr-protected':
    'Arbeitsstand, Pull Request oder ungesicherte PR-Datei. Bitte vor dem Entfernen die Zuordnung und die Sicherung prüfen.',
  'remove-refused': 'Git hat das Entfernen verweigert. Der Worktree bleibt.',
  timeout: 'Das Entfernen wurde nach zu langer Zeit abgebrochen. Der Ordner kann zum Teil gelöscht sein.'
}

export const branchKept = 'Der Worktree ist entfernt, der Branch blieb.'
