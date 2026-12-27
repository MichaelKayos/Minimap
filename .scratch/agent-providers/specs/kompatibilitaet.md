# Abnahme und Kompatibilität

Stand 13. Dezember 2026, [Prüfzweig](pruefzweig.md). Die Tabelle trennt bestätigte Arbeitsabläufe von noch offenen Nachweisen.

| Weg | Vorhanden | Nächster Nachweis |
| --- | --- | --- |
| Claude Code · Terminal | Hintergrundstart, Attach, Verlauf und Erkennung | Regression pro Plattform einschließlich Übernahme, /clear und /bg |
| Codex · Chat | [Windows x64, Paket 0.1.0, CLI 0.175.0](../../native-agent-sessions/issues/13-codex-paketabnahme.md). ChatGPT-Anmeldung, Ablehnung, Einzelfreigaben für Patch und Befehl, Testausgabe, Diff, Neuladen und Neustart bestätigt. | Andere Plattformen, Kontofehler, Screenreader und verknüpfter Worktree |
| Codex · Terminal | Windows x64, macOS und Linux, ohne Schalter (mehrere-konten/15). Test-App mit Ersatzprogramm hat Start, Übergabe eines Arguments, Wiederanbindung an dieselbe PTY und Schließen geprüft. [CLI-Probe 0.175.0](../research/codex/README.md) mit temporärem Profil separat. | Reale Starts je System (mehrere-konten/13), exakte Thread-ID vor der ersten Nachricht und Threadwechsel in der CLI bleiben offen. |
| Codex · Weitere Verläufe | Nur lesend, mit dem bereits verbundenen isolierten Chatprofil und geprüftem Konto. Protokoll und Oberfläche mit Testdaten geprüft. | Kein automatischer Zugriff auf einen fremden CLI-Datenbestand. Tatsächliche Herkunft und Besitz sind durch eine Liste allein nicht belegt. |
| Codex · Wechsel | Offen | Gleiches Gespräch und exklusive Freigabe in beiden Richtungen |
| Claude Code · Chat | [Windows x64, Paket 0.1.0, CLI 2.1.346](../../native-agent-sessions/issues/15-claude-code-abo-qualifizieren.md). Sonnet hat nach erneuter Anmeldung eine Datei gelesen, bearbeitet und den Test ausgeführt. Bearbeitung und Befehl wurden einzeln bestätigt. | Abrechnung, weitere Kontotypen, Plattformen und Vertrieb. Lokale Projektskills sind mit Testdaten geprüft. |
| Weitere Laufzeit mit ACP | Offen | native-agent-sessions/14 und gemeinsame Suite |

## Lokale Protokollprüfung im Chat

Unter **Anbieter → Lokale Diagnose** prüft Minimap auf Wunsch beide Programme ohne Modellaufruf. Der Bericht trennt die installierte Version von der nachgewiesenen Protokollstufe. Anmeldung, Modellzugriff, Ordnerregeln und die Auswahl im Chat können die Rechte weiter einschränken. Bei fehlendem Nachweis bleibt der Chat gesperrt. Für das Terminal gilt eine eigene Prüfung.

| Laufzeit | Einzelfreigaben | Andere Versionen |
| --- | --- | --- |
| Codex unter Windows x64 | 0.175.0 mit passendem lokal erzeugtem JSON-Schema für beide Freigabewege, App-Server-Initialisierung und bestätigter Sandbox | Neuere stabile 0.x-Versionen ab 0.175.0 mit passendem Schema für die benötigten Aufrufe und Meldungen höchstens lesend. Bei jedem Binden müssen Ordner, Modellanbieter, Leseschutz und gesperrtes Netzwerk übereinstimmen. Andere Betriebssysteme, Vorabversionen und neue Hauptversionen sind gesperrt. |
| Claude Code als direkt startbares Programm | 2.1.346 mit bestätigten CLI-Optionen für isolierten Betrieb, Stream, Werkzeuge, Freigaben und Fortsetzung | Neuere stabile 2.x-Versionen mit denselben Optionen erhalten dieselben Freigaben (Entscheidung vom 15.12.2026; vorher höchstens lesend). Jede Antwort muss beim Start des Streams die richtige Session und erlaubte Werkzeuge melden. Fehlende Optionen, ältere Versionen, Vorabversionen und neue Hauptversionen sind gesperrt. |

Die lokale Wiederholungsprüfung unter Windows x64 verwendet die beiden genannten Programme mit temporären Testdaten und einem simulierten Modell auf der Loopback-Adresse. Sie prüft Lesen, Freigabe und Ablehnung von Änderungen und Befehlen sowie Fortsetzung. Versionswechsel, unvollständige Protokolle, Kontowechsel, abgelaufene Anmeldung und Kontingentfehler sind mit synthetischen Antworten geprüft. Für neuere Versionen, macOS und Linux liegt damit keine reale Paketabnahme vor. Der Nachweis einer Option oder eines Schemas allein belegt kein Verhalten eines künftigen Programms.

