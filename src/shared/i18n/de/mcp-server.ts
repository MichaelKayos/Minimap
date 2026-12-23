import type { AgentDoorClosedReason, AgentDoorStateName } from '../../agent-api/door-state'
import type { McpEndpointStateName, McpServerName } from '../../mcp/endpoint'
import type { McpCallOutcome } from '../../mcp/monitor'
import type { ProjectAgentFile, ProjectEntryState } from '../../mcp/project-setup'

/**
 * Der MCP-Endpunkt (mcp-server/03): sein Zustand als Wort (Q3) und der eine Hinweis beim Start (Q20). Dazu die Gruppe
 * „MCP-Server“ der Einstellungen (Ticket 07, Clickdummy 02): Abschnitte *Endpunkt*, *Server*, *Im Projekt*
 * (Ticket 08) und *Ohne laufende App (stdio)* (Ticket 09). Der Name der Gruppe ist
 * `settingsPage.groups['mcp-server']`.
 */
export const mcpServer = {
  /** Je Zustand das Wort; wo ein Port dazugehört, mit ihm. */
  states: {
    off: () => 'aus',
    starting: () => 'startet',
    running: (port: number) => `läuft auf Port ${port}`,
    'port-in-use': () => 'Port belegt',
    'bind-failed': () => 'fehlgeschlagen',
    stopped: () => 'gestoppt'
  } satisfies Record<McpEndpointStateName, (port: number) => string>,
  /** „Mit der App starten“ traf auf einen belegten Port: einmal je Start, ruhig. */
  startupPortInUse: (port: number) => `MCP-Endpunkt nicht gestartet: Port ${port} belegt`,
  startupPortInUseDetail: 'Einen anderen Port wählst du unter Einstellungen → MCP-Server.',
  sections: { endpoint: 'Endpunkt', servers: 'Server', project: 'Im Projekt', stdio: 'Ohne laufende App (stdio)' },
  /** Abschnitt *Ohne laufende App (stdio)* (Ticket 09, Q28): zugeklappt, die Teile der Erweiterungen darunter. */
  stdio: { show: 'Anzeigen', hide: 'Ausblenden' },
  endpoint: {
    state: 'Zustand',
    address: 'Adresse',
    start: 'Starten',
    stop: 'Stoppen',
    retry: 'Erneut versuchen',
    withApp: 'Mit der App starten',
    port: 'Port',
    portRange: 'Port zwischen 1024 und 65535',
    token: 'Token',
    copy: 'Kopieren',
    copied: 'Kopiert',
    copyFailed: 'Nicht kopiert',
    renew: 'Token erneuern …'
  },
  /** Die lokale Tür der CLI (agenten-zugriff/16): ihr Zustand als Wort, geschlossen mit dem Grund als kurzem Wort. */
  door: {
    label: 'Lokale Tür',
    states: { opening: 'öffnet', open: 'offen', closed: 'geschlossen' } satisfies Record<AgentDoorStateName, string>,
    reasons: {
      'listen-failed': 'Lauschen',
      'access-list-failed': 'Zugriffsliste',
      'file-failed': 'Datei'
    } satisfies Record<AgentDoorClosedReason, string>
  },
  renew: {
    title: (connections: number) =>
      connections
        ? `Token erneuern und ${connections === 1 ? 'eine Verbindung' : `${connections} Verbindungen`} trennen?`
        : 'Token erneuern?',
    confirm: 'Erneuern',
    cancel: 'Abbrechen',
    /** Die Datei des Tokens ließ sich nicht schreiben; der alte gilt weiter. */
    failed: 'Token nicht erneuert: Die Datei ließ sich nicht schreiben.'
  },
  /** Abschnitt *Im Projekt* (Ticket 08, Q13, Q23): je Projektdatei die eigenen Einträge. */
  project: {
    noFolder: 'Kein Ordner offen',
    /** Zustand eines Eintrags als Wort (Q13). */
    states: {
      missing: 'nicht eingerichtet',
      configured: 'eingerichtet',
      modified: 'abweichend'
    } satisfies Record<ProjectEntryState, string>,
    noFile: 'Datei fehlt',
    /** Wann der Agent die Datei liest, wo es eine Bedingung gibt (10, 11); ohne sie steht nichts da. */
    trust: (file: ProjectAgentFile): string | undefined =>
      ({
        '.mcp.json': undefined,
        '.codex/config.toml': 'Codex liest die Datei nur in vertrauten Projekten.',
        '.gemini/settings.json': 'Gemini CLI liest die Datei nur in vertrauten Ordnern.'
      })[file],
    /**
     * Unter Windows (mcp-server, Entscheidung 2026-12-18): Die Einträge nennen den Ordner über `PWD`, das PowerShell
     * und cmd meist nicht setzen. Eine ruhige Zeile für den ganzen Abschnitt; der Befehl wird nicht übersetzt.
     */
    windowsPwd: 'Unter Windows braucht der Agent die Variable PWD. Git Bash setzt sie; in PowerShell vor dem Start:',
    windowsPwdCommand: '$env:PWD = (Get-Location)',
    /** Kein gültiges Dokument ihres Formats: Minimap schreibt nicht hinein (`file-invalid`). */
    invalid: 'Datei ungültig',
    setUp: 'Einrichten …',
    remove: 'Entfernen …',
    /** Das Schreiben ging nicht (Rechte, Platz, gesperrt). */
    writeFailed: (file: string) => `„${file}“ nicht geschrieben: Die Datei ließ sich nicht schreiben.`
  },
  /** Der Diff vor dem Schreiben (Q22, Q29). */
  diff: {
    setUpTitle: (file: string) => `Einträge in „${file}“ einrichten?`,
    createTitle: (file: string) => `„${file}“ anlegen?`,
    replaceTitle: 'Geänderten Eintrag ersetzen?',
    removeTitle: (file: string) => `Einträge aus „${file}“ entfernen?`,
    /** Die Datei änderte sich nach dem Diff (`file-changed`); der Dialog zeigt den neuen Stand. */
    changed: 'Die Datei hat sich geändert. Der Diff zeigt den neuen Stand.',
    setUp: 'Einrichten',
    replace: 'Ersetzen',
    remove: 'Entfernen',
    cancel: 'Abbrechen',
    label: 'Änderung',
    empty: 'Keine Änderung'
  },
  /** Die Namen der Server sind ihre Pfade am Endpunkt (Q1, Q2) und werden nicht übersetzt. */
  servers: { extensions: 'extensions', inbox: 'inbox', minimap: 'minimap', studio: 'studio' } satisfies Record<
    McpServerName | 'studio',
    string
  >,
  server: {
    /** Zustand der Zeile als Wort. */
    on: 'an',
    off: 'aus',
    internal: 'nur intern',
    unavailable: 'nicht verfügbar',
    clients: (count: number) => (count === 1 ? '1 Client' : `${count} Clients`),
    calls: (count: number) => (count === 1 ? '1 Aufruf' : `${count} Aufrufe`),
    details: 'Details',
    detailsOf: (name: string) => `Details von ${name}`,
    enable: (name: string) => `${name} einschalten`,
    tools: 'Werkzeuge',
    noTools: 'Keine Werkzeuge',
    connected: 'Verbunden',
    noClients: 'Keine Clients',
    /** Ein Client ohne `clientInfo` (Q4). */
    unknownClient: 'unbekannter Client',
    since: (time: string) => `seit ${time}`,
    recent: 'Letzte Aufrufe',
    noCalls: 'Keine Aufrufe',
    disconnect: 'Verbindungen trennen',
    columns: { time: 'Zeit', tool: 'Werkzeug', duration: 'Dauer', result: 'Ergebnis' },
    duration: (ms: number) => `${ms} ms`,
    /** Ein gelungener Aufruf von `view_capture` in der Liste der Aufrufe (agenten-zugriff/09). */
    glanceTaken: 'Blick aufgenommen',
    /** Ergebnis eines Aufrufs als Wort (Q4): *ok* oder der Grund aus der geschlossenen Menge. */
    results: {
      ok: 'ok',
      'folder-missing': 'ohne Ordner',
      /** `${PWD}` kam wörtlich an: Der Agent lief ohne die Variable (etwa PowerShell unter Windows). */
      'folder-unexpanded': 'Ordner-Variable nicht gesetzt',
      'folder-not-open': 'Ordner nicht offen',
      'tool-failed': 'fehlgeschlagen',
      'call-failed': 'fehlgeschlagen',
      'no-folder': 'ohne Ordner',
      blocked: 'Ordner gesperrt',
      outside: 'außerhalb des Ordners',
      exists: 'schon vorhanden',
      'no-template': 'Vorlage fehlt',
      missing: 'fehlt',
      'not-json': 'kein JSON',
      'invalid-manifest': 'Manifest ungültig',
      'dependencies-missing': 'Abhängigkeiten fehlen',
      'node-missing': 'node fehlt',
      'build-failed': 'Bau fehlgeschlagen',
      'no-bundle': 'Bündel fehlt',
      'app-not-running': 'App läuft nicht',
      'not-granted': 'nicht freigegeben',
      'not-development-folder': 'kein Entwicklungsordner',
      'switched-off': 'Erweiterungs-Entwicklung aus',
      'not-found': 'nicht gefunden',
      'invalid-input': 'Eingabe ungültig',
      'unknown-tool': 'Werkzeug unbekannt',
      failed: 'fehlgeschlagen',
      invalid_input: 'Eingabe ungültig',
      unsupported_version: 'Version nicht unterstützt',
      unauthorized: 'Verbindung nicht freigegeben',
      revoked: 'Freigabe zurückgenommen',
      conflict: 'Konflikt',
      unavailable: 'nicht verfügbar',
      busy: 'beschäftigt',
      expired: 'abgelaufen',
      limit_reached: 'Grenze erreicht',
      uncertain: 'unsicher',
      'unknown-operation': 'Operation unbekannt',
      'no-caller': 'Aufrufer unbekannt',
      'no-access': 'kein Zugriff',
      'access-pending': 'Zugriff angefragt',
      'access-expired': 'Zugriff abgelaufen',
      'access-revoked': 'Zugriff beendet',
      'outside-scope': 'andere Umgebung',
      'user-active': 'Nutzer arbeitet',
      'server-disabled': 'Server aus',
      'api-version-mismatch': 'Fassung passt nicht',
      'reply-too-large': 'Antwort zu groß',
      'operation-failed': 'fehlgeschlagen',
      'no-window': 'kein Fenster',
      'window-hidden': 'Fenster verborgen',
      'capture-failed': 'Aufnahme fehlgeschlagen'
    } satisfies Record<McpCallOutcome, string>
  }
}

export type McpServerMessages = typeof mcpServer
