/**
 * Die Glieder von `core`, die jede Kern-Erweiterung nutzen darf, jedes mit Grund (erweiterungen/19, Kriterium 7);
 * geprüft in `core-glieder.test.ts`. Eine eigene Datei, weil die Liste mit jeder Kern-Erweiterung wächst.
 */
export interface Allowed {
  readonly member: string
  readonly reason: string
}

export const ALLOWED: { readonly [id: string]: readonly Allowed[] } = {
  'harness-details': [
    { member: 'settings', reason: 'Liest die ausdrückliche Entscheidung zur Aufbewahrung der Laufzeiten aller Züge.' },
    { member: 'registry', reason: 'Bindet die Lesung an den Ordner des anfragenden Fensters.' },
    {
      member: 'nativeSessions',
      reason: 'Nur gespeicherte Aufträge dieses Projekts lesen, ohne die Bedienung einer Sitzung zu übernehmen.'
    }
  ],
  'git-control-center': [],
  'github-control-center': [],
  diagrams: [],
  git: [
    {
      member: 'registry',
      reason: 'Ordner und Seiten der Fenster für Wächter und Prüfung; die API v1 kennt keine Fenster.'
    },
    {
      member: 'system',
      reason: 'Shell und Dialog des Systems (Ordner öffnen, Rückfragen); außerhalb der Gurte von Q6.'
    },
    { member: 'scopes', reason: 'Bereich je Verbindung (`scopeOf`) für die Wächter von Branch und Checkout.' },
    { member: 'platform', reason: 'Plattform der App für Pfade und Befehle; Innenleben des Kerns.' },
    {
      member: 'nativeSessions',
      reason:
        'Wer in eine native Session schreibt, bevor Git schreibt (`gitWriterAuthorization`); Innenleben des Kerns.'
    },
    { member: 'pty', reason: 'Befehle der Git-Leiste im PTY; PTY schließt Q21 aus.' },
    {
      member: 'list',
      reason: 'Sessions je Ordner, die einen Worktree nutzen; die API v1 liest Sessions nur als Liste.'
    },
    {
      member: 'reviewProfile',
      reason:
        'Gespeicherte Prüfstände der Dateien eines Worktrees (Port `ReviewProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    { member: 'worktreeHolds', reason: 'Was einen Worktree hält, geteilt mit Worktrees; Innenleben des Kerns.' },
    {
      member: 'setupAllowed',
      reason: 'Regel der Anbieter, ob die Vorbereitung Befehle ausführt (Q34); Provider-Port.'
    },
    { member: 'previews', reason: 'Vorschauen der Dateien im Worktree; Innenleben des Kerns.' },
    {
      member: 'unattendedAccount',
      reason:
        'Das Standardkonto des Ordners für den Commit-Vorschlag (mehrere-konten/08); die API v1 kennt keine Konten.'
    },
    {
      member: 'claudeCalls',
      reason: 'Der Startdienst für den Commit-Vorschlag mit Claude (cli-aufrufe/02); die API v1 kennt keine Aufrufe.'
    },
    {
      member: 'prompts',
      reason:
        'Prompttexte des Commit-Vorschlags mit den Abweichungen des Nutzers (cli-aufrufe/15); Innenleben des Kerns.'
    }
  ],
  'system-monitor': [
    { member: 'ports.processMetrics', reason: 'Messwerte der Prozesse der App; die API v1 kennt keine Prozesse.' },
    { member: 'ports.systemProcesses', reason: 'Prozesse des Systems; außerhalb der Gurte von Q6.' },
    { member: 'terminals', reason: 'Prozessbäume der PTYs; PTY schließt Q21 aus.' },
    { member: 'registry', reason: 'Fenster und Seiten des Kerns fokussieren; die API v1 kennt keine Fenster.' },
    { member: 'scopes', reason: 'Bereich je Verbindung (`scopeOf`) für Abos der Seite; Router-Innenleben.' },
    { member: 'log', reason: 'Protokoll der App mit Fehlerobjekt; `api.logger` nimmt nur Text.' }
  ],
  canvas: [
    { member: 'files', reason: 'Dateien des Ordners mit Wächter und Bildern; `api.files` liest nur Text.' },
    { member: 'images', reason: 'Bild-Ressourcen der Seite (`image-resources`); die API v1 hat keine.' },
    { member: 'registry', reason: 'Ordner einer Verbindung (`environmentOf`); die API v1 kennt keine Fenster.' },
    { member: 'scopes', reason: 'Bereich je Verbindung (`scopeOf`) für die Wächter je Fenster.' },
    { member: 'log', reason: 'Protokoll der App mit Fehlerobjekt; `api.logger` nimmt nur Text.' },
    {
      member: 'ports.whiteboardProfile',
      reason: 'Index und Ansichten der Whiteboards in den lokalen App-Daten (whiteboards/06).'
    },
    { member: 'appFiles', reason: 'Ordner der persönlichen Whiteboards im Profil; die API v1 kennt keinen.' }
  ],
  worktrees: [
    { member: 'worktrees', reason: 'Worktrees des Kerns anlegen und entfernen; rohes Git schließt Q21 aus.' },
    { member: 'registry', reason: 'Ordner der Fenster, deren Worktrees sie zeigt; die API v1 kennt keine Fenster.' },
    { member: 'system', reason: 'Shell des Systems (Ordner öffnen); außerhalb der Gurte von Q6.' },
    { member: 'worktreeHolds', reason: 'Was einen Worktree hält (Sessions, Vorbereitung); Innenleben des Kerns.' },
    { member: 'git', reason: 'Kennung des Checkouts für `worktrees.*` (architecture/127); der Port `Git` des Kerns.' },
    { member: 'gitFiles', reason: 'Liste der Worktrees aus Git für `worktrees.*`; rohes Git schließt Q21 aus.' }
  ],
  // Die Erweiterungs-Entwicklung (erweiterungen/32): Entwicklermodus, Ausnahme von der Vertrauensfrage.
  'extension-development': [
    {
      member: 'extensionProfile',
      reason:
        'Entwicklungsordner und Grants der Werkzeuge (Port `ExtensionProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    { member: 'appFiles', reason: 'Der Ordner `userData/extensions` der Nutzer-Erweiterungen; Innenleben des Kerns.' },
    { member: 'files', reason: 'Liest `extension.json` im gewählten Ordner, der kein offener Ordner sein muss.' },
    { member: 'platform', reason: 'Pfadregeln der Plattform für den Vergleich der Ordner; Innenleben des Kerns.' },
    { member: 'registry', reason: 'Ob das Fenster einen Ordner zeigt (`here`); die API v1 kennt keine Fenster.' },
    { member: 'system', reason: 'Der Ordnerdialog des Systems; nur er wählt den Entwicklungsordner (Q36).' },
    {
      member: 'userExtensions',
      reason: 'Nach einer Wahl gilt die Ausnahme sofort (`exemptionChanged`); der Lader gehört dem Kern (Q7).'
    },
    { member: 'extensionHost', reason: 'Nach einer Wahl gleicht der Erweiterungs-Host neu ab (`refresh`).' },
    {
      member: 'ports.extensionTools',
      reason: 'Pipe und Dateien für `--mcp-config` der Werkzeuge „extensions“; außerhalb der Gurte von Q6.'
    },
    {
      member: 'extensionToolAnswers',
      reason: 'Die Regeln der Antworten der Werkzeuge (Liste, Aufsicht, Journal); MCP-Prozess und Endpunkt sind Kern.'
    },
    {
      member: 'quitting',
      reason: 'Beim Beenden bleiben die Dateien der Grants (`app-not-running`); nur Abschalten heißt `switched-off`.'
    }
  ],
  'design-studio': [
    {
      member: 'studioInventory',
      reason: 'Projektbezogene Lesesicht auf Laufzeiten und Wächter. Die API v1 kennt keine Prozessregistrierungen.'
    },
    {
      member: 'ports.captureStore',
      reason:
        'Ablage der Aufnahmen in den lokalen App-Daten (design-studio/14); die API v1 schreibt keine Dateien der App.'
    },
    {
      member: 'ports.studioTool',
      reason: 'Pipe und Dateien für `--mcp-config` des Werkzeugs `report_result`; außerhalb der Gurte von Q6.'
    },
    {
      member: 'studioProfile',
      reason:
        'Ablage, Zuordnungen und Grants des Studios (Port `StudioProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    {
      member: 'appFiles',
      reason: 'Ordner der App für Aufnahmen und Werkzeug; die API v1 schreibt keine Dateien der App.'
    },
    {
      member: 'files',
      reason: 'Prototypen, Notizen und Übergaben im Ordner mit Schreibregeln; `api.files` liest nur Text.'
    },
    { member: 'watcher', reason: 'Dateiwächter des Kerns für Prototypen und Notizen; `api.files.poll` reicht nicht.' },
    { member: 'registry', reason: 'Ordner und Seite des Fensters je Anfrage; die API v1 kennt keine Fenster.' },
    { member: 'log', reason: 'Protokoll der App mit Fehlerobjekt; `api.logger` nimmt nur Text.' },
    {
      member: 'list',
      reason: 'Sessions des Ordners für Zuordnung und Übergabe; die API v1 liest keine Sessions des Kerns.'
    },
    { member: 'terminals', reason: 'Übergabe an eine laufende Session im Terminal; PTY schließt Q21 aus.' },
    { member: 'platform', reason: 'Pfadregeln der Plattform; Innenleben des Kerns.' },
    {
      member: 'cli',
      reason: 'PID einer Session aus `claude agents` für das Werkzeug; Provider-Port schließt Q21 aus.'
    },
    {
      member: 'scopes',
      reason: 'Bereich je Fenster: Prüftab-Freigaben enden mit dem Fenster (S10); die API v1 kennt keine Fenster.'
    },
    {
      member: 'system',
      reason: 'Ordnerdialog des Systems für Designsysteme; die API v1 hat keine Dialoge des Systems.'
    },
    {
      member: 'guests',
      reason:
        'Die Gäste des Kerns (erweiterungen/30): Anmeldung der Quellen, Studio-Tabs und Prüftab; Innenleben des Kerns.'
    },
    { member: 'localTools', reason: 'Das Werkzeug im Prozess für Ollama (G12), solange das Studio läuft.' }
  ],
  'studio-assistants': [
    {
      member: 'assistants',
      reason:
        'Dienst des Kerns (Anbieter, Dialog, Bereich, Leasing eines Terminals), geteilt mit dem Workflow-Assistenten; Provider-Port und PTY schließen Q21 aus.'
    },
    {
      member: 'research',
      reason:
        'Interviews, Recherche und Belege der Personas im lokalen Profil (Port `ResearchProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    {
      member: 'files',
      reason: 'Personas und Fassungen der Ideen unter `.minimap/studio/` mit Schreibregeln; `api.files` liest nur Text.'
    },
    { member: 'registry', reason: 'Ordner des Fensters je Anfrage; die API v1 kennt keine Fenster.' }
  ],
  inbox: [
    {
      member: 'ports.systemNotice',
      reason: 'Hinweis des Systems; die API v1 hat keine Hinweise außerhalb des Fensters.'
    },
    { member: 'ports.inboxHost', reason: 'Prozess der Zustellung im Hintergrund; außerhalb der Gurte von Q6.' },
    {
      member: 'ports.inboxJournal',
      reason: 'Journal der Inbox auf der Platte; die API v1 schreibt keine Dateien der App.'
    },
    { member: 'policy', reason: 'Regeln der Anbieter je Ordner; Provider-Port schließt Q21 aus.' },
    {
      member: 'inboxProfile',
      reason:
        'Entwürfe, Ansicht und Zurückgestelltes der Inbox (Port `InboxProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    {
      member: 'reviewProfile',
      reason:
        'Verknüpfungen der Prüfgespräche mit Chats (Port `ReviewProfile`, erweiterungen/27); Innenleben des Workflows.'
    },
    { member: 'appFiles', reason: 'Dateien der App (Journale); die API v1 schreibt keine Dateien der App.' },
    { member: 'files', reason: 'Dateien des Ordners mit Wächter; `api.files` liest nur Text.' },
    { member: 'gitFiles', reason: 'Dateien aus Git lesen; rohes Git schließt Q21 aus.' },
    { member: 'git', reason: 'Der Port `Git` (Inbox, Checkout, architecture/134); rohes Git schließt Q21 aus.' },
    { member: 'watcher', reason: 'Dateiwächter des Kerns; `api.files.poll` reicht für Journale nicht.' },
    { member: 'log', reason: 'Protokoll der App mit Fehlerobjekt; `api.logger` nimmt nur Text.' },
    { member: 'agentProvider', reason: 'Turns der Agenten; Provider-Port schließt Q21 aus.' },
    { member: 'providers', reason: 'Instanzen der Anbieter; Provider-Port schließt Q21 aus.' },
    {
      member: 'unattendedAccount',
      reason: 'Konto und Kontozustand einer Zustellung (mehrere-konten/08); die API v1 kennt keine Konten.'
    },
    { member: 'platform', reason: 'Plattform der App für Pfade; Innenleben des Kerns.' },
    { member: 'terminals', reason: 'Leasing und Anhängen von PTYs; PTY schließt Q21 aus.' },
    {
      member: 'sessionTools',
      reason: 'Werkzeugsätze vor dem Fortsetzen auffrischen (Token des Studios); Innenleben des Kerns.'
    },
    { member: 'list', reason: 'Sessions mit Verlauf; die API v1 liest Sessions nur als Liste.' },
    { member: 'registry', reason: 'Fenster und Aufmerksamkeit je Ordner; die API v1 kennt keine Fenster.' },
    { member: 'scopes', reason: 'Bereich je Verbindung (`scopeOf`) für Abos der Seite.' },
    { member: 'tray', reason: 'Der eine Tray der App (ADR 0025); die API v1 hat keinen Tray.' },
    {
      member: 'ports.inboxHttpServer',
      reason: 'Server `/mcp/inbox` am MCP-Endpunkt (mcp-server/05); die API v1 kennt keinen HTTP-Server.'
    },
    { member: 'ports.inboxBundling', reason: 'Kürzere Ruhefenster für den Testbuild (agent-inbox/55).' },
    {
      member: 'mcpEndpoint',
      reason: 'Einhängen unter `/mcp/inbox` am MCP-Endpunkt des Kerns (mcp-server/05); die API v1 kennt ihn nicht.'
    },
    {
      member: 'settings',
      reason: 'Schalter `mcpServerInbox` des Kerns (mcp-server/05); `api.settings` liest nur eigene Einstellungen.'
    },
    {
      member: 'sessionServerFiles',
      reason: 'Neues Token vor dem Wecken einer Session (agenten-zugriff/27); die API v1 weckt keine Sessions so.'
    },
    {
      member: 'contributions',
      reason:
        'Entscheidungen der Workflows (agent-driven-interactions/22); Dienste einer anderen Kern-Erweiterung, die API v1 kennt sie nicht.'
    },
    {
      member: 'autopilot',
      reason: 'Stand des Autopiloten je Ordner für die Zustellung (Q94); Innenleben des Workflows.'
    },
    {
      member: 'autopilotDecisions',
      reason: 'Entscheidungsläufe des Autopiloten (Port `AutopilotDecisionRuns`, Q94); Innenleben des Workflows.'
    },
    {
      member: 'autopilotQuestions',
      reason: 'Rückfragen des Autopiloten (Port `AutopilotQuestionRuns`, agent-inbox/13); Innenleben des Workflows.'
    },
    {
      member: 'prompts',
      reason: 'Prompttexte der Zustellung mit den Abweichungen des Nutzers (cli-aufrufe/18); Innenleben des Kerns.'
    }
  ],
  // Die Interaktionsseiten (agent-driven-interactions): Speicher im Profil, MCP-Server, Gäste und Übernahme ins Projekt.
  interactions: [
    // Die Ports aus `InteractionPorts` (`interactions/parts.ts`), seit erweiterungen/63 mitgezählt.
    {
      member: 'ports.interactionGuests',
      reason: 'Browser-Host der Seiten mit eigener Policy (Ticket 03); die API v1 kennt keine Gäste.'
    },
    {
      member: 'ports.interactionPackages',
      reason:
        'Unveränderliche Stände und Entwürfe der Pakete in den App-Daten (Ticket 12); die API v1 schreibt keine Dateien der App.'
    },
    {
      member: 'ports.interactionSnapshots',
      reason: 'Eingefrorene Stände für die Kopie ins Studio (Ticket 20); die API v1 liest keine Dateien der App.'
    },
    {
      member: 'ports.interactionFileCopies',
      reason: 'Geprüfte Dateikopien je Gast in den App-Daten (Ticket 10); die API v1 schreibt keine Dateien der App.'
    },
    {
      member: 'ports.networkTransport',
      reason:
        'Transport der freigegebenen Netzaufrufe (Ticket 35), noch ohne Adapter; die API v1 vermittelt keine Netzaufrufe.'
    },
    {
      member: 'ports.interactionExportRenderer',
      reason: 'PDF und PNG eines Exports (Ticket 24); die API v1 rendert keine Seiten.'
    },
    {
      member: 'ports.interactionExportFiles',
      reason: 'Atomares Schreiben der Zieldatei eines Exports (Ticket 24); `api.files` liest nur Text.'
    },
    { member: 'platform', reason: 'Plattform der App für Pfade und Vergleich der Ordner; Innenleben des Kerns.' },
    {
      member: 'interactionProfile',
      reason:
        'Fragen, Wahl je Umgebung, Vorlagen, Komponenten und Verknüpfungen (Port `InteractionProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    {
      member: 'studioProfile',
      reason: 'Zuordnung Prototyp zu Session des Studios (Port `StudioProfile`, Ticket 20); Innenleben des Studios.'
    },
    {
      member: 'appFiles',
      reason:
        'Ordner der vorbereiteten Pakete und der eingefrorenen Stände der Seiten; die API v1 schreibt keine Dateien der App.'
    },
    { member: 'log', reason: 'Protokoll der App mit Fehlerobjekt; `api.logger` nimmt nur Text.' },
    {
      member: 'registry',
      reason: 'Fenster und Ordner der Umgebungen für Läufe und Gäste; die API v1 kennt keine Fenster.'
    },
    {
      member: 'agentRuns',
      reason:
        'Laufende eigene Agenten aus den Tokens der Agenten-API (agenten-zugriff/27); die API v1 kennt keine Läufe.'
    },
    {
      member: 'sessionServerFiles',
      reason:
        'Ob dieser Build den Server `minimap` für eigene Sessions startet (agenten-zugriff/27); Innenleben des Kerns.'
    },
    { member: 'scopes', reason: 'Bereich je Verbindung (`scopeOf`) für die Gäste eines Fensters.' },
    {
      member: 'settings',
      reason: 'Die Vorgabe `interactionsDefault` und der Skill mit `onSet`; `api.settings` meldet keine Änderung.'
    },
    {
      member: 'files',
      reason:
        'Übernahme in die Spezifikation, Kopie ins Studio und Teamvorlagen mit Schreibregeln; `api.files` liest nur Text.'
    },
    {
      member: 'contributions',
      reason:
        'Übergabe über die Inbox und Warten des Autopiloten (Ticket 21, Q94); Dienste einer anderen Kern-Erweiterung.'
    },
    { member: 'system', reason: 'Speicherdialog des Exports (Ticket 24); außerhalb der Gurte von Q6.' }
  ],
  // Die Pull Requests (native-pull-requests): Datensätze im Ordner, private Rangfolge, GitHub-Abgleich.
  'pull-requests': [
    {
      member: 'git',
      reason: 'Der Port `Git` für Branches, Worktrees und Merge (architecture/134); rohes Git schließt Q21 aus.'
    },
    {
      member: 'files',
      reason: 'Versionierte Datensätze unter `.minimap/pull-requests/` mit Schreibregeln; `api.files` liest nur Text.'
    },
    {
      member: 'prProfile',
      reason: 'Private Rangfolge und Favoriten (Port `PullRequestProfile`); die API v1 hat nur eigene Einstellungen.'
    },
    {
      member: 'workflows',
      reason: 'Läufe des Workflows je Ordner (Port `WorkflowProfile`); Innenleben des Workflows.'
    },
    { member: 'workContexts', reason: 'Arbeitsstände und ihre Zuordnung (M15); Innenleben des Kerns.' },
    {
      member: 'ports.pullRequestGit',
      reason: 'GitHub-Abgleich, Push und Merge über `gh` und Git; außerhalb der Gurte von Q6.'
    },
    {
      member: 'machine',
      reason: 'Kennung und Name dieses Rechners für seinen Anspruch auf einen Pull Request (workflows/85, ADR 0052).'
    },
    {
      member: 'ports.prPersonalGit',
      reason: 'Der persönliche Stand je Arbeitsbereich über Git und `gh` (native-pull-requests/20); außerhalb von Q6.'
    },
    {
      member: 'board',
      reason: 'Liest das Board für die Tickets eines Arbeitspakets (native-pull-requests/19); Innenleben des Workflows.'
    },
    {
      member: 'boardConfig',
      reason:
        'Die Board-Einstellung des Ordners für das Arbeitspaket (native-pull-requests/19); Innenleben des Workflows.'
    },
    {
      member: 'autopilot',
      reason: 'Weckt den Autopiloten nach einer Änderung am PR (`touch`); Innenleben des Workflows.'
    },
    { member: 'scopes', reason: 'Bereich je Verbindung (`scopeOf`): Ein Abruf bei der Plattform endet mit ihr.' },
    {
      member: 'capabilities',
      reason:
        'Die Plattform einer anderen Erweiterung (`pull-request-source`, ADR 0058); die API v1 liest keine Fähigkeiten.'
    },
    {
      member: 'settings',
      reason: 'Abstand der Abfragen mit `onSet` (workflows/86); `api.settings` meldet keine Änderung.'
    },
    { member: 'registry', reason: 'Ordner einer Verbindung (`environmentOf`); die API v1 kennt keine Fenster.' }
  ],
  // Azure DevOps (azure-devops/02): Verbindung eines Ordners mit einem Projekt, gelesen über `az`.
  'azure-devops': [
    {
      member: 'ports.azureDevOps',
      reason: 'Lesende Vorgänge über `az` (ADR 0057); Programme startet die API v1 nicht.'
    },
    {
      member: 'ports.azurePullRequestWrites',
      reason: 'Die benannten schreibenden Vorgänge an Pull Requests über `az` (ADR 0058); wie `ports.azureDevOps`.'
    },
    {
      member: 'ports.azureOrigin',
      reason: 'Die Adresse von `origin` für den Vorschlag; `api.git` nennt keine Remotes.'
    },
    {
      member: 'files',
      reason: 'Dateien unter `.minimap/azure-devops/` mit `expect`, Anlegen und Löschen; `api.files` liest nur Text.'
    },
    {
      member: 'registry',
      reason:
        'Ordner einer Verbindung und die Fenster eines Ordners (`environmentPages`); die API v1 kennt keine Fenster.'
    },
    { member: 'watcher', reason: 'Änderungen unter `.minimap/azure-devops/`; `files.changed` lässt `.minimap` aus.' },
    { member: 'log', reason: 'Protokoll der App mit Fehlerobjekt; `api.logger` nimmt nur Text.' },
    { member: 'appFiles', reason: 'Privater Ordner für die Bodys der Aufrufe von `az`; Dateien der App.' },
    { member: 'scopes', reason: 'Die Prüfung endet mit dem Fenster, das sie begann; die API v1 kennt keine Fenster.' }
  ]
}
