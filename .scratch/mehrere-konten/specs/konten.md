# Mehrere Konten: Entwurf

Im Grilling vom 20. Dezember 2026 in zwei Runden entschieden (Q1 bis Q20). Grundlage sind die [Recherche](../research/konten/anbieter-und-bedingungen.md) und der Code vom 20. Dezember (Stand `8aac74c63`). Am 23. Dezember 2026 nach dem Merge von main (`e828d7da6`) mit dem Code abgeglichen, siehe [Abgleich](#abgleich-vom-23-dezember-2026) (D1 bis D18).

## Ausgangslage im Code

Der Vertrag trennt schon heute Instanz, Konto und Speicherbereich ([ADR 0020](../../../docs/adr/0020-agent-provider.md), [Speicherung](../../agent-providers/specs/speicherung.md)). Die Schreibreservierung schlüsselt native Gespräche nach Anbieter, Speicherbereich, Konto und Thread, alle Sessions aber zusätzlich nur nach der Session-ID (`src/main/providers/ownership.ts`). Die Kontokennung von Claude ist ein Hash aus Organisation und E-Mail, gelesen aus `claude auth status` (`src/main/adapters/claude-native/access.ts`). Ein Fortsetzen unter abweichender Identität ist gesperrt. Das Kontingent wird je Instanz gelesen (`src/main/providers/quota.ts`, `src/main/adapters/quota/`).

Von genau einem gehen aus:

- **Claude:** Es gibt eine feste Instanz `claude` und einen Konfigurationsordner (`claudeDir()` in `src/main/adapters/platform/`: `CLAUDE_CONFIG_DIR` des App-Prozesses, sonst `~/.claude`; die Variable der Login-Shell lesen nur Einstellungen, Turn-Vorgaben und Autopilot-Projekt). Aus diesem einen Ordner liest Minimap Sessions, Transkripte, Verbrauch, Jobs und Einstellungen. Das Agent SDK (`listSessions`, `getSessionInfo`) nimmt mit `dir` einen Projektordner entgegen, aber keinen Konfigurationsordner (Ticket 01, R1).
- **Codex:** Die CLI nutzt `~/.codex`. Der native Chat läuft dagegen in einem isolierten `CODEX_HOME` mit **einer eigenen ChatGPT-Anmeldung durch Minimap**, deren Tokens verschlüsselt in den App-Daten liegen (`src/main/adapters/codex/credentials.ts`, `plan-login.ts`). Das weicht von Q6 ab, siehe Offene Fragen.
- **Ollama:** Ollama ist in main (Instanz `ollama`, nur Chat). Minimap spricht allein den lokalen Server an (ADR 0029 G5), ohne Konto.
- **Aufrufe:** Jeder Start von `claude` läuft über den Aufrufkatalog (`src/shared/cli-calls/`, `src/main/cli-calls/`, [ADR 0045](../../../docs/adr/0045-ein-modul-fuer-alle-cli-aufrufe.md)).

## Was die Anbieter erlauben (Kurzfassung der Recherche)

| | Mehrere Konten auf einem Rechner | Trennung | Status und Kontingent |
|---|---|---|---|
| Claude Code | Dokumentiert: ein `CLAUDE_CONFIG_DIR` je Konto, gleichzeitig möglich | Je Ordner Anmeldung (Schlüsselbund-Eintrag bzw. `.credentials.json`), Einstellungen, `projects/`, `sessions/`, `jobs/`, eigene Agentenansicht. Ausnahmen: `child-logs/` und Console-Profile ohne API-Schlüssel | `claude auth status` (JSON mit `configDirectory`, `authMethod`, `loginExpiresAt`), `rate_limit_event` im Stream, Statusline mit 5-Stunden- und Wochenfenster. Eine öffentliche Kontingent-API gibt es nicht |
| Codex CLI | Je `CODEX_HOME` ein Konto (abgeleitet). `--profile` wechselt nur Einstellungen | Anmeldung, Einstellungen, Sessions und Skills unter `CODEX_HOME` | `codex login status`, App-Server `account/read`, `account/rateLimits/read` |
| Ollama | Laut Preisseite ein Konto pro Person. Lokale Server brauchen kein Konto | `OLLAMA_HOST` je Server | Cloud: `/api/usage` mit API-Schlüssel (nicht Teil dieses Bereichs) |

Vorrang bei Claude: Ein `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` oder `CLAUDE_CODE_OAUTH_TOKEN` in der Umgebung oder ein `apiKeyHelper` in den Einstellungen geht der Anmeldung des Ordners vor.

## Was die Bedingungen sagen

Belegt sind die Stellen in der Recherche. Fünf Kernzitate wurden am 20. Dezember 2026 noch einmal auf den Originalseiten geprüft.

- **Erlaubt:** Eine Person meldet sich mit ihrem eigenen Abo an der unveränderten Claude Code CLI an. Für Arbeit und Privat dokumentiert Claude Code getrennte Konfigurationsordner ausdrücklich. Bei Claude und Codex ist es erlaubt, von Hand zwischen eigenen Konten zu wechseln.
- **Verboten:** Konten automatisch zu rotieren, um Limits zu umgehen. Anthropic schreibt dazu „Intentionally bypass or interfere with … restrictions“, OpenAI „circumventing any rate limits or restrictions“. Ebenso verboten: mehrere Konten anlegen, um Erkennung oder Schutzmaßnahmen zu umgehen (Anthropic Usage Policy, „create multiple accounts, to avoid detection“), Anmeldedaten teilen und Anfragen über Verbraucher-Abos für andere leiten. Drittanbieter dürfen außerdem keine claude.ai-Anmeldung in ihrer eigenen App anbieten.
- **Unklar:**
  - Mehrere private Claude-Abos derselben Person, nur um mehr Kontingent zu haben. Die beworbenen Limits „assume ordinary, individual usage“. Ein Verbot gibt es nicht, eine Erlaubnis auch nicht. Bei OpenAI regelt keine Klausel mehrere Konten.
  - Die Klausel im Agent SDK, dass Drittanbieter „claude.ai login or rate limits“ nicht anbieten dürfen. Unklar ist, ob die Anzeige des Abo-Kontingents je Konto und der native Claude-Chat über die CLI-Anmeldung darunter fallen.
  - Die eigene ChatGPT-Anmeldung von Minimap im Codex-Chat. OpenAI äußert sich dazu nicht. Sie widerspricht außerdem Q6.
  - Die Bedingungen von Ollama zu Rotation und Automatisierung sind nicht geprüft. Gesichert ist nur das FAQ der Preisseite.

Minimap bleibt neutral (Q19). Es verwaltet Konten, aber es bündelt nichts, schlägt nichts vor und rotiert nicht. Die offenen Fragen klärt der Nutzer bei Bedarf selbst mit dem Anbieter.

## Entscheidungen

**Q1 · Umfang:** Ein Konto hinzufügen und benennen, über den eigenen Weg des Anbieters anmelden, Status und Kontingent ansehen, das Konto je Session wählen, ein Standardkonto je Ordner festlegen und ein Konto entfernen. Minimap legt kein Konto beim Anbieter an und schließt kein Abo ab.

**Q2 · Ein Konto, ein Konfigurationsordner:** Jedes Claude-Konto ist eine eigene Instanz mit eigenem `CLAUDE_CONFIG_DIR`. Das erste Konto ist der Ordner, den Minimap heute auflöst. Das ist `~/.claude` oder das `CLAUDE_CONFIG_DIR` der Login-Shell, und Minimap übernimmt ihn beim Update. Den Ordner eines neuen Kontos wählt der Nutzer, vorgeschlagen ist `~/.claude-<name>`. Minimap legt ihn nur auf Klick und nur als leeren Ordner an. Einstellungen, persönliche `CLAUDE.md`, Plugins, MCP-Server und der Verlauf gelten je Ordner. Minimap kopiert nichts zwischen den Ordnern.

**Q3 · Wer wählt:** Hat ein Anbieter mehr als ein Konto, zeigt der Startdialog eine Kontowahl. Vorbelegt ist das Standardkonto des Ordners, sonst das globale Standardkonto. Autopilot, Inbox und Workflows nehmen immer das Standardkonto des Ordners. Fehlt es oder ist es nicht bereit, wartet der Lauf mit „braucht dich“ und weicht nie auf ein anderes Konto aus. Tickets und Vorlagen nennen kein Konto.

**Q4 · Limit in einer laufenden Session:** Die Session bleibt an ihr Konto gebunden. Ihr Status wird „braucht dich“ mit dem Grund „Limit bis 14:00“. Minimap schickt nichts automatisch erneut und bietet kein „In anderem Konto fortsetzen“ an. Wer weitermachen will, startet selbst eine neue Session.

**Q5 · Kein Wechsel durch Minimap:** Minimap wechselt nie selbst, rotiert nie und gibt keinen Hinweis wie „Konto B hat noch Kontingent“. Das Kontingent wird nur angezeigt.

**Q6 · Anmeldedaten:** Sie bleiben nur im Speicher des Anbieters. Minimap speichert je Konto Name, Anbieter, Ordnerpfad und die gehashte Kontokennung. Angemeldet wird mit dem Befehl der CLI in einem Terminal, das die Umgebung der Instanz bekommt.

**Q7 · Anzeige:** Unter Einstellungen › Anbieter › Konten steht je Konto eine Zeile mit selbst vergebenem Namen, Anbieter, Kontozustand als Wort und den Kontingentfenstern. Kachel und Startdialog nennen den Kontonamen nur, wenn der Anbieter mehr als ein Konto hat. Eine E-Mail-Adresse zeigt Minimap nie.

**Q8 · Sessions von außerhalb:** Minimap liest den Verlauf aller registrierten Konfigurationsordner. Eine Session aus einem fremden Terminal mit eigenem `CLAUDE_CONFIG_DIR` erscheint so mit ihrem Konto. Ordner, die nicht registriert sind, liest Minimap nicht.

**Q9 · ADR 0028:** „Konto hinzufügen“ legt höchstens einen leeren Ordner an. Minimap schreibt nie in diesen Ordner, in `.claude.json` oder in `settings.json`. Entfernen trägt das Konto nur aus Minimap aus. Siehe [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md).

**Q10 · Ollama:** Ollama ist eine Instanz ohne Konto. Hier gilt nur der lokale Server. Entfernte Hosts gehören zu `ollama-integration/16`, Ollama-Cloud kommt später.

**Q11 · Zugang aus der Umgebung:** (geändert am 23. Dezember 2026, D14) Minimap ist es gleich, ob ein Konto ein Abo, einen API-Schlüssel, Bedrock oder Vertex nutzt. Die Zugangsart sperrt keinen Start. Variablen entfernt Minimap nicht.

**Q12 · Codex jetzt:** (geändert am 23. und 24. Dezember 2026, D16, D18) Codex hat ein Konto, die Anmeldung der CLI in `~/.codex`. Terminal und Kontingent nutzen sie; der Chat behält vorerst seine eigene Anmeldung. Mehrere Codex-Konten je `CODEX_HOME` sind ein eigenes Ticket (12).

**Q13 · Entfernen:** Solange eine Session des Kontos läuft, lehnt Minimap das Entfernen ab. Danach verschwinden die Sessions des Kontos aus dem Raster. Der Ordner bleibt bestehen, und wer das Konto wieder hinzufügt, sieht sie erneut. Das erste Konto lässt sich nur umbenennen.

**Q14 · Autopilot am Limit:** Ein laufender Turn wird nicht erneut geschickt. Neue Tickets startet der Autopilot erst nach dem Zurücksetzen, im selben Konto. Den Zeitpunkt nimmt er aus dem zuletzt gelesenen `resetsAt` und fragt dafür nicht im Hintergrund nach. Bis dahin zeigt er „wartet · Limit bis 14:00“.

**Q15 · Ort des Standardkontos:** Nur in den App-Daten von Minimap (`provider-settings`, Schlüssel je Ordner), nie im Repository.

**Q16 · Kontingent:** (geändert am 23. Dezember 2026, D7) Minimap liest das Kontingent je Konto mit dem heutigen Zwischenspeicher. Die Abfrage beim App-Start und die regelmäßige Abfrage der Statusleiste bleiben und gelten für jedes Konto. Gelesen wird außerdem, wenn die Einstellungen oder der Startdialog offen sind oder ein Turn endet. Eine Summe über die Konten gibt es nicht.

**Q17 · Anmelden:** „Anmelden …“ öffnet ein Minimap-Terminal mit dem Anmeldebefehl der CLI. Darin ist `CLAUDE_CONFIG_DIR` auf den Ordner des Kontos gesetzt. Welchen Befehl die CLI anbietet, erkennt Minimap über `--help` und nicht über die Version. Danach liest Minimap `claude auth status`. Abmelden läuft genauso.

**Q18 · Dasselbe Konto zweimal:** Ein zweiter Ordner mit derselben Kontokennung bekommt den Zustand „gleiches Konto wie ‚Arbeit‘“ und wird beim Start nicht angeboten.

**Q19 · Neutral bleiben:** Die Frage, ob mehrere private Abos nur für mehr Kontingent zulässig sind, bleibt offen. Minimap bündelt nichts, schlägt nichts vor und rotiert nicht.

**Q20 · Clickdummy:** Er kommt als eigenes Ticket vom Typ `prototype` (Ticket 05), bevor die Oberfläche gebaut wird.

**R1 · Sessions je Ordner lesen** (Übergabe vom 20. Dezember 2026): SDK-Aufrufe je Konto in einem Worker-Thread mit eigener Umgebung; nie `process.env` zur Laufzeit ändern (Ticket 01).

**R2 · Prüftiefe:** Wie in den Tickets vorgeschlagen; critical nur für Anmeldedaten, anderen Zugang, kein Ausweichen, kein Kontingentvergleich, kein erneutes Senden und die Abnahme.

**R3 · Fragen an die Anbieter:** Offene Frage 1 und 2 klärt der Nutzer beim Anbieter. Der Bau wartet nicht darauf, weil Minimap neutral bleibt.

**R4 · Übergabe:** 02, 03, 04, 07, 09, 10, 11 an den Autopilot; 05, 12, 13 an den Nutzer; 06 und 08 warten auf den Clickdummy.

**C1 · Codex-Chat nur in der Kontenliste** (Sichtung des Clickdummys, 20. Dezember 2026): Anmelden und Abmelden des Codex-Chats stehen nur noch in der Kontenliste. Unter „Verbindungen und Diagnose“ bleibt für den Chat nur die Prüfung der Verbindung (Ticket 11).

**C2 · Ort des Standardkontos:** Unter der Liste der Claude-Konten stehen zwei Zeilen „Standardkonto“, eine für alle Ordner und eine für diesen Ordner. Sie erscheinen nur bei mehr als einem Konto (Ticket 06).

**C3 · Kontowahl im Startdialog:** Sie steht unter der Statuszeile von Anbieter und Art, darunter die Kontingentfenster des gewählten Kontos. Ist das vorbelegte Standardkonto nicht bereit, bleibt es gewählt und „Starten“ gesperrt (Ticket 08).

**C4 · Clickdummy abgenommen:** Der [Clickdummy](../prototype/kontenliste/README.md) (Ticket 05) gilt als Vorlage für 06, 08 und 11. Seine Entwürfe ziehen beim Bau nach `src/`.

## Abgleich vom 23. Dezember 2026

Nach dem Merge von main gegen den Code geprüft. D7 bis D10 hat der Nutzer entschieden, die übrigen Punkte folgen aus Q1 bis Q20 und dem heutigen Code.

**D1 · Ordner über den Aufrufkatalog:** `CLAUDE_CONFIG_DIR` wird ein Eintrag aller Claude-Wege im Katalog (ADR 0045). Er gilt auch für Agentenansicht, Beenden, Anhängen, Antworten im Hintergrund, Proben, Kontingent und Commit-Vorschlag. Als eigene Zusatzvariable in `cli-calls.json` ist der Name damit gesperrt; das steht in `docs/breaking-changes.md`.

**D2 · Ordner des ersten Kontos:** Es ist der Ordner aus `claudeDir()`, denn dort liest Minimap heute Sessions, Transkripte, Verbrauch und Jobs. Nennt die Login-Shell einen anderen, übernimmt Minimap ihn nicht still.

**D3 · Instanz-IDs:** Das erste Konto behält die ID `claude`. So gelten Bindungen, Ordnerregeln und Vorgaben unverändert weiter. Weitere Konten bekommen eine eigene, stabile ID.

**D4 · Zugangsprüfung je Startweg:** ersetzt durch D14.

**D5 · Gleiche Session-ID in zwei Ordnern:** Das sind zwei Sessions. Liste, Verträge und Reservierung unterscheiden sie nach Konto. Doppelte IDs innerhalb eines Ordners bleiben mehrdeutig wie bisher.

**D6 · Teilung von Ticket 03:** 03 liest, schlüsselt und reserviert je Konto, 14 zeigt den Kontonamen.

**D7 · Abfrage des Kontingents bleibt:** siehe Q16. In der Statusleiste steht bei mehr als einem Konto jedes mit seinem Namen und eigenen Fenstern, ohne Summe und ohne Vergleich. Der Autopilot nutzt für das Warten weiterhin nur das gespeicherte `resetsAt` (Q14).

**D8 · Codex-CLI-Konto:** ersetzt durch D17 und D18.

**D9 · Abmelden bei laufenden Sessions:** Minimap lehnt es mit Grund ab, wie das Entfernen (Q13).

**D10 · Ein PR:** Entwurf und Umsetzung liegen in Pull Request 267.

**D11 · Anmeldebefehl:** Claude Code 2.1.357 bietet `claude auth login` und `claude auth logout`, sichtbar erst in `claude auth --help`. Fehlt der Befehl, bleibt der Knopf gesperrt und nennt den Grund.

**D12 · Erstes Konto erbt die Umgebung:** Für das erste Konto setzt Minimap `CLAUDE_CONFIG_DIR` nicht, es läuft wie bisher. Mit gesetzter Variable, auch auf `~/.claude`, suchte die CLI `.claude.json` und den Eintrag im Schlüsselbund an anderer Stelle. Nur weitere Konten bekommen die Variable.

**D13 · Umbenennen und Archivieren:** Benennt oder archiviert der Nutzer eine Session, schreibt das Agent SDK wie bisher in ihr Transkript im Konfigurationsordner. Das ist die einzige Ausnahme von „Minimap schreibt nichts hinein“ (Q9) und geschieht nur auf Klick.

**D14 · Keine Sperre nach Zugangsart** (Entscheidung des Nutzers, 23. Dezember 2026): Der App ist es egal, ob der Nutzer ein API-Konto oder ein Abo angelegt hat. Das gilt für alle Konten und alle Wege, auch für den Chat. Daraus folgt:

- Den Zustand und den Grund „anderer Zugang“ gibt es nicht.
- Meldet ein Ordner inzwischen eine andere Kontokennung, übernimmt Minimap sie. Nennt die CLI keine, etwa bei API-Zugang, hat das Konto keine.
- Antwortet `claude auth status` nicht oder unlesbar, startet Minimap trotzdem. Der Ordner des Kontos ist gesetzt, ein anderes Konto kann also nicht einspringen.
- Ein abgemeldetes Konto hält nur Läufe ohne Nutzer an (Autopilot, Inbox, Workflows: „braucht dich“, „abgemeldet“). Ein Terminal öffnet der Nutzer weiter wie bisher und kann sich darin anmelden.
- Weiter abgelehnt werden ein entferntes Konto und dasselbe Konto ein zweites Mal (Q18), soweit die Kennung bekannt ist.
- Wechselt die Anmeldung eines Ordners, gelten Kontingent und Limit der neuen Anmeldung. Ein gemerktes Limit der alten verfällt.
- Konten mit API-Zugang haben keine Kontingentfenster des Abos. Minimap zeigt dort keine und meldet keinen Fehler.
- Die gefilterte Umgebung des Chats bleibt: Ein Schlüssel aus der Shell gelangt nicht hinein, es zählt die Anmeldung im Ordner des Kontos.

**D15 · Maßgeblicher Anwendungsfall** (Vorgabe des Nutzers, 23. Dezember 2026): Vier Konten, davon drei Claude und ein Codex. Der Nutzer hinterlegt sie einmal in der App und arbeitet in allen Projekten mit allen, ohne sich um- oder abzumelden. Neue Sessions startet er als Chat oder im Terminal, mit dem Anbieter und dem Konto seiner Wahl, auch mehrere Konten zugleich im selben Ordner. Anmelden muss er sich nur bei Bedarf. Daraus folgt:

- Ein abgemeldetes Konto ist im Startdialog wählbar. Dort steht dann „Anmelden …“, und nach der Anmeldung geht der Start weiter, ohne dass Eingaben verloren gehen (ändert C3 für diesen Zustand).
- Was der Nutzer selbst in einem gewöhnlichen Terminal startet, ist Minimap egal: Es setzt dort keine Variable, prüft nichts und weist auf nichts hin. Solche Sessions erscheinen nur, soweit sie in einem eingetragenen Ordner liegen (Q8).

**D16 · Codex im Terminal auf allen Systemen** (Entscheidung des Nutzers, 23. Dezember 2026): Codex startet als Terminal-Session auch unter Linux und macOS, überall ohne Experiment-Schalter (Ticket 15).

**D17 · Eine Codex-Anmeldung** (Entscheidung des Nutzers, 23. Dezember 2026, für den Chat ausgesetzt durch D18): Der Codex-Chat nutzt die Anmeldung der CLI in `~/.codex`. Minimap legt keine Codex-Tokens mehr ab und räumt die bisher abgelegten weg (Ticket 11). Wer nur im Chat angemeldet war, meldet sich einmal neu an. Einstellungen und Werkzeuge aus `~/.codex` wirken nicht stiller als heute auf den Chat.

**D18 · Der Codex-Chat behält seine Anmeldung** (Entscheidung des Nutzers, 24. Dezember 2026, setzt D17 für den Chat und C1 für Codex aus): Codex 0.175.0 liest die Anmeldung nur aus `CODEX_HOME` und kennt für den App Server keinen Schalter, der die übrigen Dateien dort auslässt (`--ignore-user-config` und `--ignore-rules` gibt es nur für `codex exec`, auch in 0.180.0). Geprüft am offiziellen Programm mit eigenem leerem Ordner, ohne Anmeldung und ohne Netz:

- Eine Allow-Regel in `rules/*.rules` führte einen Befehl ohne Rückfrage aus und schrieb außerhalb des Arbeitsordners, trotz Sandbox „nur lesen“.
- `environments.toml` startete sein Programm, `.env` gelangte in den Prozess, `AGENTS.md` in den Prompt.
- Ein Thread mit Schreibrecht trug das Projekt als vertraut in `config.toml` ein.

Der Chat bekäme also mehr Rechte als heute. Darum bleibt er bei seiner eigenen Anmeldung unter „Verbindungen und Diagnose“, mit verschlüsselt abgelegten Tokens. Die Kontenliste zeigt die Anmeldung der CLI. Den Umzug des Chats hält [Ticket 16](../issues/16-codex-chat-mit-anmeldung-der-cli.md) fest, bis Codex einen Schalter anbietet.

## Konten je Projekt

Entscheidungen des Nutzers vom 24. Dezember 2026, nach dem Merge von Pull Request 267.

**D19 · Auswahl je Projekt:** Für jedes Projekt lässt sich wählen, welche Konten darin gelten, auch das von Codex. Ohne Auswahl gelten alle. Mit Auswahl gelten nur die gewählten; ein später eingetragenes Konto ist dort aus, bis der Nutzer es erlaubt. Die Auswahl liegt wie das Standardkonto (Q15) nur in den App-Daten und gilt auch in Unterordnern und Worktrees des Projekts. Das gilt auch, wenn ein Unterordner oder ein Worktree unter `<Projekt>.worktrees` als eigene Umgebung offen ist; ändern lässt sie sich nur im Projekt selbst. Eine unlesbare Auswahl erlaubt kein Konto.

**D20 · Bestehende Sessions:** Sessions eines ausgeschalteten Kontos bleiben im Raster und lesbar und nennen den Grund „Konto in diesem Projekt aus“. Eine laufende endet normal. Neue Nachrichten und Fortsetzen sind gesperrt, bis das Konto wieder an ist. Ist das Standardkonto aus, starten Dialog, Autopilot, Inbox und Workflows nicht und nennen den Grund; ein anderes Konto nehmen sie nie (Q3).

**D21 · Ordnerregel mit Anbietern:** `instances` in `provider-policy.json` nennt Anbieter: `claude` erlaubt jedes Konto von Claude, wie beim Abschalten eines Anbieters. Einzelne Konten schränkt nur D19 ein.

**D22 · Geänderte Anmeldung:** Meldet ein Konto eine andere Kontokennung als beim Beginn eines Chats, sagt der Chat das und bietet an, mit der neuen Anmeldung fortzusetzen. Ohne diesen Klick sendet Minimap nichts unter der neuen Anmeldung. Läufe ohne Nutzer bestätigen nie selbst.

## Restpunkte

Im Grilling vom 24. Dezember 2026 nach dem Merge von Pull Request #356 entschieden (D23 bis D30).

**D23 · Worktrees folgen ihrem Projekt:** Ein Worktree nutzt die Kontoauswahl (D19) und das Standardkonto (Q15) seines Projekts, wo immer er liegt. Ein eigenes Standardkonto des Worktrees geht vor. Ein eigener Klon ist ein eigenes Projekt. Ebenso Submodule und Worktrees eines bloßen Repositorys: Sie haben keinen Hauptordner, dem sie folgen könnten.

**D24 · Unbekanntes Projekt:** Lässt sich nicht feststellen, zu welchem Projekt ein Worktree gehört, startet dort kein Konto, und Minimap nennt den Grund. Das gilt nur, wenn mindestens ein Projekt eine Auswahl hat. Lesen und Anhängen an laufende Sessions gehen weiter. Eine eigene Auswahl des Worktrees gilt.

**D25 · Laufende Sessions eines ausgeschalteten Kontos:** Anhängen bleibt erlaubt, mit „Konto in diesem Projekt aus“ daneben. Eine Session ohne Prozess weckt Minimap nicht. Ergänzt D20.

**D26 · Nachrichten, Team und geplante Prüfungen:** Sie nennen das ausgeschaltete Konto statt eines fehlenden Rechts. Nachrichten warten auf „Erneut“, denn ihr Inhalt kann veraltet sein. Eine geplante Prüfung bleibt an und läuft einmal nach, sobald das Konto wieder an ist. Abgelaufene Anmeldungen und fehlende Rechte schalten sie weiter aus.

**D27 · Ein Codex-Konto:** Mehrere Codex-Konten ruhen, bis der Nutzer ein zweites hat oder Ticket 16 möglich wird.

**D28 · Codex-Chat:** Er behält seine Anmeldung (D18). Bei jeder stabilen Fassung von Codex wird geprüft, ob es den Schalter gibt.

**D29 · Abnahme:** Der Nutzer nimmt unter Linux mit seinen echten Konten ab. Windows und macOS sind Ticket 24. Ein echtes Limit gehört zu Ticket 17 und hält die Abnahme nicht auf. Was scheitert, wird ein eigenes Bug-Ticket.

**D30 · Echte Zeile zum Limit:** Der Nutzer startet selbst ein Skript, das nur den Aufbau der Zeile ausgibt, und sieht die Ausgabe vor der Weitergabe durch ([limit-zeile.mjs](../research/konten/limit-zeile.mjs)).

## Kontozustände

Die Kontozustände sind keine Sessionstatus. Eine Session behält ihre vier Statuswörter, und der Kontozustand erscheint dort nur als Grund. Die Wörter gelten in den Einstellungen und im Startdialog:

| Zustand | Deutsch | Englisch | Start möglich |
|---|---|---|---|
| `signed-in` | angemeldet | signed in | ja |
| `signed-out` | abgemeldet | signed out | nein |
| `limited` | Limit bis {Zeit} | limit until {time} | nein |
| `unreachable` | nicht erreichbar | unreachable | nein |
| `duplicate` | gleiches Konto wie „{Name}“ | same account as "{name}" | nein |

## Abgrenzung

- **Console-Profile ohne API-Schlüssel** liegen außerhalb des Konfigurationsordners. Getrennte Ordner halten sie nicht auseinander, zwei solche Konten nutzen also dieselbe Anmeldung.
- Gemini, entfernte Ollama-Hosts und Ollama-Cloud gehören nicht dazu.
- Es gibt kein Gesamtkontingent, keinen Vorschlag für ein freies Konto, keine Übergabe eines Gesprächs an ein anderes Konto und kein Kopieren von Einstellungen zwischen Ordnern.

## Beim Anbieter offen

Die Fragen 1 und 2 klärt der Nutzer beim Anbieter (R3); sie halten nichts auf und bleiben bis zu einer Antwort ungeklärt (24. Dezember 2026). Frage 3 ist mit D18 entschieden, Frage 4 ist mit R1 entschieden.

1. Darf eine Person mehrere private Claude-Abos halten, nur um mehr Kontingent zu haben? Das muss der Nutzer mit Anthropic klären, Minimap bleibt neutral.
2. Fallen die Anzeige des Abo-Kontingents je Konto und der native Claude-Chat unter die Klausel zum Agent SDK („claude.ai login or rate limits“)? Beides gibt es schon heute. Bei Bedarf fragt der Nutzer bei Anthropic nach.
3. Die eigene ChatGPT-Anmeldung von Minimap im Codex-Chat widerspricht Q6 und ist in den Bedingungen von OpenAI nicht geregelt. Ticket 12 entscheidet, ob mehrere Codex-Konten über die CLI-Anmeldung je `CODEX_HOME` laufen und ob der Chat dorthin wechselt.
4. Kann das Agent SDK Sessions eines anderen Konfigurationsordners lesen, umbenennen und archivieren, ohne die Umgebung des Hauptprozesses zu ändern? Entschieden mit R1: nein, daher je Konto ein Worker-Thread mit eigener Umgebung.

## Tickets

| Nr. | Ticket | Blockiert durch |
|---|---|---|
| 01 | Sessions je Konfigurationsordner lesen (Recherche) | – |
| 02 | Kontenregister | – |
| 03 | Sessions aller Konten lesen und unterscheiden | 01, 02, 04 |
| 04 | Start im gewählten Konto mit Zugangsprüfung | 02 |
| 05 | Clickdummy Kontenliste und Kontowahl | – |
| 06 | Einstellungen › Konten | 02, 05 |
| 07 | Anmelden und Abmelden im Terminal | 04, 06 |
| 08 | Kontowahl im Startdialog und Standardkonto je Ordner | 04, 05, 06, 07, 09 |
| 09 | Kontingent je Konto | 02, 04 |
| 10 | Limit erreicht: Session und Autopilot warten | 04, 09 |
| 11 | Codex: Konto der CLI in der Kontenliste | 06, 09 |
| 12 | Mehrere Codex-Konten (Grilling) | 11 |
| 13 | Abnahme mit echten Konten | 03, 06, 07, 08, 10, 11, 14, 15 |
| 14 | Kontoname an der Session | 03 |
| 15 | Codex-Terminal auf allen Systemen | 11 |
| 16 | Codex-Chat mit der Anmeldung der CLI | Schalter in der Codex-CLI (D18) |
| 17 | Limit an Sessions im Terminal und im Hintergrund | echte Transkriptzeile |
| 18 | Konten je Projekt wählen | – |
| 19 | Sessions ausgeschalteter Konten | 18 |
| 20 | Chat nach geänderter Anmeldung | – |
| 21 | Worktrees folgen ihrem Projekt | 18 |
| 22 | Laufende Sessions eines ausgeschalteten Kontos | 19 |
| 23 | Nachrichten, Team und geplante Prüfungen bei ausgeschaltetem Konto | 19 |
| 24 | Abnahme unter Windows und macOS | 13 |
