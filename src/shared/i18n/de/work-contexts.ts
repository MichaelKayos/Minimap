/** Arbeitsstände (M15, Ticket 50): Rückfrage, wenn ein Entwurf beim Schließen nicht gesichert ist. */
export const workContexts = {
  personal: {
    title: 'Persönlicher Arbeitsstand',
    unavailable:
      'Die persönliche Arbeitskopie ist nicht verfügbar. Erneut prüfen oder einen anderen Arbeitsstand wählen.',
    /** Warum es sie nicht gibt; jeder andere Grund heißt `unavailable`. */
    problems: {
      'unsafe-config':
        'Keine persönliche Arbeitskopie: Die Git-Konfiguration des Projekts nennt Filter, Merge-Treiber, Untermodule oder einen anderen Arbeitsordner.',
      missing: 'Keine persönliche Arbeitskopie: Der Branch main oder der persönliche PR fehlt.',
      conflict: 'Keine persönliche Arbeitskopie: Ihr Branch oder Ordner ist schon anders belegt.',
      blocked: 'Der persönliche PR oder sein Arbeitsstand ist abgeschlossen.'
    },
    ahead: 'Dieser Branch hat eigene Commits. Mit dem vorhandenen Stand weiterarbeiten?',
    diverged:
      'Dieser Branch und main sind auseinandergelaufen. Ohne Abgleich weiterarbeiten oder abbrechen und die Änderungen manuell zusammenführen?',
    dirty: 'Die Arbeitskopie enthält ungesicherte Änderungen. Ohne Abgleich weiterarbeiten?',
    busy: 'Arbeitskopie belegt',
    current: 'Aktuell',
    advanced: 'Aktualisiert',
    continueHere: 'Ohne Abgleich weiterarbeiten',
    retry: 'Erneut prüfen'
  },
  prDraft: {
    remoteReview: 'Review ohne lokale PR-Arbeitskopie',
    remotePath: 'Nur lesen im Projektordner',
    diff: 'Diff prüfen',
    attachDiff: 'Diesen Diff mitsenden',
    reviewNow: 'Mit Kontext schreibgeschützt prüfen',
    checkout: 'Freie Arbeitskopie',
    newCheckout: 'Neue Arbeitskopie anlegen',
    noSessions: 'Keine Sessions zu diesem PR',
    transfer: 'In anderem PR fortsetzen',
    summary: 'Zusammenfassung für die neue Session',
    prepare: 'Entwurf im Ziel-PR öffnen',
    message: 'Was möchtest du erreichen?',
    branch: 'Branch',
    base: 'Basis',
    details: 'Titel und Umfang',
    title: 'Titel',
    description: 'PR-Beschreibung',
    tickets: 'Ticketpfade, kommagetrennt',
    notes: 'Notizen für Vorlage',
    template: 'Vorlage',
    agent: 'Anbieter',
    claude: 'Claude Code',
    codex: 'Codex',
    local: 'Lokaler Draft',
    readOnly: 'Nur lesen',
    planning: 'Übergreifend planen',
    starting: 'Startet …',
    send: 'Mit Kontext senden',
    unavailable: 'Kein aktiver PR mit Arbeitskopie und Arbeitsstand.',
    manual: 'Ohne PR anlegen',
    withPr: 'Mit lokalem Draft starten',
    changes: 'Änderungen',
    noChanges: 'Keine Änderungen',
    history: 'Historie',
    all: 'Alle anzeigen',
    loading: 'Lädt …',
    dirty: 'Ungesicherte Änderungen',
    target: 'Ziel',
    empty: 'Noch keine Pull Requests',
    errors: {
      context: 'Arbeitsstand konnte nicht angelegt werden.',
      create: 'Branch und Basis prüfen. Der Arbeitsstand bleibt erhalten.',
      session: 'Session konnte nicht gestartet werden. Anbieter und Arbeitskopie prüfen.',
      checkout: 'Keine passende Arbeitskopie verfügbar.',
      draftUnreadable: 'Entwurf nicht lesbar. Prüfe, ob der Auftrag schon läuft. Klicke zum Senden noch einmal.',
      preparedBusy:
        'Start blockiert. Prüfe den vorbereiteten Chat, den Anbieter und die Arbeitskopie. Ändere den Text für einen neuen Auftrag.',
      draftRead: 'Entwurf konnte nicht geladen werden. Bitte erneut versuchen.',
      promptChanged: 'Der Text hat sich geändert. Prüfe ihn vor dem erneuten Senden.',
      draftConflict: 'Eine andere Fassung ist gespeichert. Kopiere deinen Text, bevor du das Formular neu lädst.',
      alreadySent: 'Dieser Auftrag wurde bereits gesendet.',
      dispatchUnclear: 'Versand unklar. Bitte die geöffnete Session prüfen. Ändere den Text für einen neuen Auftrag.',
      unknown: 'Versand unklar. Bitte die geöffnete Session prüfen.',
      conflict: 'Branch bereits belegt. Anderen Namen wählen.',
      agent: 'Anbieter nicht verfügbar.'
    },
    templates: [
      { title: 'Beschreiben', text: 'Beschreibe {{pr}} ({{branch}} → {{base}}).\n{{comments}}' },
      { title: 'Prüfen', text: 'Prüfe {{pr}} ({{branch}} → {{base}}).\n{{comments}}' },
      {
        title: 'Feedback bearbeiten',
        text: 'Bearbeite die Rückmeldungen zu {{pr}} ({{branch}} → {{base}}).\n{{comments}}'
      },
      {
        title: 'Konflikte untersuchen',
        text: 'Untersuche Konflikte für {{pr}} ({{branch}} → {{base}}).\n{{comments}}'
      },
      { title: 'Nachprüfen', text: 'Prüfe die Korrekturen für {{pr}} ({{branch}} → {{base}}).\n{{comments}}' }
    ]
  },
  draft: {
    leaveUnsaved: 'Entwurf zum Arbeitsstand nicht gesichert',
    leaveDetail: 'Die letzte bestätigte Fassung bleibt erhalten.',
    saveAgain: 'Erneut sichern',
    returnToDraft: 'Zurück zum Entwurf',
    discard: 'Entwurf verwerfen'
  },
  /** Bereich, Liste und Editor (Ticket 53). */
  title: 'Arbeitsstände',
  list: 'Arbeitsstände des Projekts',
  search: 'Arbeitsstände durchsuchen',
  searchPlaceholder: 'Stand …',
  stateFilter: 'Zustand',
  allStates: 'Alle Zustände',
  empty: 'Noch keine Arbeitsstände',
  noMatch: 'Keine passenden Arbeitsstände',
  create: 'Arbeitsstand anlegen',
  newContext: 'Neuer Arbeitsstand',
  name: 'Name des Arbeitsstands',
  ref: 'Ticket, Feature oder Branch · optional',
  add: 'Anlegen',
  cancel: 'Abbrechen',
  /** Der Zustand als Wort (Lebenszyklus, Ticket 57). */
  states: { active: 'Aktiv', paused: 'Pausiert', completed: 'Abgeschlossen', archived: 'Archiviert' },
  links: (count: number) => (count === 1 ? '1 Verknüpfung' : `${count} Verknüpfungen`),
  noLinks: 'Ohne Verknüpfung',
  damaged: 'Beschädigt',
  changed: (when: string) => `Geändert ${when}`,
  /** Warum ein Arbeitsstand nicht geladen oder gesichert wurde, als Wort. */
  problems: {
    invalid: 'Eingabe ungültig',
    'not-found': 'Nicht gefunden',
    stale: 'Inzwischen geändert',
    busy: 'Gerade belegt',
    corrupt: 'Bestand beschädigt',
    'unsupported-version': 'Neuere App-Fassung nötig',
    storage: 'Nicht gesichert',
    'operation-reused': 'Vorgang schon verwendet',
    'newer-draft': 'Neuere Fassung vorhanden',
    'no-environment': 'Kein Projekt',
    unavailable: 'Ordner nicht verfügbar',
    relink: 'Ordner neu zuordnen',
    denied: 'Kein Zugriff'
  },
  editor: {
    sections: { notes: 'Notizen', decisions: 'Entscheidungen', tasks: 'Aufgaben' } as Record<string, string>,
    entry: (section: string, index: number) => `${section}, Eintrag ${index}`,
    noEntries: 'Noch keine Einträge',
    addEntry: 'Eintrag hinzufügen',
    removeEntry: 'Eintrag entfernen',
    editSection: (section: string) => `${section} bearbeiten`,
    details: 'Name und Verknüpfungen',
    path: 'Pfad',
    confirm: 'Bestätigen',
    discard: 'Entwurf verwerfen',
    confirmed: (revision: number) => `Bestätigt · Version ${revision}`,
    saved: 'Entwurf gesichert',
    reconcile: 'Bestätigt · Abgleich ausstehend',
    unsaved: 'Entwurf nicht gesichert',
    conflicts: (count: number) => (count === 1 ? '1 Konflikt offen' : `${count} Konflikte offen`),
    otherDrafts: 'Weitere Entwürfe',
    draftFrom: (when: string) => `Entwurf von ${when}`,
    /** Verwerfen ließ die Fassung stehen, die ein anderes Fenster inzwischen sicherte (Ticket 118). */
    newerDraft: 'Neuere Fassung aus anderem Fenster',
    newerFrom: (when: string) => `Neuere Fassung aus anderem Fenster · ${when}`,
    adopt: 'Übernehmen',
    discardNewer: 'Verwerfen',
    loading: 'Wird geladen'
  }
}
