/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Einstellungen, Vorlagen und Konfigurationsquelle. */
import type { TemplateEntry, TemplateOrigin } from '../../../workflow/templates'

export const settings = {
  config: {
    title: 'Workflow konfigurieren',
    // Reiter des Dialogs (session-templates/06).
    tabs: 'Bereiche',
    tabWorkflow: 'Workflow',
    tabTemplates: 'Vorlagen',
    intro: (folder: string) => (folder ? `Gilt für den Ordner ${folder}.` : 'Gilt für diesen Ordner.'),
    folder: 'Basisordner',
    root: 'Pfad im Ordner',
    rootHint: 'Relativer Pfad im Ordner, etwa .scratch oder docs/features.',
    rootOk: 'Ordner gefunden.',
    columns: 'Spalten und Reihenfolge',
    columnName: (position: number) => `Name der Spalte ${position}`,
    columnColor: (position: number) => `Farbe der Spalte ${position}`,
    left: (title: string) => `${title} nach links`,
    right: (title: string) => `${title} nach rechts`,
    remove: (title: string) => `${title} entfernen`,
    removeBlocked: (title: string) => `${title} enthält Tickets mit stage oder wird gebraucht`,
    // Warum eine Spalte bleiben muss: sichtbar an der Zeile und am Knopf.
    keepReason: {
      closed: 'Abschlussspalte',
      used: 'hat Tickets',
      minimum: 'mindestens zwei Spalten'
    },
    keepReasonLong: {
      closed: (title: string) => `${title} bleibt: Hier stehen die geschlossenen Tickets.`,
      used: (title: string) => `${title} bleibt: Offene Tickets stehen per stage in dieser Spalte.`,
      minimum: (title: string) => `${title} bleibt: Ein Board braucht mindestens zwei Spalten.`
    },
    colorButton: (position: number, color: string) => `Farbe der Spalte ${position}: ${color}`,
    addColumn: 'Spalte hinzufügen',
    newColumn: 'Neue Spalte',
    mapping: 'Status-Zuordnung',
    fallback: 'Fehlender oder unbekannter Status',
    session: 'Session-Start',
    target: 'Vorgeschlagene Zielspalte',
    keepColumn: 'Spalte beibehalten',
    targetHint:
      'Gilt für Vorlagen ohne eigene Zielspalte. Die erste Nachricht einer Session steht in den Vorlagen (Reiter „Vorlagen“).',
    ticketSession: 'Bei „Neues Ticket“ gleich eine Session starten',
    ticketSessionHint:
      'Startet am neuen Ticket eine Session mit der Standard-Vorlage und verknüpft sie. Das ist die Vorgabe für den Haken im Dialog „Neues Ticket“; ohne entsteht nur die Datei.',
    featureSession: 'Bei „Neues Feature“ gleich eine Session starten',
    featureSessionHint:
      'Legt das Ticket „Erstes Konzept“ an und startet daran eine Session, die dich nach dem Feature fragt. Ohne Haken entstehen nur Ordner und Dateien.',
    /** Voreinstellung und Ort der Worktrees je Ordner (worktree-management/05). */
    worktrees: 'Worktrees',
    worktreeDefault: 'Neue Sessions in einem Worktree starten',
    worktreeLocation: 'Ort der Worktrees',
    /** Der Ort ab Werk, als Platzhalter des leeren Felds. */
    worktreeLocationDefault: (folder: string) => `../${folder}.worktrees`,
    /** Erteilte Zustimmungen zur Vorbereitung (Q34), entziehbar (worktree-management/19). */
    setupApproval: 'Zugelassene Befehle der Vorbereitung',
    revokeSetupApproval: 'Zustimmung entziehen',
    cancel: 'Abbrechen',
    save: 'Speichern',
    saved: 'Workflow-Einstellungen gespeichert.',
    // Neugestaltung des Dialogs „Workflow konfigurieren“
    columnsHint:
      'Reihenfolge wie im Board, von links nach rechts. Die Kennung in Mono steht in den Tickets (`stage`) und bleibt beim Umbenennen gleich.',
    columnCount: (count: number, max: number) => `${count} von ${max} Spalten`,
    closedColumn: 'Geschlossen',
    mappingHint:
      'Ein Ticket steht in der Spalte, in die du es geschoben hast (`stage`), sonst in der Spalte seines Status. Geschlossene Tickets (`resolved`) stehen immer in der Abschlussspalte.',
    blockedRoot: 'Prüf den Basisordner, um zu speichern.',
    blockedTitle: 'Jede Spalte braucht einen Namen.',
    // Schließen mit ungespeicherten Änderungen: erst fragen.
    discardQuestion: 'Änderungen verwerfen?',
    keepEditing: 'Weiter bearbeiten',
    discard: 'Verwerfen'
  },
  // Vorlagen in „Workflow konfigurieren“.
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
    // Reiter „Vorlagen“ in „Workflow konfigurieren“ (session-templates/06).
    manage: {
      intro:
        'Jede Vorlage ist eine Datei: im Repository unter .minimap/templates/ für alle, oder lokal nur für dich. Eine lokale gilt für dich an Stelle einer Repo-Vorlage gleicher ID.',
      list: 'Vorlagen',
      add: 'Neue Vorlage',
      newName: 'Neue Vorlage',
      shadowed: 'von lokaler Vorlage überschrieben',
      defaultFor: (entries: string) => `Standard für ${entries}`,
      offeredNowhere: 'nirgends angeboten',
      builtinOnly:
        'Noch keine Vorlage liegt als Datei vor; es gelten die eingebauten Vorgaben. Bearbeiten und Speichern legt eine davon als Datei an.',
      builtinRest: 'Vorgaben gelten nur noch für Einstiege, die keine Datei-Vorlage anbietet.',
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
      invalidHint:
        'Sie fehlen in der Auswahl: ohne Frontmatter, mit ungültigem Namen, nicht UTF-8, größer als 1 MB oder mit einem Prompt über 10.000 Zeichen.',
      name: 'Name',
      description: 'Beschreibung',
      descriptionHint: 'steht in der Auswahl',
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
      promptHint:
        'Platzhalter für Tickets: {{datei}}, {{spezifikation}}, {{referenzen}}, {{auftrag}}, {{ticket}}; für Features: {{name}}, {{ordner}}, {{spezifikation}}, {{beschreibung}}, {{ticket}}; für Sessions ohne Feature nur {{datei}} (die Datei aus dem Explorer, sonst leer). Skills direkt in den Text schreiben, etwa `/tdd`.',
      file: 'Datei',
      remove: 'Vorlage löschen',
      removeQuestion: (name: string) => `„${name}“ löschen? Die Datei wird entfernt.`,
      removeConfirm: 'Löschen',
      keep: 'Behalten',
      save: 'Vorlage speichern',
      saveAsFile: 'Als Datei speichern',
      close: 'Schließen',
      saved: (name: string) => `Vorlage „${name}“ gespeichert.`,
      removed: (name: string) => `Vorlage „${name}“ gelöscht.`,
      shadowedNote: 'Für dich gilt die lokale Vorlage gleicher ID. Andere im Team sehen diese hier.',
      shadowingNote: 'Diese lokale Vorlage hat die ID einer Repo-Vorlage und gilt für dich an ihrer Stelle.',
      builtinNote: 'Eingebaute Vorgabe. Speichern legt sie als Datei an.',
      blockedName: 'Die Vorlage braucht einen Namen.',
      blockedPrompt: 'Der Prompt darf nicht leer sein.',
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
    }
  },
  // Woher die Workflow-Konfiguration kommt (workflow-board/41).
  configSource: {
    repo: 'Liegt im Repository: `.minimap/workflow.json`',
    repoHint: 'Gilt für alle im Team. Speichern schreibt diese Datei.',
    local: 'Nur auf diesem Rechner',
    localHint: 'Im Repository gespeichert gilt sie für alle, die den Ordner mit Minimap öffnen.',
    storeInRepo: 'Im Repository speichern',
    storing: 'Wird gespeichert …',
    stored: 'Die Konfiguration liegt jetzt in `.minimap/workflow.json`.',
    exists: '`.minimap/workflow.json` gibt es schon. Sie gilt jetzt und bleibt unverändert.',
    /** Neben „Im Repository speichern“, solange der Entwurf geändert ist. */
    storeDirty: 'Legt den gespeicherten Stand an; deine Änderungen hier schreibt danach „Speichern“ in die Datei.',
    refused: 'Der Ordner `.scratch` führt aus diesem Ordner hinaus; Minimap speichert dort nichts.',
    changed: '`.minimap/workflow.json` wurde inzwischen geändert. Minimap hat nichts geschrieben.',
    /** Die Konfiguration änderte sich, während der Dialog offen war und der Entwurf geändert ist. */
    changedWhileEditing: 'Die Konfiguration wurde geändert, während dieser Dialog offen war.',
    changedChoice:
      '„Neu laden“ zeigt den neuen Stand und verwirft deine Änderungen. Bearbeitest du weiter, ersetzt „Speichern“ den neuen Stand.',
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
