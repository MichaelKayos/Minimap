/** Die neuen Texte des Entwurfs; beim Bau (Tickets 04, 05) wandern sie in `src/shared/i18n/de` und `en`. */
import type { Language } from '@src/shared/i18n'
import type { ReleaseStatus, ScopeKind, StepState, TicketState } from './daten'

const de = {
  backlogTitle: 'Feature Backlog',
  views: { features: 'Features', releases: 'Releases' },
  viewLabel: 'Ansicht',
  newRelease: 'Neues Release …',
  backlog: 'Backlog',
  unplannedOnly: 'nicht eingeplant',
  search: 'Backlog durchsuchen',
  looseFeatures: 'Weitere Features',
  noMatches: 'Nichts gefunden',
  allPlanned: 'Alles eingeplant',
  planIn: 'Einplanen in',
  alsoIn: (version: string) => `Auch in ${version} einplanen`,
  moveTo: (version: string) => `Nach ${version} verschieben`,
  removeFromRelease: 'Aus dem Release nehmen',
  openBoard: 'Board öffnen',
  more: (title: string) => `Aktionen für ${title}`,
  kind: { epic: 'Epic', feature: 'Feature', ticket: 'Ticket' } satisfies Record<ScopeKind, string>,
  featureCount: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`),
  status: {
    planned: 'geplant',
    'in-progress': 'in Arbeit',
    released: 'veröffentlicht',
    cancelled: 'abgesagt'
  } satisfies Record<ReleaseStatus, string>,
  ticketState: {
    open: 'offen',
    running: 'läuft',
    'needs-you': 'braucht dich',
    blocked: 'blockiert',
    review: 'Nachprüfen',
    done: 'erledigt'
  } satisfies Record<TicketState, string>,
  progress: (done: number, total: number) => `${done} von ${total} Tickets erledigt`,
  noScope: 'Kein Umfang',
  noDate: 'ohne Datum',
  inDays: (days: number) => (days === 0 ? 'heute' : days === 1 ? 'morgen' : `in ${days} Tagen`),
  overdue: (days: number) => (days === 1 ? '1 Tag überfällig' : `${days} Tage überfällig`),
  needsYou: (count: number) => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
  running: (count: number) => (count === 1 ? '1 läuft' : `${count} laufen`),
  blocked: (count: number) => `${count} blockiert`,
  inReleases: (count: number) => `in ${count} Releases`,
  notFound: 'nicht gefunden',
  unsaved: 'ungespeichert',
  releaseOnly: 'ohne Feature',
  newTicket: 'Neues Ticket …',
  dropHere: (version: string) => `In ${version} ablegen`,
  lists: { open: 'Offen', closed: 'Abgeschlossen' },
  listLabel: 'Releases',
  released: 'Veröffentlicht',
  cancelled: 'Abgesagt',
  shipped: (count: number) => `${count} Tickets ausgeliefert`,
  invalid: {
    'invalid-version': 'Version ist kein SemVer',
    'invalid-yaml': 'Frontmatter nicht lesbar',
    'version-mismatch': 'Version ungleich Dateiname'
  },
  invalidFile: 'Ungültige Datei',
  openFile: 'Datei öffnen',
  empty: { title: 'Noch keine Releases', folder: '.scratch/releases/plan/' },
  changes: (count: number) => (count === 1 ? '1 Änderung' : `${count} Änderungen`),
  discard: 'Verwerfen',
  save: 'Speichern …',
  diff: {
    title: 'Änderungen speichern',
    files: (count: number) => (count === 1 ? '1 Datei' : `${count} Dateien`),
    confirm: 'Speichern',
    cancel: 'Abbrechen',
    binary: 'Binärdatei',
    none: 'Keine Änderungen',
    truncated: 'Gekürzt'
  },
  ticket: {
    title: (version: string) => `Neues Ticket in ${version}`,
    name: 'Titel',
    feature: 'Feature',
    none: 'Ohne Feature',
    result: 'Datei',
    confirm: 'Ticket anlegen'
  },
  release: {
    title: 'Neues Release',
    version: 'Version',
    name: 'Name',
    planned: 'Zieldatum',
    optional: 'optional',
    result: 'Datei',
    confirm: 'Release anlegen',
    back: 'Releases',
    released: 'Veröffentlicht am',
    publish: 'Veröffentlichen …',
    statusLabel: 'Status',
    tabs: {
      scope: 'Umfang',
      readiness: 'Freigabe',
      pipeline: 'Pipeline',
      notes: 'Release Notes',
      followUp: 'Nachbeobachtung'
    },
    tabsLabel: 'Abschnitte des Releases',
    risks: 'Risiken',
    attention: 'Offen im Umfang',
    moreOpen: (count: number) => `+${count} weitere offen`,
    moved: (count: number) => (count === 1 ? '1 Ticket verschoben' : `${count} Tickets verschoben`),
    shared: (count: number) => (count === 1 ? '1 Ticket in 2 Releases' : `${count} Tickets in 2 Releases`),
    readOnly: 'fest'
  },
  readiness: {
    met: (done: number, total: number) => `${done} von ${total} Freigabekriterien erfüllt`,
    none: 'Keine Freigabekriterien',
    add: 'Kriterium hinzufügen …',
    state: { done: 'erfüllt', running: 'läuft', open: 'offen' }
  },
  pipeline: {
    start: 'Release-Entwurf starten …',
    retry: 'Erneut starten',
    workflow: 'pakete.yml',
    steps: { draft: 'Release-Entwurf', packages: 'Pakete', tag: 'Tag', publish: 'GitHub-Release' },
    state: {
      waiting: 'wartet',
      running: 'läuft',
      ready: 'bereit',
      failed: 'fehlgeschlagen'
    } satisfies Record<StepState, string>,
    tag: (version: string) => `v${version}`
  },
  notes: {
    draft: 'Entwurf',
    generate: 'Entwurf erzeugen',
    regenerate: 'Neu erzeugen …',
    added: 'Neu',
    fixed: 'Behoben',
    none: 'Noch keine Release Notes',
    from: (count: number) => `aus ${count} erledigten Tickets`
  },
  followUp: {
    none: 'Nichts gemeldet',
    kind: { bug: 'Fehler', nightly: 'Nachtlauf' },
    state: { open: 'offen', running: 'läuft', done: 'erledigt' },
    reported: (count: number) => (count === 1 ? '1 Meldung' : `${count} Meldungen`)
  },
  publish: {
    title: (version: string) => `${version} veröffentlichen`,
    shipped: (count: number) => `${count} erledigte Tickets werden festgehalten`,
    open: (count: number) => (count === 1 ? '1 offenes Ticket' : `${count} offene Tickets`),
    all: 'Alle',
    move: (version: string) => `Nach ${version}`,
    drop: 'Weglassen',
    choice: (title: string) => `Wohin mit ${title}`,
    date: 'Veröffentlicht am',
    confirm: 'Veröffentlichen'
  }
}

const en: typeof de = {
  backlogTitle: 'Feature Backlog',
  views: { features: 'Features', releases: 'Releases' },
  viewLabel: 'View',
  newRelease: 'New release …',
  backlog: 'Backlog',
  unplannedOnly: 'not planned',
  search: 'Search backlog',
  looseFeatures: 'Other features',
  noMatches: 'Nothing found',
  allPlanned: 'Everything planned',
  planIn: 'Plan in',
  alsoIn: (version) => `Also plan in ${version}`,
  moveTo: (version) => `Move to ${version}`,
  removeFromRelease: 'Remove from release',
  openBoard: 'Open board',
  more: (title) => `Actions for ${title}`,
  kind: { epic: 'Epic', feature: 'Feature', ticket: 'Ticket' },
  featureCount: (count) => (count === 1 ? '1 feature' : `${count} features`),
  status: { planned: 'planned', 'in-progress': 'in progress', released: 'released', cancelled: 'cancelled' },
  ticketState: {
    open: 'open',
    running: 'running',
    'needs-you': 'needs you',
    blocked: 'blocked',
    review: 'Recheck',
    done: 'done'
  },
  progress: (done, total) => `${done} of ${total} tickets done`,
  noScope: 'No scope',
  noDate: 'no date',
  inDays: (days) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`),
  overdue: (days) => (days === 1 ? '1 day overdue' : `${days} days overdue`),
  needsYou: (count) => (count === 1 ? '1 needs you' : `${count} need you`),
  running: (count) => `${count} running`,
  blocked: (count) => `${count} blocked`,
  inReleases: (count) => `in ${count} releases`,
  notFound: 'not found',
  unsaved: 'unsaved',
  releaseOnly: 'no feature',
  newTicket: 'New ticket …',
  dropHere: (version) => `Drop in ${version}`,
  lists: { open: 'Open', closed: 'Closed' },
  listLabel: 'Releases',
  released: 'Released',
  cancelled: 'Cancelled',
  shipped: (count) => `${count} tickets shipped`,
  invalid: {
    'invalid-version': 'Version is not SemVer',
    'invalid-yaml': 'Frontmatter not readable',
    'version-mismatch': 'Version differs from file name'
  },
  invalidFile: 'Invalid file',
  openFile: 'Open file',
  empty: { title: 'No releases yet', folder: '.scratch/releases/plan/' },
  changes: (count) => (count === 1 ? '1 change' : `${count} changes`),
  discard: 'Discard',
  save: 'Save …',
  diff: {
    title: 'Save changes',
    files: (count) => (count === 1 ? '1 file' : `${count} files`),
    confirm: 'Save',
    cancel: 'Cancel',
    binary: 'Binary file',
    none: 'No changes',
    truncated: 'Truncated'
  },
  ticket: {
    title: (version) => `New ticket in ${version}`,
    name: 'Title',
    feature: 'Feature',
    none: 'No feature',
    result: 'File',
    confirm: 'Create ticket'
  },
  release: {
    title: 'New release',
    version: 'Version',
    name: 'Name',
    planned: 'Target date',
    optional: 'optional',
    result: 'File',
    confirm: 'Create release',
    back: 'Releases',
    released: 'Released on',
    publish: 'Release …',
    statusLabel: 'Status',
    tabs: {
      scope: 'Scope',
      readiness: 'Readiness',
      pipeline: 'Pipeline',
      notes: 'Release notes',
      followUp: 'Follow-up'
    },
    tabsLabel: 'Sections of the release',
    risks: 'Risks',
    attention: 'Open in scope',
    moreOpen: (count) => `+${count} more open`,
    moved: (count) => (count === 1 ? '1 ticket moved' : `${count} tickets moved`),
    shared: (count) => (count === 1 ? '1 ticket in 2 releases' : `${count} tickets in 2 releases`),
    readOnly: 'fixed'
  },
  readiness: {
    met: (done, total) => `${done} of ${total} release criteria met`,
    none: 'No release criteria',
    add: 'Add criterion …',
    state: { done: 'met', running: 'running', open: 'open' }
  },
  pipeline: {
    start: 'Start release draft …',
    retry: 'Start again',
    workflow: 'pakete.yml',
    steps: { draft: 'Release draft', packages: 'Packages', tag: 'Tag', publish: 'GitHub release' },
    state: { waiting: 'waiting', running: 'running', ready: 'ready', failed: 'failed' },
    tag: (version) => `v${version}`
  },
  notes: {
    draft: 'Draft',
    generate: 'Create draft',
    regenerate: 'Create again …',
    added: 'New',
    fixed: 'Fixed',
    none: 'No release notes yet',
    from: (count) => `from ${count} done tickets`
  },
  followUp: {
    none: 'Nothing reported',
    kind: { bug: 'Bug', nightly: 'Nightly run' },
    state: { open: 'open', running: 'running', done: 'done' },
    reported: (count) => (count === 1 ? '1 report' : `${count} reports`)
  },
  publish: {
    title: (version) => `Release ${version}`,
    shipped: (count) => `${count} done tickets will be recorded`,
    open: (count) => (count === 1 ? '1 open ticket' : `${count} open tickets`),
    all: 'All',
    move: (version) => `To ${version}`,
    drop: 'Leave out',
    choice: (title) => `Where to put ${title}`,
    date: 'Released on',
    confirm: 'Release'
  }
}

export type Texts = typeof de
export const textsFor = (language: Language): Texts => (language === 'en' ? en : de)
