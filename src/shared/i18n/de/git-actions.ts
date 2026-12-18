/** Die schreibenden Aktionen der Git-Leiste (ADR 0022, git-integration/04): Gründe als Wort und die Rückfrage bei Sessions (I4). */
import type { GitActionReason } from '../../git/git-actions'

export const gitActions = {
  operations: {
    switch: (branch: string) => `Zu „${branch}“ wechseln?`,
    pull: (mode: string) => `Pull (${mode}) ausführen?`,
    apply: (index: number) => `Stash ${index} anwenden?`,
    stash: 'Änderungen in einen Stash legen?',
    discard: (count: number) =>
      count === 1 ? 'Änderung an einer Datei verwerfen?' : `Änderungen an ${count} Dateien verwerfen?`,
    abort: (operation: string) => `${operation} abbrechen?`,
    continue: (operation: string) => `${operation} fortsetzen?`
  },
  previewUnavailable: {
    title: 'Sitzungsliste nicht verfügbar',
    body: 'Minimap kann die Sessions hier nicht vorab anzeigen. Vor der Aktion wird die Belegung verbindlich geprüft.',
    action: 'Einmal fortfahren'
  },
  installation: {
    ready: 'Git bereit',
    missing: 'Git nicht gefunden',
    'too-old': 'Git zu alt',
    unusable: 'Git nicht ausführbar',
    failed: 'Git-Prüfung fehlgeschlagen',
    check: 'Erneut prüfen',
    checking: 'Git wird geprüft …',
    required: (minimum: string) =>
      `Git ab ${minimum} ist für die Entwicklung erforderlich. Bestehende Arbeit bleibt zugänglich.`,
    install:
      'Installiere oder aktualisiere Git über git-scm.com und stelle sicher, dass git im Suchpfad liegt. Nach einer Änderung des Suchpfads Minimap neu starten.',
    'no-repo': 'Ordner ohne Git-Repository',
    'no-commits': 'Repository ohne ersten Commit',
    untrusted: 'Git vertraut diesem Repository nicht. Prüfe Eigentümer und Berechtigungen.',
    unavailable: 'Repository nicht lesbar'
  },
  /** Warum eine Aktion nicht gelang, als Wort für die Leiste. */
  unknownOccupancy:
    'Git-Aktion angehalten. Die Belegung des Arbeitsordners konnte nicht geprüft werden. Bitte erneut versuchen.',
  reasons: {
    'changed-commit': 'Der Commit enthält unerwartete Änderungen. Prüfe den Verlauf vor dem Push.',
    'applied-kept': 'Angewendet, Stash behalten. Nicht erneut anwenden.',
    'applied-uncertain': 'Angewendet. Stash-Liste prüfen. Nicht erneut anwenden.',
    partial: 'Verwerfen unvollständig. Dateiliste prüfen.',
    'no-destination': 'Kein Push-Ziel verfügbar. Eingerichtete Remotes prüfen.',
    'index-recovery':
      'Commit unterbrochen. HEAD und die gesicherte index.lock vor dem Fortfahren prüfen. Nicht ungeprüft wiederholen.',
    'remote-recovery': 'Löschung ungewiss. Nach Ende des Git-Prozesses Remote-Branch und HEAD.lock prüfen.',
    'deleted-locked': 'Branch gelöscht. Verbliebene HEAD.lock am Remote prüfen.',
    'remote-unsupported': 'Standardbranch lässt sich nicht sperren. Remote prüfen.',
    tracking: 'Push gelungen. Upstream konnte nicht gesetzt werden.',
    refused: 'Abgelehnt',
    busy: 'Läuft schon',
    missing: 'Kein Git',
    worktree: 'Nur im Hauptordner',
    failed: 'Fehlgeschlagen',
    rejected: 'Push abgewiesen',
    conflict: 'Konflikte',
    diverged: 'Auseinandergelaufen',
    'no-upstream': 'Kein Upstream',
    'not-merged': 'Nicht zusammengeführt',
    'local-changes': 'Änderungen im Weg',
    uncertain: 'Ergebnis ungewiss. Vor dem Wiederholen den Stand prüfen.',
    cancelled: 'Abgebrochen'
  } satisfies Record<GitActionReason, string>,
  /** Die Rückfrage vor Wechseln, Pull, Verwerfen und Stash (I4). */
  sessionsWorking: (count: number) =>
    count === 1 ? '1 Session arbeitet in diesem Ordner' : `${count} Sessions arbeiten in diesem Ordner`
}
