/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Einstellungen, Vorlagen und Konfigurationsquelle. */
import type { TemplateEntry, TemplateOrigin } from '../../../workflow/templates'

export const settings = {
  config: {
    root: 'Pfad im Ordner',
    rootOk: 'Ordner gefunden.',
    columns: 'Spalten und Reihenfolge',
    columnName: (position: number) => `Name der Spalte ${position}`,
    columnColor: (position: number) => `Farbe der Spalte ${position}`,
    left: (title: string) => `${title} nach links`,
    right: (title: string) => `${title} nach rechts`,
    remove: (title: string) => `${title} entfernen`,
    // Warum eine Spalte bleiben muss: sichtbar an der Zeile, der Knopf „entfernen“ verweist darauf.
    keepReason: {
      closed: 'Abschlussspalte',
      used: 'hat Tickets',
      minimum: 'mindestens zwei Spalten'
    },
    colorButton: (position: number, color: string) => `Farbe der Spalte ${position}: ${color}`,
    addColumn: 'Spalte hinzufügen',
    newColumn: 'Neue Spalte',
    mapping: 'Status-Zuordnung',
    fallback: 'Fehlender oder unbekannter Status',
    session: 'Session-Start',
    target: 'Vorgeschlagene Zielspalte',
    keepColumn: 'Spalte beibehalten',
    ticketSession: 'Bei „Neues Ticket“ gleich eine Session starten',
    featureSession: 'Bei „Neues Feature“ gleich eine Session starten',
    /** Voreinstellung und Ort der Worktrees je Ordner (worktree-management/05). */
    worktrees: 'Worktrees',
    worktreeDefault: 'Neue Sessions in einem Worktree starten',
    worktreeLocation: 'Ort der Worktrees',
    /** Der Ort ab Werk, als Platzhalter des leeren Felds. */
    worktreeLocationDefault: (folder: string) => `../${folder}.worktrees`,
    /** Erteilte Zustimmungen zur Vorbereitung (Q34), entziehbar (worktree-management/19). */
    setupApproval: 'Zugelassene Befehle der Vorbereitung',
    revokeSetupApproval: 'Zustimmung entziehen',
    columnCount: (count: number, max: number) => `${count} von ${max} Spalten`,
    closedColumn: 'Geschlossen',
    // Schließen mit ungespeicherten Änderungen: erst fragen.
    discardQuestion: 'Änderungen verwerfen?',
    keepEditing: 'Weiter bearbeiten',
    discard: 'Verwerfen'
  },
  // Vorlagen: Auswahl an den Einstiegen und der Abschnitt „Workflow › Vorlagen“ der Einstellungen.
  templates: {
    // Namen und Beschreibungen des eingebauten Satzes (Vorgabe); die Texte dazu stehen in workflow/builtin-templates.ts.
    builtin: {
      'neue-session': {
        name: 'Neue Session',
        description: 'Schlichte Session im Kontext des Features; wartet auf meinen Auftrag.'
      },
      grilling: { name: 'Grilling', description: 'Plan oder Idee mit /grilling hart hinterfragen.' },
      umsetzen: { name: 'Umsetzen', description: 'Ticket test-first mit /tdd umsetzen, danach in Nachprüfen.' },
      nacharbeit: { name: 'Nacharbeit', description: 'Letzte Rückgabe umsetzen und Belege erneuern.' },
      review: { name: 'Review', description: 'Umgesetztes Ticket mit /code-review prüfen.' },
      'bug-diagnose': { name: 'Bug-Diagnose', description: 'Bug nachstellen und mit /diagnosing-bugs eingrenzen.' },
      recherche: { name: 'Recherche', description: 'Frage mit /research an Primärquellen klären.' },
      'ticket-bearbeiten': {
        name: 'Ticket bearbeiten',
        description: 'Ticket lesen und nach Phase und Typ bearbeiten.'
      },
      'feature-klaeren': {
        name: 'Feature klären',
        description: 'Neues Feature mit mir klären, Spezifikation und erste Tickets schreiben.'
      },
      'feature-testen': { name: 'Feature testen', description: 'Ich teste das Feature und schicke, was mir auffällt.' },
      'neue-session-epic': {
        name: 'Neue Session',
        description: 'Schlichte Session im Kontext des Epics und seiner Features; wartet auf meinen Auftrag.'
      },
      'idee-zu-feature': {
        name: 'Idee zu Feature',
        description: 'Idee mit mir ausarbeiten, dann Feature mit Spezifikation und Tickets anlegen.'
      },
      'worktree-vorbereiten': {
        name: 'Worktree vorbereiten',
        description: 'Abhängigkeiten installieren, Build prüfen, dann auf den Auftrag warten.'
      },
      'grilling-ohne-ticket': {
        name: 'Grilling ohne Ticket',
        description: 'Frage oder Idee mit /grilling klären, bevor es ein Ticket gibt.'
      },
      'recherche-ohne-ticket': {
        name: 'Recherche ohne Ticket',
        description: 'Frage mit /research an Primärquellen klären, ohne Ticket.'
      },
      'worktree-zusammenfuehren': {
        name: 'Worktree zusammenführen',
        description: 'Basis übernehmen, Konflikte lösen, prüfen, dann mergen oder PR öffnen.'
      },
      clickdummy: {
        name: 'Clickdummy',
        description: 'Klickbaren HTML-Prototyp im Stil der App unter .scratch/ bauen.'
      },
      'automatisch-umsetzen': {
        name: 'Automatisch umsetzen',
        description: 'Ticket ohne Rückfragen im Worktree umsetzen und prüfen, danach in die Prüfspalte.'
      },
      'bug-automatisch-beheben': {
        name: 'Bug automatisch beheben',
        description: 'Bug im Worktree mit rotem Test nachstellen, beheben und prüfen, danach in die Prüfspalte.'
      },
      knapp: {
        name: 'Knapp',
        description: 'Nur Umgebung, Ticket und Prüfung beschreiben, ohne Vorgaben zum Weg.'
      }
    },
    // Split-Button und Auswahl der Vorlage an jedem Einstieg (session-templates/05).
    picker: {
      title: 'Session mit Vorlage starten',
      /** Der Knopf in den Dialogen „Neues Ticket“, „Neuer Bug“ und „Neues Feature“. */
      createWith: (name: string) => `Anlegen + ${name}`,
      /** Tooltip des Knopfs: was ein Klick startet. */
      startWith: (name: string) => `Session mit der Vorlage „${name}“ starten`,
      /** Zugänglicher Name des Knopfs an Karte und Zeile. */
      startTicket: (name: string, id: string) => `${name}: Session für ${id} starten`,
      choose: 'Vorlage wählen …',
      /** Der Knopf an der Karte „Neue Session“, neben „Mit Optionen“. */
      withTemplate: 'Mit Vorlage',
      /** Worum es geht, unter dem Titel. */
      forTicket: (id: string, title: string) => `Für ${id} ${title}`,
      forFeature: (name: string) => `Im Feature „${name}“`,
      forNewTicket: 'Für das neue Ticket',
      forNewBug: 'Für den neuen Bug',
      forNewFeature: (name: string) => `Für das neue Feature „${name}“`,
      forWorktree: (name: string) => `Worktree · ${name}`,
      list: 'Vorlagen',
      origin: { repo: 'Repo', local: 'Lokal', builtin: 'Vorgabe' } satisfies Record<TemplateOrigin, string>,
      originHint: {
        repo: 'Liegt im Repository unter .minimap/templates/ und gilt für alle im Team.',
        local: 'Liegt nur auf diesem Rechner, im Benutzerdatenordner von Minimap.',
        builtin: 'Eingebaut; liegt noch nicht als Datei vor.'
      } satisfies Record<TemplateOrigin, string>,
      localPath: (file: string) => `(Benutzerdaten)/templates/${file}`,
      standard: 'Standard',
      prompt: 'Prompt',
      edited: 'Geändert',
      reset: 'Text zurücksetzen',
      moveTo: (column: string) => `Das Ticket wandert nach „${column}“.`,
      stays: 'Das Ticket bleibt in seiner Spalte.',
      start: 'Session starten',
      createAndStart: 'Anlegen und Session starten',
      /** Zweiter Knopf im Auswahldialog (session-templates/11): in den Dialog „Neue Session“ statt gleich starten. */
      withOptions: 'Mit Optionen…',
      /** Im Tooltip der Start-Knöpfe: Alt+Klick überspringt die Auswahl und öffnet „Neue Session“ mit der Standard-Vorlage. */
      altHint: 'Alt+Klick: mit Optionen',
      /** Derselbe Knopf in „Neues Ticket“, „Neuer Bug“ und „Neues Feature“: Angelegt wird zuerst. */
      createWithOptions: 'Anlegen, mit Optionen…',
      optionsHint:
        'Öffnet den Dialog „Neue Session“ mit diesem Prompt: Ordner, Worktree und Modell wählen, dann starten.',
      /** Titel der Auswahl für eine Session ohne Feature (Raster, Explorer). */
      sessionTitle: 'Neue Session mit Vorlage',
      /** Dort startet die Auswahl nicht, sondern öffnet „Neue Session“. */
      continue: 'Weiter',
      forFile: (path: string) => `Mit der Datei ${path}`,
      /** Mehrere markierte Dateien (session-templates/10). */
      forFiles: (count: number) => `Mit ${count} Dateien`,
      /** Erster Eintrag bei „Neue Session mit Datei…“. */
      none: 'Keine Vorlage',
      noneDescription: 'Nur die Datei im Prompt.',
      noneDescriptionFiles: 'Nur die Dateien im Prompt.'
    },
    // Abschnitt „Workflow › Vorlagen“ der Einstellungen (session-templates/06, app-rahmen/90).
    manage: {
      list: 'Vorlagen',
      add: 'Neue Vorlage',
      newName: 'Neue Vorlage',
      shadowed: 'von lokaler Vorlage überschrieben',
      offeredNowhere: 'nirgends angeboten',
      seed: 'Vorlagen anlegen …',
      seedQuestion: 'Wohin sollen die Vorgaben als Dateien?',
      seedRepo: 'Im Repository',
      seedLocal: 'Lokal',
      seedPlan: (where: string) => `So wird angelegt, in ${where}:`,
      seedCreate: 'wird angelegt',
      seedSkip: {
        exists: 'gibt es schon, bleibt',
        refused: 'abgelehnt: Ort oder Name taugt nicht',
        failed: 'gescheitert'
      },
      seedConfirm: 'Anlegen',
      seedCancel: 'Abbrechen',
      seedDone: (created: number, skipped: number) =>
        `${created === 1 ? '1 Vorlage angelegt' : `${created} Vorlagen angelegt`}${skipped ? `, ${skipped} ausgelassen` : ''}.`,
      seedFailed: (message: string) => `Anlegen gescheitert: ${message}`,
      seedAsk: (entries: string, where: string) =>
        `Das ist die erste Vorlage als Datei. Ohne die Vorgaben als Dateien gelten sie bei ${entries} nicht mehr. Die Vorgaben ${where} mit anlegen?`,
      seedAskRepo: 'im Repository',
      seedAskLocal: 'lokal',
      seedAskYes: 'Ja, mit anlegen',
      seedAskNo: 'Nein, nur diese Vorlage',
      seedAskCancel: 'Abbrechen',
      invalid: 'Dateien, die nicht taugen',
      name: 'Name',
      description: 'Beschreibung',
      entries: 'Einstiege',
      entryNames: {
        ticket: 'Ticket',
        'bug-ticket': 'Bug-Ticket',
        'new-ticket': 'Neues Ticket',
        'new-bug': 'Neuer Bug',
        'new-feature': 'Neues Feature',
        'feature-session': 'Session im Feature',
        'epic-session': 'Session im Epic',
        session: 'Session ohne Feature',
        worktree: 'Worktree zusammenführen',
        prototype: 'Prototyp erstellen',
        'auto-ticket': 'Autopilot: Ticket',
        'auto-bug-ticket': 'Autopilot: Bug-Ticket'
      } satisfies Record<TemplateEntry, string>,
      offer: (entry: string) => `An „${entry}“ anbieten`,
      standard: 'Standard',
      implicit: 'Standard, weil keine andere markiert ist',
      otherDefault: (name: string) => `Standard: ${name}`,
      noDefault: 'Standard: keine',
      overruled: (name: string) => `Für dich gilt die lokale „${name}“`,
      notOffered: 'nicht angeboten',
      makeDefault: 'Zum Standard machen',
      makeDefaultLabel: (entry: string) => `Für „${entry}“ zum Standard machen`,
      target: 'Zielspalte beim Start',
      targetWorkflow: (column: string) => `wie Workflow (${column})`,
      targetStays: 'Spalte bleibt',
      targetUnknown: (id: string) => `${id} (gibt es nicht, wie Workflow)`,
      storage: 'Gespeichert',
      storageRepo: 'Im Repo (für alle)',
      storageLocal: 'Lokal (nur für mich)',
      provider: 'Anbieter',
      providerDefault: 'Standard (wie App-Einstellung)',
      model: 'Modell',
      modelDefault: 'Standard',
      prompt: 'Prompt',
      file: 'Datei',
      remove: 'Vorlage löschen',
      removeQuestion: (name: string) => `„${name}“ löschen? Die Datei wird entfernt.`,
      removeConfirm: 'Löschen',
      keep: 'Behalten',
      saved: (name: string) => `Vorlage „${name}“ gespeichert.`,
      removed: (name: string) => `Vorlage „${name}“ gelöscht.`,
      changed: 'Die Datei hat sich außerhalb geändert oder ist verschwunden. Nichts überschrieben.',
      outside: 'Die Datei hat sich außerhalb geändert, während du sie bearbeitest.',
      reload: 'Neu laden',
      overwrite: 'Überschreiben',
      exists: 'Am Ziel gibt es schon eine Vorlage mit dieser ID. Nichts geschrieben.',
      refused: 'Der Ort führt aus dem Ordner hinaus, oder die ID taugt nicht.',
      failed: (message: string) => `Schreiben gescheitert: ${message}`,
      partial: (id: string, reason: string) => `Die Vorlage ist gespeichert, aber ${id} blieb, wie es war: ${reason}`,
      discardQuestion: (name: string) => `Änderungen an „${name}“ verwerfen?`,
      none: 'Wähl links eine Vorlage oder leg eine neue an.'
    },
    // Reiter des Abschnitts und Katalog „Variablen“ (cli-aufrufe/38); Beschreibungen unter `templateVariables`.
    tabs: { templates: 'Vorlagen', prompts: 'Prompt-Texte', variables: 'Variablen' },
    tabsLabel: 'Vorlagen, Prompt-Texte und Variablen',
    variables: {
      contexts: {
        ticket: 'Ticket',
        feature: 'Feature',
        epic: 'Epic',
        session: 'Session',
        worktree: 'Worktree',
        git: 'Git',
        environment: 'Umgebung',
        app: 'App',
        provider: 'Anbieter'
      },
      /** Orte ohne Einstieg der Vorlagen; die übrigen heißen wie ihr Einstieg. */
      uses: { start: 'Start', setup: 'Einrichtung', 'setup-agents': 'Agenten-Datei', cli: 'Aufruf' },
      columns: { variable: 'Variable', uses: 'Verfügbar in', example: 'Beispiel' },
      required: 'Pflicht',
      alias: 'Alias',
      empty: 'leer',
      more: (lines: number) => (lines === 1 ? '+1 Zeile' : `+${lines} Zeilen`),
      filter: 'Filtern',
      allUses: 'Überall',
      usesFilter: 'Verfügbar in',
      count: (shown: number, total: number) => (shown === total ? `${total} Variablen` : `${shown} von ${total}`),
      noHits: 'Keine Treffer',
      ticket: (title: string) => `Ticket: ${title}`,
      noTicket: 'Kein Ticket gewählt',
      noRepository: 'Kein Git-Repository',
      /** Unter dem Prompt einer Vorlage. */
      inPrompt: 'Variablen',
      unknown: 'unbekannt',
      elsewhere: 'gilt hier nicht',
      baustein: 'Baustein'
    }
  },
  // Woher die Workflow-Konfiguration kommt (workflow-board/41).
  configSource: {
    repo: 'Liegt im Repository: `.minimap/workflow.json`',
    local: 'Nur auf diesem Rechner',
    storeInRepo: 'Im Repository speichern',
    storing: 'Wird gespeichert …',
    stored: 'Die Konfiguration liegt jetzt in `.minimap/workflow.json`.',
    exists: '`.minimap/workflow.json` gibt es schon. Sie gilt jetzt und bleibt unverändert.',
    refused: 'Der Ordner `.scratch` führt aus diesem Ordner hinaus; Minimap speichert dort nichts.',
    changed: '`.minimap/workflow.json` wurde inzwischen geändert. Minimap hat nichts geschrieben.',
    /** Die Konfiguration änderte sich außerhalb, während der Entwurf auf der Seite Einstellungen geändert ist. */
    changedWhileEditing: 'Die Konfiguration wurde außerhalb geändert.',
    reload: 'Neu laden',
    keepEditing: 'Weiter bearbeiten',
    /** Ein Wort für Screenreader vor der Zeile. */
    label: 'Ort der Konfiguration',
    problem: {
      invalid: '`.minimap/workflow.json` lässt sich nicht lesen. Es gilt die Konfiguration auf diesem Rechner.',
      version:
        '`.minimap/workflow.json` stammt aus einer neueren Minimap. Es gilt die Konfiguration auf diesem Rechner.'
    }
  },
  // Verknüpfen von Sessions mit Tickets.
  links: {
    linkTo: 'Mit Ticket oder Feature verknüpfen …',
    linked: (id: string) => `Die Session ist jetzt mit ${id} verknüpft.`,
    unlinked: 'Die Session ist nicht mehr verknüpft.',
    unlinkFailed: 'Die bisherige Verknüpfung ließ sich nicht lösen.',
    relinkFailed: 'Die neue Verknüpfung ließ sich nicht schreiben; die bisherige bleibt.',
    pending: (count: number) =>
      count === 1 ? '1 Verknüpfung steht noch aus.' : `${count} Verknüpfungen stehen noch aus.`,
    discard: 'Verwerfen',
    /** Knopf an Kachel und Kopf einer Session ohne Ticket. */
    link: 'Verknüpfen …',
    /** Titel der Auswahl „Mit Ticket oder Feature verknüpfen“. */
    pickTitle: 'Mit Ticket oder Feature verknüpfen',
    /** Titel der Auswahl, wenn die Session schon hängt (sessions/55). */
    changeTitle: 'Verknüpfung ändern',
    change: 'Verknüpfung ändern …',
    current: (where: string) => `Jetzt: ${where}`,
    unlink: 'Verknüpfung lösen',
    pickHint: 'Die Session kommt an das Ticket oder Feature; die Spalte eines Tickets bleibt.',
    filter: 'Tickets und Features filtern',
    none: 'Kein laufendes Feature in diesem Ordner.',
    noMatch: (query: string) => `Nichts passt zu „${query}“.`,
    /** An der Session, deren Verknüpfung scheiterte. */
    failed: (id: string) => `${id} nicht verknüpft`,
    failedTitle: (id: string) => `Die Verknüpfung mit ${id} ist gescheitert. Die Session läuft weiter.`
  }
}
