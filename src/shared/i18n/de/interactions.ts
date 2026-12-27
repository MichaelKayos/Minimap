/** Der App-Rahmen der Interaktionsseiten (agent-driven-interactions/04, bedienung.md). */
import type { NextVersion } from '../../interactions/frame'
import type { InteractionState } from '../../interactions/interaction'
import type { SentAnswer } from '../../interactions/custom-page'
import type { QuickTypeName } from '../../interactions/quick/index'
import { interactionApi } from './interaction-api'
import { interactionDatabase } from './interaction-database'
import { interactionAccessMatrix } from './interaction-access-matrix'
import { interactionChat } from './interaction-chat'
import { interactionFeedback } from './interaction-feedback'
import { interactionLinks } from './interaction-links'
import { interactionHandover } from './interaction-handover'
import { interactionImpact } from './interaction-impact'
import { interactionArchitecture } from './interaction-architecture'
import { interactionC4Review } from './interaction-c4-review'
import { interactionC4Editor } from './interaction-c4-editor'
import { interactionQuiz } from './interaction-quiz'
import { interactionQuizKinds } from './interaction-quiz-kinds'
import { interactionQuizPool } from './interaction-quiz-pool'
import { interactionCompare } from './interaction-compare'
import { interactionReport } from './interaction-report'
import { interactionFailure } from './interaction-failure'
import { interactionAdr } from './interaction-adr'
import { interactionComponent } from './interaction-component'
import { interactionReview } from './interaction-review'
import { interactionStyle } from './interaction-style'
import { interactionStyleChecks } from './interaction-style-checks'
import { interactionGrilling } from './interaction-grilling'
import { interactionAdoption } from './interaction-adoption'
import { interactionVersions } from './interaction-versions'
import { interactionTemplates } from './interaction-templates'
import { interactionLibrary } from './interaction-library'

