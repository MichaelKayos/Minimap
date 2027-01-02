export const nativeOptions = {
  providerDefault: 'Anbieterstandard',
  usage: 'Kontext belegt',
  measure: {
    states: {
      reported: 'Gemeldet',
      estimated: 'Geschätzt',
      'last-known': 'Zuletzt bekannt',
      unknown: 'Unbekannt'
    },
    origin: 'Herkunft',
    measuredAt: 'Zeitpunkt',
    tokens: (used: string, limit: string) => `${used} von ${limit} Tokens`,
    free: (free: string) => `${free} frei`,
    hints: { 1: 'Kontext füllt sich', 2: 'Verdichtung oder Übergabe empfohlen', 3: 'Nur wenig Kontext verfügbar' },
    parts: 'Anteile',
    part: { instructions: 'Anweisungen', skills: 'Skills', files: 'Dateien', conversation: 'Gespräch' },
    remove: (name: string) => `${name} aus dem Entwurf entfernen`,
    quote: 'Zitat'
  },
  change: {
    write: 'Datei anlegen oder vollständig überschreiben',
    edit: 'Ein Vorkommen ersetzen',
    replaceAll: 'Alle Vorkommen ersetzen'
  },
  context: 'Kontext',
  model: 'Modell',
  effort: 'Aufwand',
  efforts: { default: 'Standard', low: 'Niedrig', medium: 'Mittel', high: 'Hoch', xhigh: 'Sehr hoch', max: 'Maximal' },
  // Denken bei Ollama statt Aufwand (ollama-integration/08, G20): Titel, die zwei Stufen und das Wort im Chip.
  thinking: { title: 'Denken', off: 'aus', on: 'an', chip: (state: string) => `Denken ${state}` },
  access: 'Berechtigungen',
  fileApproval: 'Mit Dateifreigabe',
  askFirst: 'Erst fragen',
  askCommands: 'Shell-Befehle einzeln anfragen lassen',
  shellWarning:
    'Jeder neue Befehl braucht deine Freigabe. Er läuft mit deinen Benutzerrechten und kann auch Dateien außerhalb des Arbeitsordners ändern oder löschen.',
  fileApprovalHint:
    'Mit Dateifreigabe fragt der Agent vor jeder Dateiänderung im Arbeitsordner nach. Shell-Befehle sind gesperrt.',
  selection: 'Modell und Aufwand',
  close: 'Schließen',
  unknown: 'Nicht bestätigt',
  provider: 'Anbieter',
  cwd: 'Arbeitsordner',
  branch: 'Branch',
  phase: 'Phase',
  references: 'Entwurfsbezüge',
  none: 'Keine Bezüge',
  profiles: {
    'read-only': 'Nur lesen',
    approval: 'Mit Freigabe',
    workspace: 'Arbeitsordner freigeben',
    full: 'Ohne Rückfragen'
  },
  workspaceHint:
    'Für einen Auftrag darf der Agent ohne weitere Rückfrage Dateien ändern und Befehle ausführen. Schreibzugriff besteht nur im Arbeitsordner. Der Netzwerkzugriff ist gesperrt.',
  autoEditHint:
    'Für einen Auftrag darf Claude Dateien im Arbeitsordner ohne Rückfrage ändern. Shell-Befehle bleiben gesperrt.',
  bypassHint:
    'Für einen Auftrag führt Claude Änderungen und Shell-Befehle ohne jede Rückfrage aus. Dateiwerkzeuge bleiben auf den Arbeitsordner begrenzt, Befehle laufen mit deinen Benutzerrechten und können außerhalb davon wirken. Nur in Projekten wählen, denen du vertraust.',
  // Bestätigung von „Ohne Rückfragen“ an Ort und Stelle (cli-aufrufe/40): Zustand als Wort, die zwei Knöpfe.
  fullConfirmation: { pending: 'Bestätigung offen', confirm: 'Bestätigen', cancel: 'Abbrechen' },
  modelFixed: 'Das Modell ist je Session fest. Ein anderes Modell heißt neue Session.',
  locked: 'Das Profil lässt sich erst nach dem laufenden Auftrag ändern.',
  unavailable: 'Die Laufzeit hat die erforderlichen Schutzmaßnahmen für Änderungen nicht bestätigt.',
  denied: 'Der Start mit dem gewählten Profil wurde abgelehnt. Die bestätigten Rechte bleiben unverändert.',
  adjusted: 'Die bisherige Stufe ist für dieses Modell nicht verfügbar. Der Anbieterstandard wurde gewählt.',
  unset: 'Die bisherige Stufe ist nicht verfügbar. Der Anbieter hat keinen Standard bestätigt.',
  expired: 'Die Anfrage ist abgelaufen.',
  accepted: 'Einmal erlaubt',
  acceptedSession: 'Für diese Session erlaubt',
  rejected: 'Abgelehnt',
  answered: 'Beantwortet',
  resolved: 'Anfrage abgeschlossen',
  single: 'Diese Entscheidung gilt nur für die angezeigte Aktion.',
  sessionScope:
    '„Einmal erlauben“ gilt nur für die angezeigte Aktion, „Für diese Session erlauben“ für alle Dateiänderungen außer an Dateien mit Zugangsdaten, bis die Session schließt.',
  commandScope: '„Für diese Session erlauben“ gilt für genau diesen Befehl, bis die Session schließt.',
  toolScope: (name: string) =>
    `„Einmal erlauben“ gilt nur für die angezeigte Aktion, „Für diese Session erlauben“ für alle Aufrufe von ${name}, bis die Session schließt.`,
  /** Der Prompt der eigenen Schleife von Ollama in den Session-Details (G17). */
  systemPrompt: 'Systemprompt',
  // Wörter der Session unter dem Eingabefeld (ollama-integration/08): Tokens des letzten Laufs, „lokal“ statt Kosten
  // (G21) und „Nur Chat“ bei einem Modell ohne Werkzeuge (G6).
  facts: {
    local: 'lokal',
    cloud: 'Cloud',
    chatOnly: 'Nur Chat',
    tokens: (input: string, output: string) => `${input} ein · ${output} aus`
  },
  choose: 'Bitte wählen'
}
