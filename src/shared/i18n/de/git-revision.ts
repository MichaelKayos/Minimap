export const gitRevision = {
  admin: {
    addRemote: 'Remote hinzufügen',
    renameRemote: 'Remote umbenennen',
    setRemote: 'Remote-URL ändern',
    removeRemote: 'Remote entfernen',
    deleteTag: 'Lokales Tag löschen',
    publishTag: 'Tag veröffentlichen',
    warning:
      'Ändert die lokale Konfiguration oder Referenzen. Beim Entfernen eines Remotes entfallen auch seine Tracking-Branches.'
  },
  rewrite: {
    title: 'Lokalen Verlauf neu schreiben?',
    start: 'Rebase starten',
    warning:
      'Commit-IDs ändern sich. Weggelassene Commits verschwinden aus dem Branch. Andere Arbeitskopien bleiben unverändert.',
    split: 'Commit aufteilen',
    splitHint: 'Setzt den Index auf den Elterncommit zurück. Die Änderungen bleiben in der Arbeitskopie.',
    part: 'Vorgemerkten Teil committen'
  },
  revision: {
    branch: 'Branch anlegen',
    tag: 'Tag anlegen',
    rename: 'Branch umbenennen',
    'stash-files': 'Auswahl in Stash legen',
    'cherry-pick': 'Cherry-pick',
    revert: 'Commit rückgängig machen',
    merge: 'Zusammenführen',
    rebase: 'Rebase',
    soft: 'Reset · Soft',
    mixed: 'Reset · Mixed',
    continue: 'Fortsetzen',
    abort: 'Abbrechen',
    skip: 'Überspringen',
    done: 'Ausgeführt',
    command: 'Lokale Git-Aktion',
    name: 'Neuer Name',
    clean: 'Dieser Schritt erfordert einen ausgecheckten Branch und eine saubere Arbeitskopie.',
    hints: {
      branch: 'Legt den Branch ohne Wechsel an.',
      tag: 'Legt einen lokalen Tag ohne Signatur an.',
      rename: 'Benennt den ausgecheckten Branch um.',
      'stash-files': 'Entfernt die ausgewählten Änderungen aus der Arbeitskopie und speichert sie im Stash.',
      'cherry-pick': 'Übernimmt die Änderung als neuen Commit. Bei Konflikten hält Git an.',
      revert: 'Erstellt einen neuen Commit mit der umgekehrten Änderung.',
      merge: 'Führt den gewählten Commit in den ausgecheckten Branch ein. Konflikte sind möglich.',
      rebase:
        'Spielt lokale Commits auf der gewählten Basis neu ab. Die Commit-IDs ändern sich. Nicht für gemeinsam genutzte Historie verwenden.',
      soft: 'Verschiebt den Branch. Index und Arbeitsdateien bleiben erhalten. Prüfe veröffentlichte Commits vorab.',
      mixed:
        'Verschiebt den Branch und ersetzt den Index. Die Arbeitsdateien bleiben erhalten. Prüfe veröffentlichte Commits vorab.',
      resume:
        'Abbruch oder Überspringen kann Konfliktlösungen und Änderungen verwerfen. Fortsetzen übernimmt die vorgemerkte Lösung.'
    }
  }
}
