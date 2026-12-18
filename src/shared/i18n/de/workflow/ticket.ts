/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Ticket, Ticket-Details und Bilder. */

export const ticket = {
  ticket: {
    label: 'Ticket-Details',
    close: 'Details ausblenden (Esc)',
    openFile: (path: string) => `Ticketdatei öffnen: ${path}`,
    openAsFile: 'Als Datei öffnen',
    openFileFailed: 'Die Ticketdatei ließ sich nicht öffnen.',
    column: 'Workflow-Spalte',
    fromStage: 'Spalte im Ticket festgelegt (stage)',
    fromStatus: 'Spalte folgt dem Status des Tickets',
    /** Ungeklärt oder wartet auf Angaben: Die Spalte folgt dem Status (workflow-board/44). */
    columnByStatus: 'Folgt dem Status. Ändere den Status, um das Ticket zu verschieben.',
    status: 'Status',
    noStatus: 'keiner',
    blockedBy: 'Blockiert durch',
    missingTicket: (label: string) => `${label} · Ticket fehlt`,
    references: 'Dateireferenzen',
    referenceCount: (count: number) => (count === 1 ? '1 verknüpft' : `${count} verknüpft`),
    dropHere: 'Datei aus dem Explorer hierher ziehen',
    dropNow: 'Loslassen, um die Datei zu verknüpfen',
    chooseFile: 'Datei auswählen',
    enterPath: 'Pfad eingeben',
    enterPathToggle: 'Pfad eingeben …',
    pathLabel: 'Pfad im Ordner',
    add: 'Hinzufügen',
    openReference: (path: string) => `${path} in der Vorschau öffnen`,
    removeReference: (path: string) => `Dateireferenz ${path} entfernen`,
    missingFile: 'fehlt',
    alreadyLinked: 'Diese Datei ist bereits verknüpft.',
    linked: 'Datei zum Ticket hinzugefügt.',
    unlinked: 'Dateireferenz entfernt.',
    outside: 'Der Pfad liegt nicht in diesem Ordner.',
    unsupported: 'Diesen Dateinamen kann Minimap nicht verknüpfen: Er enthält ein Zeichen, das Windows nicht erlaubt.',
    saving: 'Das Ticket wird gerade gespeichert. Bitte einen Moment warten.',
    folderNotFile: 'Nur Dateien lassen sich verknüpfen.',
    criteria: 'Abnahmekriterien',
    criteriaCount: (checked: number, all: number) => `${checked} von ${all} geprüft`,
    plan: {
      add: 'Prüfung planen',
      edit: 'Prüfplan ändern',
      planned: 'Geplant',
      save: 'Speichern',
      cancel: 'Abbrechen',
      remove: 'Plan entfernen',
      depth: 'Prüftiefe',
      depths: {
        standard: 'Standard',
        review: 'Mit unabhängiger Review',
        critical: 'Mit unabhängiger Review und menschlicher Bestätigung'
      },
      source: 'Prüfweg',
      sources: { manual: 'Manuell', studio: 'Studio', workflow: 'Workflow' },
      expectation: 'Erwartetes Ergebnis',
      id: 'Workflow-ID',
      version: 'Version',
      separator: 'Lass das Trennzeichen „·“ im Ergebnis weg.',
      identifier:
        'Gib ID und Version mit Buchstaben, Zahlen oder Unterstrichen an. Punkte und Bindestriche sind ab der zweiten Stelle erlaubt.'
    },
    addCriterion: 'Kriterium hinzufügen',
    newCriterion: 'Neues Kriterium',
    removeCriterion: (label: string) => `Kriterium „${label}“ entfernen`,
    sessions: 'Sessions',
    sessionUnknownLocation: 'Wo diese Session läuft, ist nicht bekannt; sie lässt sich darum nicht öffnen.',
    noSessions: 'keine',
    unknownSession: (id: string) => `Session ${id.slice(0, 8)} (nicht mehr in der Liste)`,
    resolve: 'Ticket schließen …',
    archive: 'Archivieren',
    archiveDialog: {
      title: (id: string) => `${id} archivieren?`,
      text: (id: string) =>
        `${id} ist noch offen. Archivieren blendet es aus Board und Zählern aus; Wiederherstellen geht jederzeit.`,
      confirm: 'Archivieren'
    },
    resolveDialog: {
      title: (id: string) => `${id} schließen?`,
      text: 'Setzt den Status auf resolved. Danach ist das Ticket nur noch lesbar; „Wieder öffnen“ holt den vorigen Status zurück.',
      confirm: 'Schließen'
    },
    archived: (id: string) => `${id} ist archiviert.`,
    archivedNotice: (previous: string) => (previous ? `Archiviert · vorher ${previous}` : 'Archiviert'),
    restore: 'Wiederherstellen',
    restored: (id: string) => `${id} ist wiederhergestellt.`,
    resolveHint: {
      criteria: 'Schließen geht, wenn alle Abnahmekriterien geprüft sind.',
      blocked: 'Schließen geht, wenn alle Abhängigkeiten aufgelöst sind.',
      closed: 'Das Ticket ist geschlossen.'
    },
    resolved: (id: string) => `${id} geschlossen.`,
    startSession: 'Session starten',
    gone: 'Das Ticket gibt es nicht mehr. Es wurde vermutlich verschoben oder gelöscht.',
    conflict:
      'Die Datei wurde inzwischen geändert. Minimap hat nichts geschrieben und zeigt jetzt den aktuellen Stand.',
    reapply: 'Änderung erneut anwenden',
    discard: 'Verwerfen',
    refused: {
      triage:
        'Erst triagieren: Ein ungeklärtes Ticket steht in der Spalte seines Status. Ändere den Status, um es zu verschieben.',
      blocked: 'Abgelehnt: Das Ticket hat offene Abhängigkeiten.',
      criteria: 'Abgelehnt: Nicht alle Abnahmekriterien sind geprüft.',
      closed: 'Abgelehnt: Das Ticket ist geschlossen.',
      column: 'Abgelehnt: In diese Spalte kann das Ticket nicht.',
      outside: 'Abgelehnt: Der Pfad liegt außerhalb des Ordners.',
      unsupported: 'Abgelehnt: Der Dateiname enthält ein Zeichen, das Windows nicht erlaubt.',
      gone: 'Abgelehnt: Dieses Kriterium steht nicht mehr in der Datei.',
      limit: 'Abgelehnt: Das Ticket hat schon die größte Zahl an Dateireferenzen.',
      sunset: 'Abgelehnt: Das Feature ist eingestellt. Der Status bleibt.'
    },
    writeFailed: (message: string) => `Speichern gescheitert: ${message}`,
    linkFailed: 'Die Session läuft, aber die Verknüpfung mit dem Ticket ist gescheitert.',
    retryLink: 'Erneut verknüpfen'
  },
  // Ticket-Details: Hinweis „nur lesen“ oben im Panel.
  ticketDetails: {
    readOnly: 'Nur lesen',
    readOnlyReason: {
      archived: 'archiviert',
      sunset: 'Feature eingestellt',
      closed: 'geschlossen'
    },
    saving: 'Speichert …',
    openSession: 'Session öffnen',
    dismiss: 'Hinweis ausblenden',
    viewFile: 'Datei ansehen',
    removedCriterion: (label: string) => `Kriterium „${label}“ entfernt.`,
    removedReference: (path: string) => `Verknüpfung mit ${path} entfernt.`,
    discardLink: 'Nicht mehr verknüpfen'
  },
  // Bilder an Bug-Tickets: Einfügen im Dialog „Neuer Bug“ und Anzeige in den Details (workflow-board/42).
  images: {
    label: 'Bilder',
    pasteHint: (key: string) => `Bild einfügen (${key}) oder hierher ziehen: PNG, JPEG, WebP oder GIF.`,
    dropNow: 'Loslassen, um das Bild anzuhängen',
    choose: 'Bild auswählen …',
    preview: (index: number) => `Bild ${index}`,
    remove: (index: number) => `Bild ${index} entfernen`,
    removed: (index: number) => `Bild ${index} entfernt.`,
    tooBig: (max: string) => `Das Bild ist größer als ${max}. Verkleinere es oder schneide es zu.`,
    wrongType: 'Nur PNG, JPEG, WebP und GIF lassen sich anhängen.',
    tooMany: (max: number) => `Höchstens ${max} Bilder je Bug.`,
    invalid: 'Ein Bild ließ sich nicht anhängen: Sein Inhalt passt nicht zum Typ. Nichts wurde angelegt.',
    loading: 'Bild wird geladen …',
    missing: 'Das Bild fehlt.',
    refused: 'Dieses Bild kann Minimap nicht anzeigen.',
    tooLargeToShow: (max: string) => `Das Bild ist größer als ${max} und wird darum nicht angezeigt.`,
    /** Klick aufs Bild in den Details: öffnet es in der Vorschau. */
    open: (label: string) => `${label} groß in der Vorschau öffnen`,
    /** Dasselbe für ein Bild der Fassung aus einem Worktree (worktree-management/12). */
    openWithSystem: (label: string) => `${label} mit dem Programm des Systems öffnen`,
    openFailed: 'Das Bild ließ sich nicht öffnen.'
  }
}
