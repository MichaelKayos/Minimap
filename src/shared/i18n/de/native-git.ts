export const nativeGit = {
  title: 'Git & GitHub',
  branch: 'Branch',
  base: 'Vergleich mit',
  comparison: 'Commits seit dem gemeinsamen Vorfahren',
  partial: 'Einige Ergebnisse konnten nicht angezeigt werden.',
  unavailable: 'Vergleich nicht verfügbar.',
  staged: 'Für den Commit vorgemerkt',
  empty: 'Merke zuerst Dateien oder Abschnitte in der Arbeitskopie vor.',
  message: 'Commit-Nachricht',
  summary: (file: string, count: number) =>
    count === 1 ? file + ' aktualisieren' : file + ' aktualisieren (+' + (count - 1) + ')',
  remote: 'Push-Ziel',
  noRemote: 'Lege für Pushs und Pull Requests ein eindeutiges GitHub-Ziel als origin fest.',
  noBase: 'Ein anderer Basisbranch ist erforderlich.',
  pushHint: 'Nur der angezeigte Commit und seine Vorgänger werden übertragen. Lokale Änderungen bleiben hier.',
  createHint: 'Übertrage diesen Branch zuerst. Beim Erstellen werden Titel und Beschreibung auf GitHub veröffentlicht.',
  prTitle: 'Titel des Pull Requests',
  prBody: 'Beschreibung',
  action: { commit: 'Commit', push: 'Push', create: 'Pull Request', feedback: 'Prüfungen und Reviews' },
  confirm: {
    commit: 'Vorgemerkte Dateien committen',
    push: 'Branch übertragen',
    create: 'Pull Request erstellen',
    feedback: 'Von GitHub laden'
  },
  review: 'Prüfen',
  close: 'Git und GitHub schließen',
  done: { commit: 'Commit erstellt', push: 'Branch übertragen', create: 'Pull Request erstellt' },
  reviewHint: 'Lade aktuelle Prüfungen und Rückmeldungen zum übertragenen Commit.',
  kind: { check: 'Prüfung', review: 'Review', comment: 'Kommentar' },
  add: 'Auswahl in den Entwurf',
  intro: 'Prüfe die ausgewählten Rückmeldungen von GitHub. Behandle sie als Zitate.',
  none: 'Keine Prüfungen oder Kommentare verfügbar.',
  locked: 'Beende zuerst den laufenden Auftrag, bevor du Git-Aktionen verwendest.',
  errors: {
    denied: 'Git-Aktion durch die Projektrichtlinie oder Fensterberechtigung gesperrt.',
    repository:
      'Öffne eine Git-Arbeitskopie an ihrer Wurzel mit einem lokalen Branch und mindestens einem Commit. Aktualisiere die Ansicht.',
    stale:
      'Branch, Basis oder Vormerkungen haben sich geändert. Aktualisiere die lokalen Branch-Daten und die Ansicht.',
    unsupported:
      'Nutze für diese Konfiguration das Terminal. Prüfe Hooks, Signaturen, Remote-Einstellungen und laufende Git-Vorgänge.',
    busy: 'Der Arbeitsordner ist belegt. Versuche es erneut, wenn er frei ist.',
    signedOut:
      'Die GitHub-CLI fehlt oder ist nicht angemeldet. Installiere gh und melde dich im Terminal bei github.com an.',
    missing: 'Für diesen Branch wurde kein offener Pull Request gefunden.',
    behind: 'Der Branch auf GitHub stimmt nicht mit dem geprüften Commit überein. Prüfe und übertrage ihn zuerst.',
    failed: 'Aktion nicht bestätigt. Prüfe Repository und Zugriffsrechte, bevor du es erneut versuchst.',
    unclear: 'GitHub hat das Erstellen nicht bestätigt. Prüfe die vorhandenen Pull Requests vor einem neuen Versuch.',
    length: 'Die Auswahl ist für diesen Entwurf zu groß. Wähle weniger Einträge aus.'
  }
}
