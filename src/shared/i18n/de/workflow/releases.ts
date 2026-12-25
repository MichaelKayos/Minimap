/** Texte der Ansicht „Releases“ im Feature Backlog, nach Bedeutung geordnet; Wörter des Boards stehen dort (`board.ts`). */
import type { ReleaseFolderProblem, ReleaseWriteReason } from '../../../releases/change'
import type { ReleaseField, ReleaseInvalidReason, ReleaseStatus, ScopeEntry } from '../../../releases/model'

export const releases = {
  /** Wörter, die mehrere Stellen der Ansicht brauchen. */
  common: {
    loading: 'Releases werden gelesen …',
    kind: { epic: 'Epic', feature: 'Feature', ticket: 'Ticket' } satisfies Record<ScopeEntry['kind'], string>,
    status: {
      planned: 'geplant',
      'in-progress': 'in Arbeit',
      released: 'veröffentlicht',
      cancelled: 'abgesagt'
    } satisfies Record<ReleaseStatus, string>,
    withoutFeature: 'ohne Feature',
    noScope: 'Kein Umfang',
    noDate: 'ohne Datum',
    notFound: 'nicht gefunden',
    openFile: 'Datei öffnen',
    remove: (title: string) => `${title} entfernen`,
    discard: 'Verwerfen',
    save: 'Speichern …',
    back: 'Zurück',
    unchanged: 'Keine Änderung',
    /** Warum ein Schreiben nicht ging; `failed` nennt, was scheiterte (`create`, `save`). */
    reasons: {
      'folder-not-open': 'Kein Ordner geöffnet',
      'invalid-version': 'Version ist kein SemVer',
      'invalid-fields': 'Angaben ungültig',
      'invalid-file': 'Datei ungültig',
      released: 'Schon veröffentlicht',
      changed: 'Datei inzwischen geändert',
      exists: 'Version gibt es schon',
      refused: 'Ordner liegt außerhalb der Umgebung'
    } satisfies Record<Exclude<ReleaseWriteReason, 'failed'>, string>
  },
  /** Der Umschalter des Feature Backlogs und der Kopf der Ansicht. */
  view: {
    label: 'Ansicht',
    /** Die Reiter auf der Seite eines Releases. */
    tabs: 'Bereiche des Releases',
    features: 'Features',
    releases: 'Releases',
    listLabel: 'Releases',
    open: 'Offen',
    closed: 'Abgeschlossen'
  },
  /** Die Felder einer Datei, als Beschriftung und in „Ungültig: …“. */
  fields: {
    schema_version: 'Format',
    version: 'Version',
    name: 'Name',
    planned_release_date: 'Zieldatum',
    release_date: 'Veröffentlicht am',
    status: 'Status',
    scope: 'Umfang',
    shipped: 'Ausgeliefert',
    criteria: 'Freigabekriterien',
    follow_ups: 'Meldungen'
  } satisfies Record<ReleaseField, string>,
  progress: {
    label: 'Fortschritt',
    done: (done: number, total: number) =>
      total === 1 ? `${done} von 1 Ticket erledigt` : `${done} von ${total} Tickets erledigt`,
    /** Veröffentlicht: Die Zahl steht fest (D30). */
    shipped: (count: number) => (count === 1 ? '1 Ticket ausgeliefert' : `${count} Tickets ausgeliefert`),
    discarded: (count: number) => `${count} verworfen`
  },
  /** Was an einer Datei oder am Ordner nicht taugt. */
  problems: {
    file: {
      unreadable: 'Datei nicht lesbar',
      'no-frontmatter': 'Keine Frontmatter',
      'invalid-yaml': 'Frontmatter nicht lesbar',
      'newer-schema': 'Neueres Format',
      'invalid-version': 'Version ist kein SemVer',
      'version-mismatch': 'Version ungleich Dateiname'
    } satisfies Record<ReleaseInvalidReason, string>,
    folder: {
      outside: 'Ordner der Releases liegt außerhalb der Umgebung',
      unreadable: 'Ordner der Releases nicht lesbar',
      truncated: 'Zu viele Dateien: nur 500 gelesen'
    } satisfies Record<ReleaseFolderProblem, string>,
    invalidFields: (fields: string) => `Ungültig: ${fields}`,
    entry: (field: string, entry: number) => `${field} (Eintrag ${entry})`,
    missing: (field: string) => `${field} (fehlt)`
  },
  risks: {
    title: 'Risiken',
    overdue: (days: number) => (days === 1 ? 'überfällig seit 1 Tag' : `überfällig seit ${days} Tagen`),
    blocked: (count: number) => `${count} blockiert`,
    shared: (count: number, releases: number) => `${count} in ${releases} Releases`
  },
  criteria: {
    tab: 'Freigabe',
    met: 'erfüllt',
    sum: (met: number, total: number) => `${met} von ${total} erfüllt`,
    none: 'Keine Freigabekriterien',
    add: 'Kriterium hinzufügen'
  },
  notes: {
    tab: 'Release Notes',
    none: 'Keine Release Notes',
    generate: 'Entwurf erzeugen',
    regenerate: 'Neu erzeugen …',
    added: 'Neu',
    fixed: 'Behoben'
  },
  followUps: {
    sum: (open: number, total: number) => `${open} von ${total} offen`,
    none: 'Keine Meldungen',
    assign: 'Meldung zuordnen'
  },
  planning: {
    backlog: 'Backlog',
    unplannedOnly: 'nicht eingeplant',
    search: 'Backlog durchsuchen',
    noMatches: 'Nichts gefunden',
    allPlanned: 'Alles eingeplant',
    /** „0.1.0 +1“: die kleinste Version und wie viele es noch sind. */
    badge: (version: string, more: number) => (more ? `${version} +${more}` : version),
    planIn: (version: string) => `Einplanen in ${version}`,
    moveTo: (version: string) => `Nach ${version} verschieben`,
    alsoIn: (version: string) => `Auch in ${version} einplanen`,
    remove: 'Aus dem Release nehmen',
    newTicketIn: (version: string) => `Neues Ticket in ${version}`,
    unsaved: 'ungespeichert',
    inReleases: (count: number) => `in ${count} Releases`,
    changes: (count: number) => (count === 1 ? '1 Änderung' : `${count} Änderungen`),
    files: (count: number) => (count === 1 ? '1 Datei' : `${count} Dateien`)
  },
  create: {
    open: 'Neues Release …',
    title: 'Neues Release',
    file: 'Datei',
    next: 'Release anlegen …',
    confirm: 'Release anlegen',
    failed: 'Anlegen fehlgeschlagen'
  },
  save: {
    title: 'Änderungen speichern',
    confirm: 'Speichern',
    failed: 'Speichern fehlgeschlagen',
    written: (files: string) => `Geschrieben: ${files}`
  },
  publish: {
    open: 'Veröffentlichen …',
    title: (version: string) => `${version} veröffentlichen`,
    unfinished: (count: number) => `${count} nicht erledigt`,
    criteria: (met: number, total: number) =>
      total === 1 ? `${met} von 1 Kriterium erfüllt` : `${met} von ${total} Kriterien erfüllt`,
    all: 'Alle',
    drop: 'Weglassen',
    confirm: 'Veröffentlichen'
  }
}
