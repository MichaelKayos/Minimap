import { designSystems } from './studio-design-systems'
import { handoffDocument } from './studio-handoff-document'
import { sessionDialogs } from './sessionDialogs'
import { dialogs } from './dialogs'
/** Der Reiter „Studio“ der Seitenleiste und seine Dialoge (design-studio/08, Q7, Q8, Q17). */
import type { StudioWriteReason } from '../../studio/model'
import type { NoteReview } from '../../studio/note'
import type { GroupWord, TargetWord } from '../../studio/reanchor'
import type { StudioFileReason } from '../../studio/prototype-file'
import type { DevUrlReason } from '../../studio/source'
import type { StudioRefusal } from '../../studio/studio-refusal'
import type { ApprovalEnd, ApproveReason, CHECK_OFF_REASONS, CheckScope } from '../../studio/check-tab'

export const studio = {
  designSystems,
  /** Name der Kern-Erweiterung in der Liste der Erweiterungen (erweiterungen/36). */
  title: 'Design-Studio',
  /** Name des Ribbon-Bereichs, seiner Kopfzeile und unter „Gehe zu“ (erweiterungen/36). */
  area: 'Studio',
  /** Esc im Studio (`studio-escape`, design-studio/09); in der Übersicht der Kürzel mit „Studio“ (`area`). */
  leaveMode: 'Markieren beenden',
  heading: 'Prototypen',
  add: 'Prototyp hinzufügen',
  empty: 'Keine Prototypen',
  unset: (count: number) => `Nicht eingerichtet (${count})`,
  noSource: 'ohne Quelle',
  noSession: 'ohne Session',
  openNotes: (count: number) => (count === 1 ? '1 offen' : `${count} offen`),
  newer: 'Mit neuerer Version gespeichert',
  /**
   * Die Herkunft eines Prototyps aus einer Frage der Entscheidungen (agent-driven-interactions/20); das Studio zeigt sie,
   * darum steht sie in seinem Katalog.
   */
  origin: (version: number, at: string) => `Aus Version ${version}, ${at}`,
  /** Mit dem Titel der Ausgangsfrage. */
  originOf: (title: string, version: number, at: string) => `Aus „${title}“, Version ${version}, ${at}`,
  problems: (count: number) => (count === 1 ? '1 Datei fehlerhaft' : `${count} Dateien fehlerhaft`),
  problem: {
    conflicted: 'Konflikt in der Datei',
    'invalid-format': 'Kein gültiges JSON',
    'invalid-fields': 'Ungültige Felder'
  } satisfies Record<StudioFileReason, string>,
  menu: {
    label: (name: string) => `Aktionen für ${name}`,
    plusLabel: 'Prototyp hinzufügen',
    open: 'Öffnen',
    assign: 'Session zuordnen …',
    change: 'Session wechseln …',
    newSession: 'Neue Session …',
    chooseDesignSystem: 'Designsystem wählen …',
    remove: 'Entfernen',
    addDevUrl: 'Dev-URL hinzufügen …',
    create: 'Prototyp erstellen …',
    /** Steht nur, solange die Entscheidungen laufen (agent-driven-interactions/20). */
    offer: 'Zur Entscheidung stellen …'
  },
  /** Die rechte Seitenleiste im Studio (design-studio/16). */
  sidebar: {
    noSession: 'Keine Session',
    openInPane: 'Im Feld öffnen'
  },
  remove: {
    title: (name: string) => `„${name}“ entfernen?`,
    action: 'Entfernen'
  },
  devUrl: {
    title: 'Dev-URL hinzufügen',
    name: 'Name',
    address: 'Adresse',
    save: 'Speichern und öffnen',
    cancel: 'Abbrechen',
    reasons: {
      invalid: 'Keine Adresse mit http',
      'not-loopback': 'Nur localhost oder 127.0.0.1',
      credentials: 'Ohne Name und Kennwort',
      query: 'Ohne Query und Fragment'
    } satisfies Record<DevUrlReason, string>
  },
  assign: {
    title: 'Session zuordnen',
    none: 'Keine Sessions',
    assign: 'Zuordnen',
    cancel: 'Abbrechen'
  },
  start: {
    pending: 'Session gestartet. Zuordnung im Studio ausstehend.',
    conflict: (name: string, session: string) =>
      `Session ${session} gestartet. Die Zuordnung für „${name}“ hat sich inzwischen geändert und bleibt erhalten. Du kannst im Studio über das Menü des Prototyps eine Session auswählen.`,
    retry: 'Zuordnung erneut versuchen',
    createName: 'Prototyp',
    prompt: (name: string, source: string) => `Arbeite am Prototyp „${name}“ (${source}).`
  },
  /** Die Rückmeldungen (design-studio/15, Clickdummy C10). */
  notes: {
    heading: (count: number) => `Rückmeldungen (${count})`,
    chat: 'Chat',
    tabs: 'Rechte Seitenleiste',
    close: 'Spalte schließen',
    scope: { label: 'Umfang', page: 'Diese Seite', prototype: 'Ganzer Prototyp', all: 'Alle Prototypen' },
    status: { label: 'Status', active: 'Offen und zur Prüfung', done: 'Erledigt', all: 'Alle' },
    search: 'Suchen',
    searchLabel: 'In Kommentaren suchen',
    count: (count: number) => (count === 1 ? '1 Rückmeldung' : `${count} Rückmeldungen`),
    hiddenSelected: (count: number) => `${count} gewählt, ausgeblendet`,
    selected: (count: number) => `${count} gewählt`,
    empty: 'Keine Rückmeldungen',
    noMatch: 'Keine passenden Rückmeldungen',
    choose: (no: string) => `Rückmeldung ${no} wählen`,
    review: { open: 'offen', 'in-review': 'zur Prüfung', resolved: 'erledigt' } satisfies Record<NoteReview, string>,
    ambiguous: 'mehrdeutig',
    area: 'Bereich',
    targets: (count: number) => (count === 1 ? '1 Ziel' : `${count} Ziele`),
    /** Zustand je Rückmeldung (Gruppe) und je Ziel nach dem Wiederfinden (design-studio/19, S13). */
    anchor: {
      group: {
        attached: 'Ziel gefunden',
        hidden: 'verborgen',
        suggested: 'Vorschlag',
        ambiguous: 'mehrdeutig',
        missing: 'Ziel fehlt',
        unsupported: 'Nicht unterstützt',
        partial: 'teilweise zugeordnet'
      } satisfies Record<GroupWord, string>,
      target: {
        attached: 'gefunden',
        hidden: 'verborgen',
        suggested: 'Vorschlag',
        ambiguous: 'mehrdeutig',
        missing: 'fehlt',
        unsupported: 'nicht unterstützt'
      } satisfies Record<TargetWord, string>,
      targets: 'Ziele',
      accept: 'Übernehmen',
      acceptLabel: (target: string) => `Vorschlag für ${target} übernehmen`,
      candidates: (target: string) => `Kandidaten für ${target}`,
      assign: (candidate: string) => `${candidate} zuordnen`,
      unavailable: 'Seite antwortet nicht'
    },
    revision: (revision: number) => `r${revision}`,
    newer: 'Mit neuerer Version gespeichert',
    replaced: 'Von außen geändert',
    restoreMine: 'Meine Fassung wiederherstellen',
    saved: 'Gespeichert',
    openInEditor: 'Im Editor öffnen',
    actions: (no: string) => `Aktionen für Rückmeldung ${no}`,
    edit: 'Bearbeiten',
    resolve: 'Erledigen',
    reopen: 'Wieder öffnen',
    delete: 'Löschen …',
    remove: { title: (no: string) => `Rückmeldung ${no} löschen?`, action: 'Löschen' },
    marker: (no: string, more: number) => (more ? `Rückmeldung ${no} und ${more} weitere` : `Rückmeldung ${no}`),
    editor: {
      fresh: 'Neue Rückmeldung',
      edit: (no: string) => `Rückmeldung ${no} bearbeiten`,
      route: 'Route',
      viewport: 'Viewport',
      target: 'Ziel',
      targetNamed: (role: string, name: string) => `${role} „${name}“`,
      comment: 'Kommentar',
      chars: (count: number) => `${count} / 2.000`,
      save: 'Speichern',
      cancel: 'Verwerfen',
      discardFailed: 'Entwurf nicht verworfen. Die lokale Änderung konnte nicht gespeichert werden.',
      retryDiscard: 'Erneut verwerfen',
      areaAt: (width: number, height: number, x: number, y: number) => `Bereich ${width} × ${height} bei ${x}, ${y}`,
      changed: (revision: number) => `Inzwischen geändert · r${revision}`,
      loadCurrent: 'Aktuellen Stand laden',
      saveAsNew: 'Als neue Rückmeldung speichern',
      gone: 'Inzwischen gelöscht',
      restore: 'Wiederherstellen'
    }
  },
  /** Auftrag und Zustellung an eine Terminal-Session (design-studio/17, Q10, N2, N5). */
  handoff: {
    /** Rückfrage vor dem Beenden oder Abschalten (erweiterungen/36): Aufträge, die warten oder gerade getippt werden. */
    closing: (count: number) =>
      count === 1
        ? '1 Auftrag des Studios wird nicht zugestellt.'
        : `${count} Aufträge des Studios werden nicht zugestellt.`,
    create: 'Auftrag erstellen …',
    heading: 'Auftrag',
    back: 'Zurück zur Liste',
    session: 'Session',
    noSession: 'Keine Session zugeordnet',
    file: 'Datei',
    instruction: 'Anweisung',
    defaultInstruction: (name: string) => `Überarbeite ${name} nach diesen Rückmeldungen.`,
    items: (count: number) => `Rückmeldungen (${count})`,
    tooMany: (count: number) => `Höchstens 10 Rückmeldungen je Auftrag (${count} gewählt)`,
    text: 'Text der Datei',
    cancel: 'Abbrechen',
    send: 'Senden',
    enqueue: 'Einreihen',
    resumeAndSend: 'Fortsetzen und senden',
    hold: 'Zurückhalten',
    discard: 'Verwerfen',
    ended: 'Session beendet',
    assigned: 'zugewiesen',
    /** Ergebnis an der Rückmeldung (design-studio/18, N3, N4, N11). */
    agentNote: (handoff: string) => `Agentennotiz · ${handoff}`,
    noAgentNote: 'Keine Agentennotiz',
    checked: { tab: 'im Prüftab geprüft', none: 'nicht geprüft' },
    result: { change: 'Änderung', files: 'Dateien', check: 'Prüfung', open: 'Offen' },
    outcome: { interrupted: 'Lauf unterbrochen', unknown: 'Ergebnis unbekannt' },
    sentItems: 'Rückmeldungen im Auftrag',
    sentRevision: (revision: number) => `gesendet r${revision}`,
    current: (revision: number) => `Aktuelle Fassung · r${revision}`,
    /** Wie das Ergebnis zurückkommt und warum ein Aufruf abgewiesen wurde (design-studio/24, N4, N15). */
    way: { tool: 'Ergebnis über report_result', file: 'Ergebnis über die Datei' },
    fileReasons: { 'not-studio-started': 'nicht aus dem Studio gestartet', unavailable: 'Werkzeug nicht verfügbar' },
    refused: (reason: string) => `abgewiesen: ${reason}`,
    refusals: {
      'unknown-token': 'Token unbekannt',
      'no-token': 'ohne Token',
      replay: 'Token schon eingelöst',
      'already-bound': 'schon verbunden',
      'not-bound': 'nicht eingelöst',
      expired: 'Token abgelaufen',
      revoked: 'widerrufen',
      superseded: 'ersetzt',
      'wrong-environment': 'andere Umgebung',
      'foreign-session': 'fremde Session',
      'outside-environment': 'Datei außerhalb der Umgebung',
      invalid: 'ungültige Angaben',
      gone: 'Auftragsdatei fehlt',
      busy: 'Auftragsdatei gerade in Arbeit',
      failed: 'Auftragsdatei nicht schreibbar',
      'unknown-tool': 'unbekanntes Werkzeug',
      'gateway-unreachable': 'Minimap nicht erreichbar',
      'gateway-gone': 'Verbindung zu Minimap beendet',
      'no-approval': 'keine Prüftab-Freigabe',
      'approval-expired': 'Freigabe abgelaufen',
      'approval-revoked': 'Freigabe beendet',
      'outside-scope': 'braucht „Lesen und testen“',
      'no-check-tab': 'kein Prüftab offen',
      'no-prototype': 'kein Prototyp der Session',
      'ambiguous-prototype': 'mehrere Prototypen, keiner gewählt',
      'no-window': 'kein Fenster der Umgebung offen',
      'draft-open': 'Entwurf im Studio offen',
      'view-failed': 'Ansicht nicht geöffnet',
      'no-view': 'keine Ansicht offen'
    } satisfies Record<StudioRefusal, string>,
    missingFile: 'Datei nicht gefunden',
    state: { waiting: 'Wartet', sent: 'Gesendet', held: 'Zurückgehalten', discarded: 'Verworfen' },
    reasons: {
      queued: 'Es wartet schon ein Auftrag',
      changed: 'Rückmeldung inzwischen geändert',
      gone: 'Nicht mehr da',
      other: 'Nicht angelegt'
    },
    /** Der Text der Auftragsdatei und der getippte Verweis. */
    document: handoffDocument
  },
  /** Der Prüftab und seine Freigabe (design-studio/20, Konzept §8, N15). */
  check: {
    title: 'Prüftab freigeben',
    open: 'Prüftab freigeben …',
    again: 'Neu freigeben …',
    approve: 'Freigeben',
    cancel: 'Abbrechen',
    revoke: 'Widerrufen',
    show: 'Zum Prüftab',
    newSession: 'Neue Session …',
    facts: {
      session: 'Session',
      prototype: 'Prototyp',
      source: 'Quelle',
      duration: 'Dauer',
      durationValue: '15 Minuten',
      storage: 'Speicher',
      storageValue: 'frisch, ohne Anmeldungen'
    },
    scopeLabel: 'Umfang',
    scope: { observe: 'Nur beobachten', test: 'Lesen und testen' } satisfies Record<CheckScope, string>,
    tab: 'Prüftab',
    active: 'aktiv',
    until: (time: string) => `bis ${time}`,
    ended: 'Zugriff beendet',
    ends: {
      revoked: 'widerrufen',
      expired: 'abgelaufen',
      identity: 'Session beendet',
      tab: 'Prüftab geschlossen'
    } satisfies Record<ApprovalEnd, string>,
    off: 'nicht verfügbar',
    offReasons: {
      'not-studio-started': 'nicht aus dem Studio gestartet',
      unavailable: 'Werkzeug nicht verfügbar',
      'provider-pending': 'für diesen Anbieter noch nicht',
      'no-mcp': 'Anbieter ohne MCP'
    } satisfies Record<(typeof CHECK_OFF_REASONS)[number], string>,
    reasons: {
      'no-check-tab': 'Prüftab nicht offen',
      'no-identity': 'Session nicht verbunden',
      tab: 'Prüftab nicht geöffnet'
    } satisfies Record<ApproveReason | 'tab', string>,
    /** Ein App-geprüfter Beleg (N4): was, ob erfüllt, Herkunft, Zeit, Viewport. */
    evidence: {
      heading: 'Belege aus dem Prüftab',
      visible: (name: string) => `„${name}“ sichtbar`,
      route: (route: string) => `Route ${route}`,
      capture: 'Aufnahme',
      passed: 'erfüllt',
      failed: 'nicht erfüllt',
      viewport: (width: number, height: number) => `${width} × ${height}`
    }
  },
  /** „Im Studio öffnen“ im Explorer und am Ticket. */
  openInStudio: dialogs.entryMenu.openInStudio,
  failed: 'Studio',
  reasons: {
    changed: 'Inzwischen geändert',
    gone: 'Inzwischen gelöscht',
    exists: 'Gibt es schon',
    'newer-version': 'Mit neuerer Version gespeichert',
    locked: 'Gesperrt',
    'unsupported-session': sessionDialogs.newSession.unsupportedStudio,
    'invalid-source': 'Quelle abgewiesen',
    other: 'Nicht gespeichert'
  } satisfies Partial<Record<StudioWriteReason, string>> & { other: string }
}

export type StudioMessages = typeof studio