export const interactions = {
  heading: 'Entscheidungen',
  /** Der Knopf über dem Raster: die Zahl der offenen Fragen mit ihrem Wort, ohne offene nur der Name. */
  open: (count: number) => (count ? `Entscheidungen · ${count} offen` : 'Entscheidungen'),
  /** Vor dem Abschalten: verbundene Sessions, die getrennt werden (Satz der Rückfrage wie bei der Inbox). */
  closing: (count: number) =>
    count === 1
      ? '1 Session wird von Entscheidungen getrennt.'
      : `${count} Sessions werden von Entscheidungen getrennt.`,
  empty: 'Keine Entscheidungen',
  list: 'Fragen',
  origin: 'Herkunft',
  unknownSession: 'Unbekannte Session',
  version: (version: number) => `Version ${version}`,
  state: {
    pending: 'Offen',
    published: 'Veröffentlicht',
    answered: 'Beantwortet',
    declined: 'Abgelehnt',
    expired: 'Abgelaufen',
    closed: 'Geschlossen'
  } satisfies Record<InteractionState, string>,
  delivery: { stored: 'Gespeichert', delivered: 'Zugestellt' } satisfies Record<SentAnswer['delivery'], string>,
  /** Der Name einer Frage: Titel, sonst Fragetext, ohne beide (oder leer) „Frage“. */
  questionName: (title?: string, text?: string) => title || text || 'Frage',
  /** Eine Beschriftung vor ihrem Wert, nur für Vorleser. */
  labelled: (label: string) => `${label}:`,
  page: 'Seite des Agenten',
  pageLoading: 'Wird geladen …',
  pageUnavailable: 'Seite nicht verfügbar',
  elsewhere: 'In anderem Fenster',
  reopen: 'Hier öffnen',
  /** Die Seite konnte nicht öffnen: noch einmal versuchen. */
  reload: 'Erneut laden',
  preview: 'Antwortvorschau',
  /** Klappt die technischen Daten der Antwortvorschau auf. */
  showPreview: 'Vorschau',
  technical: 'Technische Daten',
  /** Der Adressat der Antwort: die Session, ohne bekannte Session Claude. */
  recipient: (name?: string) => `An ${name || 'Claude'}`,
  /** Das Kürzel der Hauptaktion, je System. */
  mainKey: { mac: 'Cmd+Enter', other: 'Strg+Enter' },
  noSelection: 'Keine Auswahl',
  /** Die gesendete Antwort mit ihrer Zustellung. */
  sentAnswer: (answer: string, delivery: string) => (answer ? `${answer} · ${delivery}` : delivery),
  send: 'Senden',
  decline: 'Ablehnen',
  own: 'Eigene Antwort',
  later: 'Später',
  /** Die Folgeaktion, die die Seite vorschlägt. */
  request: 'Anfrage',
  confirm: 'Bestätigen',
  /** Ein Feld der Anfrage mit seinem Wert. */
  field: (name: string, value: string) => `${name}: ${value}`,
  /** Teile einer Vorschau hintereinander. */
  listed: (parts: readonly string[]) => parts.join(' · '),
  sendOwn: 'Eigene Antwort senden',
  cancel: 'Abbrechen',
  sent: 'Gesendet',
  notSent: 'Nicht gesendet',
  outdated: 'Veraltet',
  /** Eine Grenze der Frage ist erreicht, etwa die Zahl der Markierungen (Ticket 18). */
  limitReached: 'Höchstzahl erreicht',
  /** Nicht gesendet, mit dem Grund als Wort. */
  notSentBecause: (reason: string) => `Nicht gesendet · ${reason}`,
  /** „Gehe zu“: die nächste ausstehende Entscheidung (Ticket 07). */
  nextDecision: 'Nächste Entscheidung',
  /** Die Liste der Seite (Ticket 07): Suche, Filter, Abschnitte und der Zugang zu den Komponenten. */
  search: 'Titel oder Session suchen',
  searchLabel: 'Suche',
  statusLabel: 'Status',
  periodLabel: 'Zeitraum',
  sessionLabel: 'Session',
  statusFilter: { all: 'Alle Status', open: 'Offen', learn: 'Quiz und Berichte', done: 'Abgeschlossen' },
  periodFilter: { all: 'Alle Zeiträume', day: 'Letzte 24 Stunden', week: 'Letzte 7 Tage' },
  allSessions: 'Alle Sessions',
  section: {
    pinned: 'Angeheftet',
    open: 'Offen',
    learn: 'Lernen und prüfen',
    info: 'Informationen',
    done: 'Abgeschlossen'
  },
  purpose: { quiz: 'Quiz', report: 'Bericht' },
  noMatches: 'Keine Treffer',
  clearFilters: 'Filter löschen',
  /** Der Sessionname an einem Eintrag führt zur Session. */
  toSession: (name: string) => `Zur Session ${name}`,
  components: 'Komponenten',
  /** Neben dem Statuswort, solange ein Zustellauftrag der Frage (auch eine Korrektur) unbestätigt ist. */
  deliveryPending: 'Zustellung ausstehend',
  backToDecisions: 'Zu den Entscheidungen',
  chat: interactionChat,
  /** Markierungen, Live-Übertragung und Kommunikationsleiste (Ticket 18). */
  feedback: interactionFeedback,
  /** Verknüpfungen mit Feature und Ticket (Ticket 19). */
  links: interactionLinks,
  /** Übergabe an einen Agenten der Inbox (Ticket 21). */
  handover: interactionHandover,
  /** Der Vergleich zweier Fassungen im Compose-Baum (Ticket 36). */
  compare: interactionCompare,
  /** Entscheidungsmatrix und Sammelreview (Ticket 44). */
  review: interactionReview,
  /** API-Vergleich (Ticket 54). */
  api: interactionApi,
  /** Datenmodell und Migrationsvorschlag (Ticket 55). */
  database: interactionDatabase,
  /** Änderungsfolgen (Ticket 58). */
  impact: interactionImpact,
  /** Rechtevorschläge pro Rolle (Ticket 57). */
  accessMatrix: interactionAccessMatrix,
  style: interactionStyle,
  /** Prüfung und Übergabe der Stilauswahl (Ticket 48). */
  styleChecks: interactionStyleChecks,
  grilling: interactionGrilling,
  /** Zusammenfassung der Fragerunde und Übernahme in die Spezifikation (Ticket 16). */
  adoption: interactionAdoption,
  /** Versionshistorie und erneute Prüfung (Ticket 17). */
  versions: interactionVersions,
  /** Die Standardvorlagen unter „Komponenten“ (Ticket 13). */
  templates: interactionTemplates,
  /** Anheften, Werkzeuge, eigene Vorlagen und der Katalog der Bausteine (Ticket 23). */
  library: interactionLibrary,
  /** Der Baustein `architecture` (Ticket 50): C4-Sichten mit Navigation und Textalternative. */
  architecture: interactionArchitecture,
  /** Prüfung der Architekturansicht und Auftrag an die Session (Ticket 52). */
  architectureReview: interactionC4Review,
  /** Bearbeitung des C4-Modells (Ticket 51): Vorschlag, Formulare und Gründe. */
  c4Editor: interactionC4Editor,
  /** Der Baustein `quiz` (Ticket 28): Lernmodus, Selbsttest und Auswertung. */
  quiz: interactionQuiz,
  /** Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im Quiz (Ticket 39). */
  quizKinds: interactionQuizKinds,
  quizPool: interactionQuizPool,
  /** Der Baustein `report` (Ticket 30): Befunde, Belege und Prüfungen. */
  report: interactionReport,
  /** Ausfallstrategien mit gerechneter Zeitachse (Ticket 56). */
  failure: interactionFailure,
  /** Architekturentscheidung mit Nachteil, Begründung und Modellstand (Ticket 53). */
  adr: interactionAdr,
  componentUse: interactionComponent,
  /** Der Eintrag im Kopf einer Terminal-Session nach der Art der Interaktion (Ticket 34). */
  terminalEntry: { decision: 'Entscheidung', quiz: 'Quiz', report: 'Bericht', overview: 'Übersicht' },
  /** Beendet die Seite des Agenten, auch eine hängende; die Frage bleibt offen (Ticket 09). */
  stopPage: 'Seite beenden',
  /** Wie die Seite endete, während der Rahmen offen blieb (Ticket 09). */
  pageEnded: { crashed: 'Seite abgestürzt', stopped: 'Seite beendet', unloaded: 'Seite entladen' },
  /** Fokusmodus der Seite „Entscheidungen“ (Q57). */
  focusMode: 'Fokusmodus',
  focusModeEnd: 'Fokusmodus beenden',
  /** Die Bausteine im Rahmen (Ticket 11, Q89): ihr Name als Bereich und das Wort an einer empfohlenen Option. */
  block: {
    choice: 'Auswahl',
    compose: 'Zusammenstellung',
    budget: 'Tagesplanung',
    scope: 'Auftragsrahmen',
    sources: 'Belege',
    matrix: 'Entscheidungsmatrix',
    batch: 'Sammelreview',
    bug: 'Fehlerprotokoll',
    handoff: 'Übergabe',
    style: 'Stilauswahl',
    architecture: 'Architektur',
    quiz: 'Quiz',
    api: 'API-Vergleich',
    grilling: 'Fragerunde',
    report: 'Bericht',
    database: 'Datenmodell',
    failure: 'Ausfallsimulation',
    impact: 'Änderungsfolgen',
    access: 'Berechtigungen',
    adr: 'Architekturentscheidung',
    component: 'Eigene Komponente'
  } satisfies Record<QuickTypeName, string>,
  recommended: 'Empfohlen',
  /** Der Compose-Baum (Ticket 11): Schritte, Ranking und Slider, Status immer als Wort. */
  /** Datenknoten im Compose-Baum (agent-driven-interactions/37): Stelle öffnen und Kommentar mit Anker. */
  composeData: {
    openSource: 'Stelle öffnen',
    notFound: 'Datei nicht in der Umgebung',
    /** Beleg und Quelle nennen verschiedene Revisionen: die Datei von heute, ohne die alte Zeile. */
    openCurrent: 'Heutigen Stand öffnen',
    openFailed: 'Stelle nicht geöffnet',
    comment: 'Kommentieren',
    commentLabel: (row: string) => `Kommentar zu ${row}`,
    sendComment: 'Kommentar senden',
    cancel: 'Abbrechen',
    commented: 'Kommentar gesendet'
  },
  compose: {
    amount: (value: number, unit?: string) => (unit ? `${value} ${unit}` : String(value)),
    unset: 'Nicht gesetzt',
    step: (index: number, total: number) => `Schritt ${index} von ${total}`,
    back: 'Zurück',
    next: 'Weiter',
    place: (index: number) => `Platz ${index}`,
    up: (label: string) => `${label} nach oben`,
    down: (label: string) => `${label} nach unten`,
    keepOrder: 'Reihenfolge übernehmen',
    orderOpen: 'Reihenfolge offen',
    optional: 'Optional'
  },
  /** Tagesplanung und Auftragsrahmen (Ticket 43): Zeit, Aufgaben und Grenzen, Status immer als Wort. */
  plan: {
    time: 'Verfügbare Zeit',
    minutes: (value: number) => `${value} Min.`,
    /** Das geänderte Budget neben dem des Agenten. */
    changed: (value: number, original: number) => `${value} Min. statt ${original}`,
    tasks: 'Aufgaben',
    used: (used: number, limit: number) => `${used} von ${limit} Min.`,
    left: (minutes: number) => `${minutes} Min. frei`,
    over: (minutes: number) => `${minutes} Min. zu viel`,
    numbered: (index: number, label: string) => `${index}. ${label}`,
    include: 'Im Auftrag',
    exclude: 'Unverändert lassen',
    acceptance: 'Fertig, wenn',
    noBounds: 'Keine Grenzen'
  },
  /** Eine neue Fassung in der Veröffentlichungsprüfung (Ticket 12); die gezeigte bleibt bis zum Wechsel bedienbar. */
  nextVersion: { checking: 'Neue Fassung wird geprüft', blocked: 'Neue Fassung gesperrt' } satisfies Record<
    NextVersion,
    string
  >,
  /** Die Felder von sources, bug und handoff (Ticket 45), je Feld der Antwort; Mehrfachauswahl mit Zahl als Wort. */
  fields: {
    sourceIds: 'Quellen',
    platformId: 'Plattform',
    steps: 'Schritte',
    expected: 'Erwartet',
    actual: 'Tatsächlich',
    result: 'Ergebnis',
    open: 'Offen',
    next: 'Nächster Schritt',
    owner: 'Verantwortlich',
    optionId: 'Entscheidung',
    reason: 'Begründung',
    revisit: 'Wiedervorlage',
    picked: (count: number, total: number) => `${count} von ${total} gewählt`
  }
}

export type InteractionMessages = typeof interactions
