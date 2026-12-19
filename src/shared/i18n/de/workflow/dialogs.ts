/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Dialoge für Ticket, Bug, Feature, Epic und Sunset. */

export const dialogs = {
  newTicket: {
    title: 'Neues Ticket',
    name: 'Titel',
    type: 'Typ',
    description: 'Beschreibung',
    optional: 'optional',
    result: 'Wird angelegt',
    // Ein Satz zum gewählten Typ, damit „Bau-Ticket“ nicht erklärt werden muss.
    typeHints: {
      task: 'Etwas bauen oder ändern, mit Abnahmekriterien.',
      research: 'Ein Agent liest Primärquellen, das Ergebnis kommt nach research/.',
      prototype: 'Ein Wegwerf-Prototyp beantwortet eine Frage.',
      grilling: 'Eine Session befragt dich, bis die Entscheidung steht.',
      review: 'Fertige Arbeit prüfen; Befunde werden neue Tickets.'
    } as Record<string, string>,
    hint: (column: string) => `Bekommt die nächste Nummer, Status needs-triage, Spalte „${column}“.`,
    create: 'Ticket anlegen',
    busy: 'Wird angelegt …',
    missing: (fields: readonly string[]) => `Noch leer: ${fields.join(', ')}`,
    invalidTitle: 'Aus diesem Titel entsteht kein gültiger Dateiname. Lass Sonderzeichen weg.',
    created: (path: string) => `Ticket ${path} angelegt.`,
    startSession: 'Danach gleich eine Session am Ticket starten',
    sessionFailed: (message: string) => `Das Ticket ist angelegt, die Session ließ sich aber nicht starten: ${message}`
  },
  newBug: {
    title: 'Neuer Bug',
    actual: 'Was passiert',
    expected: 'Was passieren sollte',
    steps: 'Schritte zum Nachstellen',
    stepsPlaceholder: '1. …\n2. …',
    hint: (column: string) =>
      `Bekommt die nächste Nummer, Status needs-triage, Spalte „${column}“, dazu Kriterien für die Behebung.`,
    create: 'Bug anlegen',
    created: (path: string) => `Bug ${path} angelegt.`
  },
  /** Epics anlegen, bearbeiten, löschen und Features zuordnen (workflow-board/50). */
  epic: {
    /** Das Feld „Epic“ in „Neues Feature“ und „Feature bearbeiten“. */
    field: {
      label: 'Epic',
      none: 'Kein Epic',
      newEpic: 'Neues Epic …',
      unlisted: (id: string) => `${id} (nicht eingetragen)`,
      newTitle: 'Titel des neuen Epics',
      newDescription: 'Beschreibung',
      idFixed: (id: string) => `ID: ${id} (bleibt fest)`,
      idHint: 'Die ID entsteht aus dem Titel und bleibt danach fest.',
      titleMissing: 'Das neue Epic braucht einen Titel.'
    },
    newEpic: {
      title: 'Neues Epic',
      name: 'Titel',
      namePlaceholder: 'z. B. Farm und Wirtschaft',
      description: 'Beschreibung',
      descriptionPlaceholder: 'Ein Satz: was die Features darin verbindet.',
      id: 'ID',
      idHint: 'Entsteht aus dem Titel und bleibt danach fest, auch wenn du den Titel änderst.',
      storedIn:
        'Gespeichert in den Einstellungen des Workflows unter epics (.minimap/workflow.json, wenn es sie gibt). Danach öffnet sich das Epic, und du kannst Features zuordnen.',
      create: 'Anlegen',
      busy: 'Wird gespeichert …',
      created: (title: string) => `Epic ${title} angelegt. Ordne Features zu oder lege eines darin an.`
    },
    register: {
      title: (id: string) => `Epic „${id}“ eintragen`,
      idHint: 'Die ID kommt aus den spec.md der Features und bleibt.',
      submit: 'Eintragen',
      registered: (title: string) => `Epic ${title} eingetragen.`
    },
    edit: {
      title: 'Epic bearbeiten',
      idHint: 'Bleibt fest. Ein neuer Titel ändert keine spec.md.',
      save: 'Speichern',
      unchanged: 'Nichts geändert.',
      saved: 'Epic gespeichert.',
      delete: 'Epic löschen …'
    },
    delete: {
      title: (title: string) => `Epic „${title}“ löschen?`,
      question: (count: number) =>
        `${count === 1 ? '1 Feature kommt' : `${count} Features kommen`} zurück in die Übersicht, ihre Tickets bleiben unverändert.`,
      questionEmpty: 'Das Epic hat keine Features. Nur sein Eintrag in den Einstellungen wird entfernt.',
      detail: (id: string) =>
        `Aus diesen spec.md wird nur die Zeile epic: "${id}" entfernt, aus den Einstellungen der Eintrag des Epics.`,
      confirm: 'Epic löschen',
      busy: 'Wird gelöscht …',
      deleted: (title: string, count: number) =>
        count
          ? `Epic ${title} gelöscht. ${count === 1 ? '1 Feature steht' : `${count} Features stehen`} wieder direkt in der Übersicht.`
          : `Epic ${title} gelöscht.`,
      /** Der Eintrag ist weg, aber `epic:` blieb in diesen Features stehen. */
      partial: (title: string, features: readonly string[]) =>
        `Epic ${title} gelöscht, aber bei ${features.join(', ')} blieb epic: in der spec.md stehen: Sie hat sich inzwischen geändert oder ließ sich nicht schreiben. ${features.length === 1 ? 'Das Feature erscheint' : 'Die Features erscheinen'} unter der ID des Epics, mit Hinweis.`
    },
    /** „Epic …“ an einer Feature-Karte. */
    pick: {
      title: (feature: string) => `Epic für „${feature}“`,
      group: 'Epic',
      noneHint: 'Das Feature steht direkt in der Übersicht.',
      features: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`),
      newHint: 'Titel und Beschreibung hier eingeben.',
      current: 'aktuell',
      submit: 'Zuordnen',
      busy: 'Wird gespeichert …',
      assigned: (feature: string, epic: string) => `${feature} gehört jetzt zu ${epic}.`,
      removed: (feature: string) => `${feature} steht wieder direkt in der Übersicht.`
    },
    /** „Features zuordnen“: Mehrfachauswahl mit Suche (Entscheidung 21). */
    assign: {
      title: (epic: string) => `Features in „${epic}“`,
      search: (count: number) => `${count} Features durchsuchen`,
      searchLabel: 'Features durchsuchen',
      list: 'Features zum Zuordnen',
      withoutEpic: 'Ohne Epic',
      inEpic: (title: string) => `In ${title}`,
      switchHint: 'wechseln von dort',
      selected: (count: number) => `${count} ausgewählt`,
      onlyOne: 'Ein Feature liegt in höchstens einem Epic.',
      noMatch: 'Kein Feature passt.',
      none: 'Es gibt keine anderen Features.',
      submit: 'Zuordnen',
      busy: 'Wird gespeichert …',
      assigned: (count: number, epic: string) =>
        `${count === 1 ? '1 Feature' : `${count} Features`} in ${epic} zugeordnet.`
    },
    /** Hinweise nach dem Schreiben. */
    notReady: 'Die Einstellungen werden noch gelesen.',
    invalid:
      'Der Basisordner der Einstellungen ist nicht mehr gültig. Prüfe ihn unter Einstellungen › Workflow › Board.',
    tooMany: 'Mehr Epics sind nicht möglich.',
    gone: 'Das Epic gibt es nicht mehr.',
    /** „Neue Session in diesem Epic“: Die Session läuft, nur ihre lokale Verknüpfung fehlt (kosten/13). */
    sessionLinkFailed: 'Die Session läuft, aber die Verknüpfung mit dem Epic ist gescheitert.',
    invalidId: (id: string) =>
      `„${id}“ ist keine gültige Epic-ID (Kleinbuchstaben, Ziffern, - und _, höchstens 40 Zeichen). Ändere epic: in den spec.md der Features.`,
    /** Features, deren spec.md nicht geschrieben wurde. */
    notSaved: (features: readonly string[]) =>
      `Bei ${features.join(', ')} blieb die spec.md unverändert: Sie hat sich inzwischen geändert oder ließ sich nicht schreiben.`
  },
  newFeature: {
    title: 'Neues Feature',
    name: 'Name',
    slug: 'Ordnername',
    slugHint: 'Kleinbuchstaben, Ziffern und Bindestriche',
    description: 'Beschreibung',
    result: 'Wird angelegt',
    hint: 'Legt den Ordner mit spec.md (Name und Beschreibung) und issues/ an. Vorhandene Ordner bleiben unverändert.',
    startSession: 'Gleich eine Session starten',
    startSessionHint:
      'Legt das Ticket „Erstes Konzept“ an und startet daran eine Session, die dich nach dem Feature fragt.',
    hintWithSession:
      'Legt den Ordner mit spec.md (Name und Beschreibung), issues/ und dem Ticket „Erstes Konzept“ an und startet dazu eine Session, die dich nach dem Feature fragt. Vorhandene Ordner bleiben unverändert.',
    create: 'Feature anlegen',
    exists: 'Ein Eintrag mit diesem Ordnernamen existiert bereits. Er bleibt unverändert.',
    invalidName: 'Der Ordnername ist ungültig.',
    reserved: 'Windows reserviert diesen Ordnernamen.',
    invalidRoot: 'Der Basisordner aus der Konfiguration taugt nicht. Prüfe ihn unter Einstellungen › Workflow › Board.',
    partial: (created: readonly string[]) =>
      created.length
        ? `Teilweise angelegt: ${created.join(', ')}. Vorhandene Inhalte blieben unverändert.`
        : 'Nichts angelegt.',
    complete: 'Fehlendes ergänzen',
    sessionFailed: (message: string) => `Das Feature ist angelegt, die Session ließ sich aber nicht starten: ${message}`
  },
  editFeature: {
    title: 'Feature bearbeiten',
    name: 'Name',
    description: 'Beschreibung',
    folder: 'Ordner',
    hint: 'Gespeichert wird in spec.md. Der Ordner bleibt, damit Tickets, Sessions und Verweise darauf gültig bleiben.',
    save: 'Speichern',
    busy: 'Wird gespeichert …',
    unchanged: 'Nichts geändert.',
    saveFirst: 'Erst speichern oder verwerfen',
    sunsetState: (reason: string) => (reason ? `Eingestellt. Grund: ${reason}` : 'Eingestellt.'),
    saved: 'Feature gespeichert.',
    changed: 'spec.md hat sich inzwischen geändert. Speichern übernimmt deine Eingaben in den neuen Stand.',
    gone: 'Dieses Feature gibt es nicht mehr.',
    outside: 'Der Feature-Ordner liegt nicht im Ticket-Ordner.'
  },
  sunset: {
    title: 'Feature einstellen',
    reason: 'Grund',
    optional: 'optional',
    folder: 'Ordner',
    openTickets: (count: number) =>
      count === 0
        ? 'Es gibt keine offenen Tickets.'
        : `${count === 1 ? '1 offenes Ticket wird' : `${count} offene Tickets werden`} auf wontfix gesetzt, mit einem Vermerk unter „Comments“:`,
    more: (count: number) => `+${count} weitere`,
    // Ehrlich: Wiederbeleben kann die Tickets zurücksetzen, solange niemand sie seither geändert hat.
    hint: (count: number): string =>
      count === 0
        ? 'spec.md bekommt den Status sunset, der Ordner bleibt. Wiederbeleben geht jederzeit unter „Bearbeiten“.'
        : 'spec.md bekommt den Status sunset, der Ordner bleibt. Wiederbeleben unter „Bearbeiten“ kann die Tickets wieder öffnen, solange sie noch wontfix sind; ihr voriger Status steht im Vermerk.',
    retry: 'Erneut versuchen',
    reasonHint: 'Steht in spec.md und im Vermerk der Tickets.',
    busy: 'Wird eingestellt …',
    confirm: 'Feature einstellen',
    done: (count: number) =>
      count === 0
        ? 'Das Feature ist eingestellt.'
        : `Das Feature ist eingestellt, ${count === 1 ? '1 Ticket ist' : `${count} Tickets sind`} jetzt wontfix.`,
    failed: (message: string, count: number) =>
      `Einstellen ist gescheitert: ${message.replace(/\.$/u, '')}. ${count === 1 ? '1 Ticket ist' : `${count} Tickets sind`} schon wontfix; spec.md ist unverändert.`,
    gone: 'Dieses Feature gibt es nicht mehr.',
    outside: 'Der Feature-Ordner liegt nicht im Ticket-Ordner.',
    newTicket: 'Das Feature ist eingestellt: Neue Tickets gehen hier nicht.'
  }
}
