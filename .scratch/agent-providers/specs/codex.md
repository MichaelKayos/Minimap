# Codex im Terminal und im Chat

Am Integrationsstand startet [der native Adapter](../../../src/main/adapters/electron/codex-provider.ts) einen eigenen Server. Der [Abo-Nachweis](../../native-agent-sessions/research/codex-subscription/README.md) betrifft diesen Weg. Der Nachweis eines Übergangs zur normalen CLI steht aus.

## Eine Anbieterkennung, getrennte Verbindungen

**Q51 · Aufbau** — Ein Anbieter codex bündelt Installation, Konten, Modelle, Erkennung, Verlauf, CLI, nativen Chat und später Turns. Die Bereitschaft jeder Art separat anzeigen.

**Q52 · Terminal** — Interaktive installierte CLI im gewählten Ordner mit gewohnten Einstellungen, Login, Anweisungen, Skills, MCP und Tasten. Keine Hooks oder Änderungen an der Konfiguration.

**Q53 · Zugang** — Offiziell erlaubte Verbindung bevorzugen, sonst offiziellen Anmeldeweg nutzen. Die eigene Chat-Anmeldung und die CLI getrennt anzeigen, solange gemeinsamer Zugriff unbelegt ist. Keine Tokens kopieren oder auf API-Abrechnung ausweichen.

**Q54 · Speicher** — Typ, Instanz, Speicherbereich, bestätigtes Konto und Thread unterscheiden. CLI-Profil und isoliertes CODEX_HOME je nativem Konto können verschiedene Daten enthalten.

**Q55 · Lesen** — Für geeignete Speicherbereiche zuerst [App Server](https://developers.openai.com/codex/app-server/) prüfen. thread/list für Seiten, thread/read für Metadaten ohne Resume, thread/turns/list und thread/items/list für Verlauf. Keine internen Datenbank- oder Transkriptleser ohne eigene Entscheidung.

**Q56 · Herkunft** — CLI, Desktop, IDE und Minimap erfassen, wenn Quelle und Umgebung belegbar sind. Herkunft und heutiger Besitzer sind getrennt. Quellenfilter und Unterordner prüfen, keine fremden Konten durchsuchen.

**Q57 · Früher Zugang** — Begrenztes Terminal erst nach sicherem Start, Ende und Wiederanbindung als experimentell kennzeichnen. Ohne Bindungsnachweis keine reguläre Session mit Resume, Verlauf oder Wechsel vortäuschen.

**Q58 · Identität prüfen** — Direktstart, vorab erzeugten und freigegebenen Thread mit [explizitem CLI-Resume](https://developers.openai.com/codex/cli/reference/) und gemeinsamen Server vergleichen. Auch Persistenz vor dem ersten Turn und konkurrierende Clients prüfen.

**Q59 · Threadwechsel** — Bei bestätigtem Wechsel im TUI alte Session samt Verweisen erhalten, alten Besitz belegt lösen und neue Zuordnung in derselben Kachel zeigen. Bei Zweifel sperren. Keine Ticketverknüpfungen übertragen.

**Q60 · Verlauf** — Gemeinsame Darstellung von Nutzer- und Agententext, gelieferten Zusammenfassungen, Werkzeugen, Resultaten, Dateien, Freigaben, Fragen, Fehlern und Systemereignissen. Für Chat, Archiv, Beobachtung und Inbox-Vorschau wiederverwenden.

**Q61 · Verzweigen** — Nur belegte Verzweigungspunkte anbieten. Ein Fork wird eine eigene Minimap-Session mit Verweis auf Ursprung und gegebenenfalls Nachrichtenposition.

**Q62 · Titel** — Lokaler Name hat Vorrang vor Anbietertitel. Umbenennen beim Anbieter ausdrücklich auswählen, Präferenz merken und wirksame Wahl anzeigen.

**Q63 · Archiv** — Standardmäßig lokal. Archivieren, Wiederherstellen und Löschen beim Anbieter getrennt und ausdrücklich anbieten.

**Q64 · Ohne Git** — Normale Ordner zulassen, wenn unterstützt. Git-Voraussetzung pro Aktion erklären. Kein automatisches Initialisieren oder Vertrauen.

**Q65 · Version** — Verifiziert, kompatibel, teilweise kompatibel, ungeprüft und inkompatibel je Fähigkeit unterscheiden. Neue Versionen sperren nur betroffene Wege.

**Q66 · Plattformen** — Windows x64, macOS Apple Silicon und experimentelles Linux unabhängig für Auflösung, Prozesse, Zugangsdaten und Funktionen prüfen.


## Gegenprobe zur Identität

Im selben Ordner gleichzeitig zwei eigene Starts und einen externen Start überlappen lassen. Vor und nach der ersten Nachricht, nach Neuladen und nach Wechsel im TUI die Zuordnung prüfen. Weder Titel, Zeit, aktueller Ordner, zuletzt geschriebene Datei, Bildschirmtext noch `--last` belegen Identität. Bei einem lebenden PTY ist lediglich „Terminal offen“ belegt. Ein Exit beweist keinen erfolgreichen Auftrag. Die [Paketprüfung](../../native-agent-sessions/issues/13-codex-paketabnahme.md) für Chat ersetzt diese Gegenprobe nicht.
