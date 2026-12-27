import { durationUnits } from '../units'

/**
 * Die Seiten „Kosten“ (kosten/06) und die Kostenseiten für Epic, Feature, Ticket und Session (kosten/07):
 * Kopf, Zeitraum, Summenzeile mit ihrer Einordnung, Verlauf je Tag, Tabellen und Kennzahlen (kosten/12).
 * Die Wörter der Ticket-Typen stehen in `workflow.types`.
 */
export const costs = {
  /** Die Überschrift der Übersicht und der Knopf, der sie öffnet. */
  title: 'Kosten',
  meta: {
    thisMachine: 'Sessions dieses Rechners',
    /** „Team“ (kosten/09): mit den Momentaufnahmen anderer Rechner, dieser mitgezählt. */
    team: (machines: number) => `Sessions des Teams (${machines} Rechner)`,
    customPrices: 'eigene Preise'
  },
  range: {
    label: 'Zeitraum',
    /** Die Wahl im Kopf. */
    choices: { 7: '7 Tage', 30: '30 Tage', all: 'Alles' },
    /** Der Zeitraum in der Metazeile und im Namen des Verlaufs. */
    span: { 7: 'letzte 7 Tage', 30: 'letzte 30 Tage', all: 'gesamter Zeitraum' }
  },
  /** Wessen Sessions die Seiten zeigen (kosten/09); nur mit Momentaufnahmen anderer Rechner. */
  people: {
    label: 'Wessen Sessions',
    choices: { me: 'Nur ich', team: 'Team' }
  },
  actions: {
    prices: 'Preise konfigurieren',
    shareTeam: 'Für das Team speichern',
    csv: 'CSV exportieren',
    csvEpic: 'CSV des Epics',
    csvFeature: 'CSV des Features',
    csvTicket: 'CSV des Tickets',
    csvSession: 'CSV der Session',
    csvList: 'CSV dieser Liste',
    enterPrice: 'Preis eintragen',
    showAll: 'Alles anzeigen',
    openTicket: 'Ticket öffnen',
    openSession: 'Session öffnen',
    linkTicket: 'Mit Ticket verknüpfen'
  },
  amount: {
    estimated: 'geschätzt',
    reported: 'gemeldet',
    unknown: 'Preis unbekannt',
    plusUnknown: '+ unbekannt',
    /** Ein bekannter Betrag unter einem Cent. */
    belowCent: (cent: string) => `< ${cent}`,
    /** Ein Wert, den es nicht gibt, etwa die Modellzeit ohne `cost-state`. */
    missing: '–'
  },
  duration: {
    ...durationUnits,
    fromTimestamps: (duration: string) => `${duration}, aus Zeitstempeln`
  },
  share: {
    belowOne: '< 1 %',
    ofFolder: (share: string) => `${share} des Ordners`,
    ofEpic: (share: string) => `${share} des Epics`,
    ofFeature: (share: string) => `${share} des Features`
  },
  /** Die Werte der Summenzeile; die Zahl steht davor. */
  figures: {
    tokens: 'Tokens',
    input: 'Eingabe',
    output: 'Ausgabe',
    runtime: 'Laufzeit',
    modelTime: 'Modellzeit',
    sessions: (count: number): string => (count === 1 ? 'Session' : 'Sessions'),
    subagents: 'Subagenten, enthalten'
  },
  /** Was unter der Summe steht, sichtbar und nicht im Tooltip. */
  basis: {
    estimated: (prices: string, asOf: string) => `Geschätzt nach ${prices}, Stand ${asOf}.`,
    apiPrices: 'API-Preisen',
    customPrices: 'eigenen Preisen',
    subscription: 'Mit einem Abo zahlst du diesen Betrag nicht.',
    reported: (count: number) =>
      count === 1
        ? 'Gemeldet: was Claude Code für 1 Session selbst angibt, zum Listenpreis (auch mit Abo), mit Verdichtungen und Hintergrundaufrufen.'
        : `Gemeldet: was Claude Code für ${count} Sessions selbst angibt, zum Listenpreis (auch mit Abo), mit Verdichtungen und Hintergrundaufrufen.`,
    reportedWhole: 'Der gemeldete Betrag zählt ganze Sessions, auch Tage außerhalb des Zeitraums.',
    unknownModelCost: 'Für ein Modell kennt Claude Code keinen Preis; dieser Teil fehlt.',
    includesOrigin: (count: number) =>
      count === 1 ? '1 Abzweigung enthält ihren Ursprung.' : `${count} Abzweigungen enthalten ihren Ursprung.`,
    unknownPart: (tokens: string, models: string) => `Ohne ${tokens} Tokens von ${models}: Preis unbekannt.`,
    unknownAll: (tokens: string, models: string) => `${tokens} Tokens von ${models} haben keinen Preis.`,
    running: 'Die Session läuft noch; die Summe wächst.',
    runningOne: (title: string) => `„${title}“ läuft noch; die Summe wächst.`,
    runningMany: (count: number) => `${count} Sessions laufen noch; die Summe wächst.`
  },
  history: {
    title: 'Verlauf je Tag',
    label: {
      amount: (span: string) => `Geschätzte Kosten je Tag, ${span}`,
      tokens: (span: string) => `Tokens je Tag, ${span}`
    },
    /** Der Name eines Balkens. */
    day: (day: string, amount: string, tokens: string) => `${day}: ${amount}, ${tokens} Tokens`,
    noTokens: (day: string) => `${day}: keine Tokens`,
    withoutPrice: (tokens: string) => `davon ${tokens} ohne Preis`,
    peak: (day: string, value: string) => `Höchster Tag: ${day}, ${value}`,
    unknownOnly: 'Für diese Tage ist kein Preis bekannt.'
  },
  /** Ein Zeitraum ohne Tokens. */
  empty: {
    title: {
      7: 'Keine Tokens in den letzten 7 Tagen',
      30: 'Keine Tokens in den letzten 30 Tagen',
      all: 'Noch keine Tokens'
    },
    lastActive: (day: string) => `Zuletzt aktiv am ${day}.`
  },
  sections: {
    features: 'Features',
    featuresNote: 'jede Session zählt im Ordner einmal',
    epics: 'Epics',
    topSessions: 'Teuerste Sessions',
    byTicketType: 'Nach Ticket-Typ',
    byProvider: 'Nach Provider',
    byModel: 'Nach Modell',
    byEffort: 'Nach Effort',
    byTokenKind: 'Nach Art der Tokens',
    byTool: 'Nach Werkzeug',
    bySubagentType: 'Subagenten nach Typ',
    changedFiles: 'Geänderte Dateien',
    started: 'Gestartete Sessions',
    startedNote: 'eigene Summen, oben nicht enthalten',
    tickets: 'Tickets',
    sessions: 'Sessions',
    featureSessions: 'Sessions am Feature selbst',
    epicSessions: 'Mit dem Epic verknüpfte Sessions',
    metrics: 'Kennzahlen',
    bySkill: 'Nach Skill',
    pullRequests: 'Pull Requests'
  },
  groups: {
    noTicket: 'Ohne Ticket',
    noEpic: 'Ohne Epic',
    subagents: 'Subagenten'
  },
  columns: {
    epic: 'Epic',
    feature: 'Feature',
    ticket: 'Ticket',
    ticketType: 'Ticket-Typ',
    session: 'Session',
    status: 'Status',
    sessions: 'Sessions',
    start: 'Beginn',
    end: 'Ende',
    runtime: 'Laufzeit',
    tokens: 'Tokens',
    amount: 'Betrag (geschätzt)',
    reported: 'Betrag (gemeldet)',
    share: 'Anteil',
    shareOfFeature: 'Anteil am Feature',
    shareOfAmount: 'Anteil am Betrag',
    provider: 'Provider',
    model: 'Modell',
    requestedModel: 'angefragt',
    effort: 'Effort',
    tokenKind: 'Art',
    tool: 'Werkzeug',
    calls: 'Aufrufe',
    errors: 'Fehler',
    action: 'Aktion',
    sum: 'Summe',
    featureSum: 'Feature, jede Session einmal',
    ticketSum: 'Ticket, jede Session einmal',
    count: 'Anzahl',
    subagentType: 'Typ',
    skill: 'Skill',
    startedSum: 'Summe der gestarteten Sessions'
  },
  tokenKinds: {
    input: 'Eingabe',
    output: 'Ausgabe',
    cacheWrite5m: 'Cache schreiben (5 min)',
    cacheWrite1h: 'Cache schreiben (1 h)',
    cacheRead: 'Cache lesen'
  },
  /** Die Kennzahlen je Session (kosten/12); die Zahl steht davor. */
  metrics: {
    toolCalls: 'Werkzeugaufrufe',
    failed: (count: string) => `davon ${count} fehlgeschlagen`,
    subagents: 'Subagenten',
    changedFiles: 'geänderte Dateien',
    outsideFiles: (count: string) => `${count} außerhalb`,
    linesAdded: 'Zeilen hinzugefügt',
    linesRemoved: 'Zeilen entfernt',
    linesMissing: 'Zeilen',
    prompts: 'Prompts',
    turns: 'Turns',
    compactions: 'Verdichtungen',
    skills: 'Skills',
    webSearches: 'Websuchen',
    webFetches: 'Abrufe',
    toolTime: 'Werkzeugzeit',
    pullRequests: 'Pull Requests',
    worktree: 'im Worktree',
    notWorktree: 'nicht im Worktree'
  },
  /** Hinweise an einer Session oder einem Ticket (kosten/07). */
  notes: {
    shared: (count: number) => `geteilt mit ${count} Tickets`,
    startedFrom: (title: string) => `gestartet aus „${title}“`,
    subagents: (count: number) => (count === 1 ? '1 Subagent' : `${count} Subagenten`),
    transcriptGone: 'Transkript gelöscht',
    reported: 'Betrag gemeldet',
    includesOrigin: 'enthält Ursprung',
    outside: 'außerhalb der App gestartet',
    sharedSessions: (count: number) => (count === 1 ? '1 geteilte Session' : `${count} geteilte Sessions`),
    sharedSum:
      'Eine Session an mehreren Tickets zählt bei jedem Ticket voll, im Feature einmal. Darum ergeben die Zeilen mehr als die Summe.'
  },
  notFound: {
    epic: 'Epic nicht gefunden',
    feature: 'Feature nicht gefunden',
    ticket: 'Ticket nicht gefunden',
    session: 'Session nicht gefunden'
  },
  /** Die Seite „Kosten“ (kosten/06): Zurück-Link, Hinweise, Aufschlüsselungen, Export. */
  page: {
    back: 'Zurück',
    loading: 'Kosten werden gelesen …',
    loadFailed: 'Die Kosten ließen sich nicht lesen.',
    retry: 'Erneut versuchen',
    /** Ein Wert, den das Transkript nicht nennt (Provider, Effort). */
    unknown: 'unbekannt',
    providers: { anthropic: 'Anthropic', bedrock: 'Amazon Bedrock', vertex: 'Google Vertex AI' } as Record<
      string,
      string
    >,
    efforts: { low: 'Niedrig', medium: 'Mittel', high: 'Hoch', xhigh: 'Sehr hoch', max: 'Maximal' } as Record<
      string,
      string
    >,
    fromTimestamps: (count: number) =>
      count === 1 ? '1 Session aus Zeitstempeln' : `${count} Sessions aus Zeitstempeln`,
    groupByEpic: 'Nach Epic gruppieren',
    tickets: (count: number) => (count === 1 ? '1 Ticket mit Sessions' : `${count} Tickets mit Sessions`),
    withoutTicket: (count: number) =>
      count === 1
        ? '1 Session ohne verknüpftes Ticket, auch außerhalb der App gestartete'
        : `${count} Sessions ohne verknüpftes Ticket, auch außerhalb der App gestartete`,
    epicSessions: (count: number) => (count === 1 ? '1 Session, jede einmal' : `${count} Sessions, jede einmal`),
    topNote: 'nach geschätztem Betrag',
    breakdowns: 'Aufschlüsselung',
    overlapNote: 'Eine Session an Tickets mehrerer Typen zählt bei jedem Typ.',
    notices: {
      bookUnavailable:
        'Das Kostenbuch ist gerade nicht lesbar. Die Zahlen kommen nur aus den Transkripten; gelöschte fehlen.',
      bookNewer: 'Das Kostenbuch stammt von einer neueren Fassung von Minimap und bleibt unverändert.',
      bookRebuilt: (day: string) => `Das Kostenbuch wurde am ${day} aus den Transkripten neu aufgebaut.`,
      pricesInvalid: 'Einige eigene Preise sind ungültig; für diese Modelle gelten die eingebauten.'
    },
    export: {
      fileName: (day: string) => `kosten-${day}.csv`,
      saved: 'CSV gespeichert.',
      failed: { denied: 'Keine Rechte am gewählten Ort.', io: 'Die Datei ließ sich nicht schreiben.' },
      unknown: 'Der Export ist fehlgeschlagen.'
    },
    /** Nach „Für das Team speichern“ (kosten/09). */
    team: {
      saved: (file: string) => `Für das Team gespeichert unter ${file}. Mit Git teilen, damit andere es sehen.`,
      failed: {
        gone: 'Kein Ordner geöffnet.',
        denied: 'Keine Rechte am Ordner .minimap/usage.',
        'read-only': 'Der Ordner ist nur lesbar.',
        'no-space': 'Auf dem Laufwerk ist kein Platz mehr.',
        locked: 'Ein anderes Programm hält die Datei.',
        io: 'Die Datei ließ sich nicht schreiben.'
      },
      unknown: 'Speichern für das Team ist fehlgeschlagen.'
    }
  },
  /** Die Bezeichnung dieses Rechners in der Momentaufnahme (kosten/09), neben „Für das Team speichern“. */
  machine: {
    change: (label: string) => `Bezeichnung ändern, jetzt „${label}“`,
    title: 'Bezeichnung für das Team',
    intro:
      'So heißt dieser Rechner in der Momentaufnahme fürs Team, auch im Dateinamen. Vorgegeben ist der Name des Rechners.',
    field: 'Bezeichnung',
    save: 'Speichern',
    failed: {
      invalid: 'Die Bezeichnung darf nicht leer sein und höchstens 63 Zeichen haben.',
      io: 'Die Bezeichnung ließ sich nicht speichern.',
      unknown: 'Speichern der Bezeichnung ist fehlgeschlagen.'
    }
  }
}

export type CostsMessages = typeof costs
