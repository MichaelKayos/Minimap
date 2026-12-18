/** Texte: siehe ../../index.ts. Abschnitt `workflow`: Sessions, Status, Rückgängig und Menüs. */
import type { SessionPhase } from '../../../workflow/board'

export const session = {
  /** Rückfrage am Start-Knopf, wenn am Ticket schon eine Session läuft (session-templates/11). */
  startQuestion: {
    title: (id: string) => `${id} hat schon eine laufende Session`,
    text: (session: string, status: string) =>
      `Die Session „${session}“${status ? ` (${status})` : ''} hängt an diesem Ticket und läuft noch. Zu ihr wechseln oder trotzdem eine neue starten?`,
    open: 'Zur Session wechseln',
    startNew: 'Trotzdem neue starten'
  },
  start: {
    preset: (id: string) => `Aus Ticket ${id}`,
    move: (column: string) => `Ticket nach „${column}“ verschieben`,
    alreadyLinked: 'Dieses Ticket hat bereits eine verknüpfte Session.',
    /** Untertitel im Dialog „Neue Session“: „Triagieren · #02“. */
    subtitle: (action: string, id: string) => `${action} · ${id}`
  },
  session: {
    ticket: (id: string, title: string) => `Ticket ${id}: ${title}`,
    openTicket: (id: string) => `Ticket ${id} im Board öffnen`,
    /** Tooltip des Ticket-Chips an Kachel und Kopf: Feature voll ausgeschrieben. */
    ticketIn: (feature: string, id: string, title: string) => `${feature} · Ticket ${id}: ${title}`,
    openTicketIn: (feature: string, id: string) => `Ticket ${id} aus ${feature} im Board öffnen`,
    /** Chip einer Session am Feature selbst (sessions/54). */
    featureOf: (feature: string) => `Feature ${feature}`,
    openFeature: (feature: string) => `Board von ${feature} öffnen`
  },
  // Phase: was eine Session mit dem Ticket tut (`sessionPhase`). Name des Starts und ein Satz dazu.
  phase: {
    action: {
      triage: 'Triagieren',
      clarify: 'Klären',
      human: 'Begleiten',
      build: 'Umsetzen',
      review: 'Nachprüfen'
    } satisfies Record<SessionPhase, string>,
    explain: {
      triage: 'Diese Session triagiert das Ticket und setzt es nicht um.',
      clarify: 'Diese Session fragt dich nach den fehlenden Angaben und setzt das Ticket nicht um.',
      human: 'Diese Session begleitet dich; umsetzen wirst du das Ticket selbst.',
      build: 'Diese Session setzt das Ticket um und prüft die Abnahmekriterien.',
      review:
        'Die Session prüft Kriterien und Belege und gibt ein Urteil ab. Du entscheidest, ob du das Ticket schließt.'
    } satisfies Record<SessionPhase, string>
  },
  // Status als Wörter; der Tracker-Wert steht im Tooltip und in den Details.
  statusWords: {
    'needs-triage': 'ungeklärt',
    'needs-info': 'wartet auf Angaben',
    'ready-for-agent': 'bereit für Agent',
    'ready-for-human': 'für Menschen',
    claimed: 'in Arbeit',
    resolved: 'erledigt',
    wontfix: 'verworfen',
    archived: 'archiviert'
  } as Record<string, string>,
  statusMeanings: {
    'needs-triage': 'Ein Mensch muss das Ticket noch einschätzen.',
    'needs-info': 'Wartet auf weitere Angaben, bevor es weitergeht.',
    'ready-for-agent': 'Vollständig beschrieben, bereit für einen Agenten.',
    'ready-for-human': 'Muss ein Mensch umsetzen.',
    claimed: 'Jemand arbeitet gerade daran.',
    resolved: 'Fertig: alle Kriterien geprüft.',
    wontfix: 'Wird nicht umgesetzt.',
    archived: 'Archiviert: Niemand arbeitet daran.'
  } as Record<string, string>,
  /** Tooltip am Statuswort: Bedeutung und Tracker-Wert. */
  statusTitle: (meaning: string, token: string) => (meaning ? `${meaning} Status: ${token}` : `Status: ${token}`),
  /** Ein Status, den der Katalog nicht kennt, steht als Tracker-Wert da. */
  unknownStatus: (token: string) => token,
  // Warum ein Ticket nicht verschoben oder gestartet werden kann.
  moveRefusal: {
    closed: 'Geschlossene und archivierte Tickets bleiben, wo sie sind.',
    column: 'In diese Spalte kann das Ticket nicht.',
    triage: 'Erst triagieren'
  },
  moveRefusalHint: {
    triage: 'Ungeklärte Tickets stehen in der Spalte ihres Status, bis eine Triage ihn ändert.'
  },
  startRefusal: {
    closed: 'Das Ticket ist geschlossen.',
    archived: 'Das Ticket ist archiviert.',
    wontfix: 'Das Ticket wird nicht umgesetzt (wontfix).',
    blocked: 'Starten geht, wenn alle Abhängigkeiten aufgelöst sind.',
    sunset: 'Das Feature ist eingestellt.'
  },
  // Rückgängig nach dem Verschieben.
  undo: {
    action: 'Rückgängig',
    undone: (id: string, column: string) => `${id} ist wieder in „${column}“.`
  },
  // Ein geschlossenes Ticket wieder öffnen.
  reopen: {
    action: 'Wieder öffnen',
    hint: (previous: string) =>
      previous
        ? `Holt den Status vor dem Schließen zurück: ${previous}.`
        : 'Ohne gemerkten Status wird das Ticket needs-triage.',
    done: (id: string) => `${id} ist wieder offen.`
  },
  // Wiederbeleben: Tickets aus sunset_from zurücksetzen.
  restore: {
    option: (count: number) =>
      count === 1
        ? '1 Ticket, das beim Einstellen wontfix wurde, wieder öffnen'
        : `${count} Tickets, die beim Einstellen wontfix wurden, wieder öffnen`,
    hint: 'Gilt für Tickets, die beim Einstellen wontfix wurden und es noch sind.',
    none: 'Kein Ticket wurde beim Einstellen auf wontfix gesetzt.',
    confirm: 'Wiederbeleben',
    busy: 'Wird wiederbelebt …',
    failed: (message: string, count: number) =>
      `Wiederbeleben ist nur teilweise gelungen: ${message.replace(/\.$/u, '')}. Das Feature ist wieder aktiv, ${count === 1 ? '1 Ticket ist' : `${count} Tickets sind`} schon zurückgesetzt. Ein zweiter Versuch macht weiter.`
  },
  // Was dich braucht: Zähler für Features, Board und den Knopf „Features“.
  needsYou: {
    word: 'braucht dich',
    count: (count: number) => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
    running: (count: number) => (count === 1 ? '1 läuft' : `${count} laufen`),
    featuresButton: (count: number) =>
      count === 1 ? 'Feature Backlog: 1 Ticket braucht dich' : `Feature Backlog: ${count} Tickets brauchen dich`,
    label: 'Sessions an Tickets'
  },
  // Eine nicht gespeicherte Änderung: was sie war und was man tun kann.
  change: {
    stage: (column: string) => `nach „${column}“ verschieben`,
    criterion: (label: string, checked: boolean) =>
      checked ? `Kriterium „${label}“ abhaken` : `Haken bei „${label}“ entfernen`,
    criterionPlan: (label: string) => `Prüfplan für „${label}“ ändern`,
    addCriterion: (label: string) => `Kriterium „${label}“ hinzufügen`,
    removeCriterion: (label: string) => `Kriterium „${label}“ entfernen`,
    resolve: 'Ticket schließen',
    reopen: 'Ticket wieder öffnen',
    archive: 'Ticket archivieren',
    restore: 'Ticket wiederherstellen',
    addReference: (path: string) => `${path} verknüpfen`,
    removeReference: (path: string) => `Verknüpfung mit ${path} entfernen`,
    linkSession: 'Session verknüpfen',
    unlinkSession: 'Verknüpfung lösen',
    status: (word: string) => `Status auf „${word}“ setzen`
  },
  pending: {
    conflict: (change: string) =>
      `Nicht gespeichert: ${change}. Die Datei wurde inzwischen geändert; Minimap hat nichts geschrieben und zeigt jetzt den aktuellen Stand.`,
    failed: (change: string, message: string) => `Nicht gespeichert: ${change}. ${message}`,
    reapply: 'Auf neuem Stand anwenden',
    retry: 'Erneut speichern',
    discard: 'Meine Änderung verwerfen',
    elsewhere: (id: string, change: string) => `Änderung an ${id} nicht gespeichert: ${change}.`,
    openTicket: 'Ticket öffnen'
  },
  // Abschnitte eines Tickets in der Übersicht.
  sections: {
    brief: 'Auftrag',
    comments: 'Kommentare',
    commentsCount: (count: number) => `Kommentare (${count})`
  },
  // Status von Hand setzen, in der Status-Zeile der Details (workflow-board/43).
  statusMenu: {
    label: 'Status ändern',
    /** Name des Menüs für Screenreader, mit dem aktuellen Wort. */
    menu: (word: string) => `Status: ${word}. Status ändern`,
    current: 'aktuell',
    hint: 'Die Karte folgt dem Status in seine Spalte; ein Kommentar hinter dem Status bleibt.',
    closedHint: 'Geschlossene und archivierte Tickets ändern ihren Status über „Wieder öffnen“ und „Wiederherstellen“.',
    done: (id: string, word: string) => `${id} ist jetzt „${word}“.`
  },
  cancel: 'Abbrechen'
}
