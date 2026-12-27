import type { CommitSuggestReason } from '../../git/commit-suggest'

/** Commit-Nachricht von Claude in der Git-Leiste (git-integration/07, I10). */
export const gitCommitSuggest = {
  suggest: 'Nachricht vorschlagen',
  cancel: 'Abbrechen',
  cancelLabel: 'Vorschlag abbrechen',
  suggesting: 'Wird vorgeschlagen …',
  disabled: (reason: string) => `Nachricht vorschlagen – ${reason}`,
  blocked: {
    'claude-unavailable': 'Claude Code nicht verfügbar',
    'claude-pending': 'Claude Code wird geprüft …',
    'no-staged': 'Keine Dateien vorgemerkt',
    busy: 'Eine Git-Aktion läuft gerade'
  },
  replace: {
    title: 'Nachricht ersetzen?',
    body: (current: string) => `Die vorhandene Nachricht („${current}“) wird durch den Vorschlag ersetzt.`,
    action: 'Ersetzen'
  },
  reasons: {
    'claude-missing': 'Claude Code nicht gefunden',
    'account-off': 'Standardkonto in diesem Projekt aus',
    'project-unknown': 'Projekt dieses Worktrees nicht feststellbar',
    'no-repo': 'Kein Git-Repository',
    worktree: 'Nur im Hauptordner möglich',
    'nothing-staged': 'Keine Dateien vorgemerkt',
    busy: 'Ein Vorschlag läuft bereits',
    cancelled: 'Vorschlag abgebrochen',
    timeout: 'Zeitüberschreitung beim Vorschlagen',
    empty: 'Claude hat keine Nachricht vorgeschlagen',
    failed: 'Vorschlag fehlgeschlagen'
  } satisfies Record<CommitSuggestReason, string>
}
