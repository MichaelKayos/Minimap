export const nativeInventory = {
  title: 'Werkzeuge und Anweisungen',
  adapter: 'Nativer Chat',
  local: 'Lokale Einträge',
  claude: { read: 'Read, Glob, Grep', edit: 'Edit, Write', shell: 'Bash' },
  codex: { read: '@', edit: 'apply_patch', shell: 'shell' },
  headline:
    'Die verfügbaren Werkzeuge richten sich nach den aktuellen Rechten. Lokale Einstellungen bestätigen nicht, was der Anbieter geladen hat.',
  tools: 'Werkzeuge',
  skills: 'Skills',
  instructions: 'Projektanweisungen',
  mcp: 'MCP-Server',
  plugins: 'Plugins',
  memory: 'Gedächtnis',
  labels: {
    read: 'Dateien lesen und durchsuchen',
    edit: 'Dateien ändern',
    shell: 'Befehle ausführen',
    attachments: 'Anhänge',
    images: 'Bildeingabe'
  },
  states: {
    available: 'Verfügbar',
    approval: 'Jedes Mal fragen',
    off: 'Nicht freigegeben',
    disabled: 'Deaktiviert',
    configured: 'Konfiguriert',
    found: 'Gefunden',
    unknown: 'Unbestätigt',
    unsupported: 'Nicht unterstützt',
    model: 'Für dieses Modell nicht verfügbar'
  },
  locations: {
    project: 'Projekt',
    user: 'Benutzer',
    agents: 'Benutzer',
    managed: 'Organisation',
    runtime: 'Session-Katalog'
  },
  notes: {
    skills:
      'Prüfe, welche Skills du dieser Nachricht hinzufügen kannst. Verwendbar sind nur Einträge aus dem Session-Katalog.',
    claudeSkills: 'Claude erhält ausgewählte Projekt-Skills als Text. Skripte und Erweiterungen bleiben inaktiv.',
    instructions:
      'Füge eine Projektdatei zum Entwurf hinzu, um sie mit der nächsten Nachricht zu senden. Automatisches Laden ist unbestätigt.',
    mcp: 'Bestätige die Verbindung mit einem lokalen Server und gib jeden Werkzeugaufruf einzeln frei.',
    plugins: 'Der native Chat kann keine lokalen Plugins aktivieren.',
    memory: 'Automatisches Gedächtnis ist unbestätigt. Inhalte bleiben privat.',
    claudeMemory: 'Das automatische Gedächtnis ist in nativen Claude-Sessions ausgeschaltet.'
  },
  check: 'Skills prüfen',
  checking: 'Prüfe …',
  unavailable: 'Der Session-Katalog konnte nicht geprüft werden.',
  unsupported: 'Dieser Anbieter bietet keine Skill-Auswahl an.',
  idle: 'Prüfe die Skills, sobald die Session frei ist.',
  empty: 'Keine lokalen Einträge gefunden',
  emptyRuntime: 'Keine verfügbaren Skills',
  refresh: 'Aktualisieren',
  loading: 'Prüfe lokale Einstellungen …',
  failed: 'Die lokalen Einstellungen konnten nicht geprüft werden.',
  partial: 'Einige Einstellungen konnten nicht geprüft werden.',
  add: 'Zum Entwurf',
  included: 'Hinzugefügt',
  terminal: 'Neue Terminal-Session …',
  handoff:
    'Verwende für weitere Werkzeuge die ursprüngliche CLI. Die neue Session übernimmt weder Gesprächsverlauf noch Freigaben.',
  blocked: 'Der Terminalmodus ist für diesen Anbieter in der Umgebung nicht verfügbar.',
  close: 'Schließen'
}
