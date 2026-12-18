/**
 * Knopf und Dialog „Autopilot“ (always-on-agents/08, Spec Q19, Q20, Q31–Q37,
 * Q39). „Autopilot“ heißt in beiden Sprachen so (Q19); „Wächter“ und
 * „Orchestrator“ stehen nur im Glossar und im Code. Die Wörter der Läufe
 * stehen in `status.autopilotRun`.
 */
import type { StartCause } from '../../autopilot/unattended-start'

export const autopilot = {
  name: 'Autopilot',
  /** Der Schalter als Wort: im Knopf „Autopilot aus“, im Untertitel „aus“ bzw. „an“. */
  off: 'aus',
  on: 'an',
  /** Ein Fehlerzustand (Q14, Q34): rot. */
  paused: 'angehalten',
  /** Warum er angehalten hat, im Untertitel: „angehalten · 3 Starts gescheitert“. */
  pausedReason: (count: number) => `${count} Starts gescheitert`,
  /** Die belegten Plätze (Q8, Q32): „1 von 1 läuft“. */
  running: (running: number, concurrency: number) => `${running} von ${concurrency} läuft`,
  /** Was in der Auslöserspalte wartet (Q32): „7 in Ready“, leer „Ready leer“. */
  inColumn: (count: number, column: string) => `${count} in ${column}`,
  columnEmpty: (column: string) => `${column} leer`,
  /** Es gilt keine Auslöserspalte (`triggerColumn`): Der Wächter holt nichts. */
  noColumn: {
    'no-target': 'ohne Zielspalte',
    'no-fallback': 'ohne Auslöserspalte'
  },
  tabs: {
    tickets: 'Tickets',
    settings: 'Einstellungen'
  },
  tickets: {
    stuck: 'Hängengeblieben',
    working: 'In Arbeit',
    assigned: 'Session zugeordnet',
    next: (column: string) => `Als Nächstes aus ${column}`,
    blocked: 'Blockiert',
    recent: 'Letzte Läufe',
    /** Beginn und Ende eines Laufs (Q80): „10:20–10:21“, „gestern 17:40–18:55“. */
    span: (start: string, end: string) => `${start}–${end}`,
    none: 'Keine.',
    /** Ein Ticket, dessen Start gerade läuft. */
    starting: 'startet',
    /** Unter „In Arbeit“ statt einer Zeit, nur für ein frisch abgeholtes Ticket (Q45). */
    fresh: 'gerade',
    /** Ein Ticket der Auslöserspalte, dessen Worktree fehlt (Q37): rot, wie im Reiter „Worktrees“. */
    worktreeMissing: 'Worktree fehlt',
    output: 'Ausgabe',
    retry: 'Erneut starten',
    retrying: 'Startet …',
    /** „Erneut starten“ versuchte keinen Start (`RefusalWord`). */
    refused: {
      starting: 'startet schon',
      'no-window': 'kein Fenster offen',
      working: 'Session arbeitet',
      unknown: 'Status unbekannt',
      'worktree-missing': 'Worktree fehlt'
    },
    /**
     * Die Ursache eines gescheiterten Starts (`StartCause`, Q78), neben
     * „Vorbereitung gescheitert“ bzw. „Start gescheitert“; bei `worktree-failed`
     * mit Grund von Git steht dessen Wort (`failures.newSession.worktreeReasons`).
     */
    causes: {
      'ticket-unreadable': 'Ticket nicht lesbar',
      'wrong-type': 'weder Aufgabe noch Bug',
      'no-template': 'keine passende Vorlage',
      'no-move': 'Ticket rückt nicht weiter',
      'worktree-missing': 'Worktree fehlt',
      'worktree-unavailable': 'kein Worktree möglich',
      'worktree-failed': 'Worktree nicht angelegt',
      'prepare-failed': 'Einrichten scheiterte',
      'setup-approval': 'Befehle nicht zugelassen',
      'ticket-copy-failed': 'Ticket nicht im Worktree',
      'start-failed': 'Claude startete nicht',
      'checkout-busy': 'Arbeitskopie belegt oder nicht verfügbar. Nach der Freigabe erneut starten.',
      'workspace-trust': 'Ordner nicht vertraut',
      'not-found': 'Session nicht gefunden',
      'link-failed': 'Eintrag ins Ticket gescheitert'
    } satisfies Record<StartCause, string>,
    open: 'Öffnen',
    bug: 'Bug',
    blockedBy: (blockers: string) => `blockiert durch ${blockers}`
  },
  settings: {
    pick: 'Abholen',
    column: 'Aus Spalte',
    concurrency: 'Gleichzeitig',
    features: 'Features',
    all: 'Alle',
    picked: 'Ausgewählte',
    search: 'Features suchen',
    pickedCount: (count: number) => `${count} ausgewählt`,
    epic: 'Epic',
    noEpic: 'Ohne Epic',
    noMatch: 'Kein Feature passt.',
    templates: 'Vorlagen',
    task: 'Aufgabe',
    bug: 'Bug',
    session: 'Session',
    model: 'Modell',
    effort: 'Aufwand (Effort)',
    permissionMode: 'Berechtigungsmodus',
    standard: 'Standard',
    /** „Übernehmen“ lehnt die Vorlage ab (Q76, `TargetRefusal`); `column`: die Auslöserspalte. */
    targetRefused: {
      agent: () => 'Vorlage passt nicht zum Claude-Terminal, Modell oder Aufwand',
      stays: (column: string) => `bleibt in ${column}`,
      before: (column: string) => `Ziel links von ${column}`
    }
  },
  actions: {
    switchOn: 'Einschalten',
    switchOff: 'Ausschalten',
    resume: 'Fortsetzen',
    close: 'Schließen',
    discard: 'Verwerfen',
    apply: 'Übernehmen'
  },
  failed: (error: string) => `Das ging nicht: ${error}`
}

export type AutopilotMessages = typeof autopilot
