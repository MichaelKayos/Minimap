/** Die Git-Leiste (git/06): Kopf, „Änderungen“, „Verlauf“, Details eines Commits und der Diff im Feld. */
import type { CheckoutOperation } from '../../git/checkout-status'
import type { GitBarReason } from '../../git/git-bar'
import type { UncommittedChange } from '../../git/worktree-details'

export const gitBar = {
  label: 'Git',
  /** Knopf in der Statusleiste: Branch und Zustand öffnen und schließen die Leiste. */
  toggle: 'Git-Leiste',
  close: 'Git-Leiste schließen',
  detached: 'HEAD losgelöst',
  noUpstream: 'kein Upstream',
  even: 'gleichauf',
  ahead: (count: number) => `${count} voraus`,
  behind: (count: number) => `${count} zurück`,
  loading: 'Lädt …',
  /** Warum die Leiste nichts zeigt, als Wort. */
  reasons: {
    unknown: 'Nicht verfügbar',
    missing: 'Kein Git gefunden',
    'no-repo': 'Kein Git-Repository',
    git: 'Git antwortet nicht lesbar'
  } satisfies Record<GitBarReason, string>,
  retry: 'Erneut versuchen',
  changes: {
    title: 'Änderungen',
    clean: 'sauber',
    staged: 'Vorgemerkt',
    unstaged: 'Geändert',
    operation: {
      rebase: 'Rebase läuft',
      merge: 'Merge läuft',
      'cherry-pick': 'Cherry-pick läuft',
      revert: 'Revert läuft',
      bisect: 'Bisect läuft'
    } satisfies Record<CheckoutOperation, string>
  },
  /** Die Art einer Datei als Buchstabe und als Wort für Tooltip und Screenreader. */
  kinds: {
    added: { letter: 'A', word: 'neu' },
    modified: { letter: 'M', word: 'geändert' },
    deleted: { letter: 'D', word: 'gelöscht' },
    renamed: { letter: 'R', word: 'umbenannt' },
    untracked: { letter: 'U', word: 'nicht verfolgt' },
    conflict: { letter: 'U', word: 'Konflikt' }
  } satisfies Record<UncommittedChange, { letter: string; word: string }>,
  lines: (added: number, deleted: number) => `${added} Zeilen hinzu, ${deleted} weg`,
  binary: 'binär',
  history: {
    title: 'Verlauf',
    label: (branch: string) => `Verlauf von ${branch}`,
    firstParent: 'Nur Branch-Linie',
    noCommits: 'Noch keine Commits',
    olderLoad: 'Ältere laden',
    more: (count: number) => `+${count.toLocaleString('de-DE')} weitere`,
    fold: (count: number, open: boolean) =>
      `${count === 1 ? '1 zusammengeführten Commit' : `${count} zusammengeführte Commits`} ${open ? 'ausblenden' : 'zeigen'}`,
    upstream: 'Upstream'
  },
  details: {
    label: (hash: string) => `Commit ${hash}`,
    fullMessage: 'Ganze Nachricht',
    copyHash: 'Hash kopieren',
    copied: 'Hash kopiert',
    mergeOf: (parents: string) => `Merge von ${parents}`,
    files: (count: number) => (count === 1 ? '1 Datei' : `${count} Dateien`),
    moreFiles: (count: number) => `+${count} weitere`
  },
  diff: {
    working: 'Arbeitsordner',
    staged: 'vorgemerkt',
    close: 'Diff schließen',
    binary: 'Binäre Datei, kein Diff.',
    empty: 'Keine Änderung im Inhalt.',
    truncated: 'Der Diff ist gekürzt.',
    added: 'hinzugefügt',
    removed: 'entfernt'
  }
}

export type GitBarMessages = typeof gitBar