Bei einer abgelaufenen Claude-Anmeldung in der Claude Code CLI erneut anmelden. Für Codex die Chat-Verbindung unter **Anbieter** prüfen. Vor der Fortsetzung zum ursprünglichen Konto und Ordner zurückkehren. Bei einem Kontingentfehler erst das Limit und den letzten bestätigten Stand prüfen. Minimap schickt den Auftrag nicht automatisch erneut ab.

## Wann ersetzt Minimap beide Desktop-Apps?

Eine Person soll denselben Auftrag mit jedem Anbieter im gepackten Minimap abschließen können. Der folgende Ablauf dient als Abnahme für die vorhandenen Tickets. Ein erfolgreicher Modellaufruf allein genügt nicht.

1. **Starten und zurückkehren.** Konto, Arbeitsordner, Modell, Aufwand und Rechte erkennen. Nach abgelaufener Anmeldung denselben Entwurf weiterverwenden. Bei einem Kontowechsel niemals automatisch senden. Zuständig sind die nativen Tickets 13 und 15 sowie Anbieter 19 und 23.
2. **Programmieren und prüfen.** Eine Datei anhängen, einen Fehler reproduzieren, die Änderung ablehnen oder bestätigen, einen Test erneut ausführen und die tatsächliche Änderung am Diff prüfen. Dieselben Handgriffe müssen in einer schmalen und einer breiten Ansicht funktionieren. Die Windows-Läufe belegen den Kern dieses Ablaufs für beide Anbieter.
3. **Arbeit wiederfinden.** Nach Neustart, Verbindungsabbruch und Wechsel der Bedienart den richtigen Verlauf finden. Eine unbekannte Thread-ID verhindert die Übernahme. Suche, Archiv, Verzweigen und Export gehören zu Anbieter 17–18 und 27–30.
4. **Werkzeuge und Betrieb.** Fehlende Skills, Erweiterungen, Dateiarten, Browser- und Vorschaufunktionen sowie Kontingentgrenzen pro Anbieter sichtbar machen. Für jedes Werkzeug sind Herkunft, Berechtigung und tatsächliches Ergebnis zu prüfen. Automatisierung und Fernzugriff brauchen eigene Nachweise. Ein interaktives Terminal belegt keine Unterstützung im Chat.
5. **Zusammenarbeiten.** In getrennten Worktrees parallel arbeiten, einen ausgewählten Diff an den zweiten Anbieter übergeben, die Antwort zurückverfolgen und den PR prüfen. Keine gemeinsame Anmeldung, kein stilles Kopieren privater Verläufe. Siehe Anbieter 34–41.

Vergleichsgrundlagen sind die [Claude-Code-Desktop-Referenz](https://code.claude.com/docs/en/desktop) und die [Codex-Funktionsübersicht](https://developers.openai.com/codex/app/features/). Bei der Abnahme je Ablauf festhalten, welcher Schritt noch den Wechsel in eine andere App erfordert. Die offenen Schritte bestimmen den nächsten Ausbau.

## Freigabe

**Q129 · Stufen** — Experimentell, unterstützt, voll integriert, aus der Community oder abgekündigt. Stufe und tatsächliche Fähigkeiten zusammen zeigen. Ein reiner Terminalanbieter kann unterstützt sein.

**Q130 · Mindestnachweis** — Installation, Version, Arbeitsordner, Authentifizierung, Start, Identität, ein Schreiber, Unterbrechung, Beenden, Reload, Neustart, Fähigkeiten, Fehlerisolation, Geheimnisschutz, Konformität, gepackte App, Grenzen und DE/EN prüfen. Zusätzliche Funktionen brauchen eigene Fälle.

**Q131 · Matrix** — Pro Anbieter, Version, Plattform, Architektur, Art, Kontotyp und Fähigkeit Prüfdatum, Paketversion, Beleg, Einschränkung und Ergebnis versionieren. Laufzeitprüfungen dürfen einschränken. Ungeklärte Kombinationen bleiben gesperrt.


## Abnahmeablauf

Mit berechtigtem Testprofil im Zielpaket eine Datei und einen Worktree öffnen. Auftrag, Rückfrage, Ablehnung, neuen Versuch, Abbruch und Wiederanbindung prüfen. Während einer Freigabe neu laden und in einem zweiten Fenster öffnen. Kein zweiter Schreiber und keine doppelte Entscheidung. Anbieter trennen, andere Session weiterbedienen, Neustart bei unsicherer Ausführung und falschem Konto prüfen. Bei direktem Terminal Start und Exit ohne Chat-Voraussetzung prüfen. Jede nicht anwendbare Prüfung begründen. Belege ohne Konto-ID, private Pfade, Inhalte oder Tokens ablegen. Keine automatische Ausweichabrechnung.
