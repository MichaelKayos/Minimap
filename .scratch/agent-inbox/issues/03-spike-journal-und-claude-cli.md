---
resolved_from: ready-for-agent
---

# 03: Spike: Journal und Claude-CLI für Inbox-Turns

**What to build:** Klärt vor dem Bau, wie das Journal gespeichert wird und was `claude` für kurze Inbox-Turns verlässlich kann, mit echter Version.

**Type:** research

**Status:** resolved

Plan: [spec.md](../spec.md), Q1, Q9, Q11, Q14, Q16, Q23, Q33, Q34, §9, D08.

## Abnahmekriterien

- [x] Journal-Technik entschieden: `node:sqlite` mit Electron 45 auf Windows und macOS gepackt geprüft, sonst Append-only-Journal mit einem Schreiber; keine neue native Abhängigkeit (Q23). Ergebnis als Entscheidung in der Spezifikation.
- [x] Fähigkeitsmatrix mit echter `claude`-Version: `-p --session-id`, `-p --resume`, `--output-format stream-json`, strukturierte Ergebnisse und Rechteprofile (Q9), Fehlerbilder abgemeldet und offline. Für das Ratenlimit ist der Ersatz-CLI-Nachweis mit HTTP 429 als Abnahme akzeptiert.
- [x] Geprüft, ob `claude --bg --resume <id> "<Antwort>"` eine angehaltene Session des Orchestrators fortsetzt (Q16).
- [x] Geprüft, wie das Session-Read-Model Inbox-Sessions aus dem Journal ausblendet, ohne die Claude-Konfiguration zu ändern (Q14).
- [x] TanStack AI geprüft (Q34): `@tanstack/ai-claude-code` und `@tanstack/ai-codex` gegen die Bedingungen aus Q34 (Anmeldung `authMode: 'host'`, nie API-Key; `permissionMode` gesetzt, nie `bypassPermissions`; das `claude` des Nutzers statt einer mitgelieferten Kopie; Lauf im Ordner der Umgebung ohne entfernte Sandbox; Fortsetzen per Session-ID; strukturiertes Ergebnis; Abbruch), dazu Version, Reife, Größe im Paket und ob der Adapter die CLI oder das Agent SDK startet. Ergebnis: einsetzen oder eigener Adapter, mit Grund.
- [x] Kein API-Key, keine Hooks; Befunde unter `research/` mit Quelle je Aussage.

## Comments

- Entscheidungen zu Q23 und Q34 und Fähigkeitsmatrix im [Spike](../research/agent-inbox/spike-03.md). Windows-Runtime, neue und fortgesetzte Print-Turns, drei Rechteprofile, Abmeldung und Netzwerk-Timeout gemessen. Claude verlangt Vertrauen für den Hintergrundstart. Die Fortsetzung mit Antwort, ein tatsächlich erreichtes Rate-Limit und ein gepackter Lauf auf macOS sind offen.

- Der Spike bestätigt neue und fortgesetzte Stream-JSON-Turns mit der installierten CLI. Das Ratenlimit wurde nicht ausgelöst; der Hintergrundstart im Testordner wurde wegen fehlenden Ordnervertrauens verweigert.

- Nachprüfung des Spikes: Die Wahl des Append-only-Journals, die Sitzungsfilterung und die Ablehnung der TanStack-Adapter sind belegt. Ein vom Dienst tatsächlich signalisiertes Ratenlimit und die Fortsetzung einer angehaltenen Orchestrator-Session per Hintergrund-CLI mit Antwort sind weiterhin unbelegt. Die vorige Probe scheiterte am Ordnervertrauen. Für die Nachprüfung wurde keine echte CLI-Probe ausgeführt.

- Opt-in-Smoke mit Claude Code 2.1.346 auf Windows: Start und Stoppen der Testsession waren erfolgreich. Vor dem Resume meldete die Liste `state: done` und keine PID. Die CLI meldete beim Hintergrund-Resume mit Antwort eine Kopie. Der ursprüngliche Verlauf erhielt die Antwort nicht und die Kopie wurde gestoppt. Der einzige Live-Print-Turn meldete `rate_limit_event.status: allowed` und endete erfolgreich. Die Ersatz-CLI-Prüfung für HTTP 429 bestand und ergab `rate-limited`. Details im [Spike](../research/agent-inbox/spike-03.md). 03 bleibt offen.

- Nachanalyse: Vor dem Resume stand die Probe auf `done`, nicht auf dem von Minimap verlangten `stopped`. Der genaue Kopiergrund ist ohne die CLI-Notiz nicht belegt. Claude dokumentiert Antworten über die ursprüngliche Zeile in Agent View und über `claude attach`. Der dokumentierte Print-Resume ist als Automation für einen einzelnen Turn separat zu prüfen. Prüfablauf und Quellen stehen im [Spike](../research/agent-inbox/spike-03.md). Keine neue Live-Probe gestartet.

- Zweite Opt-in-Probe mit Claude Code 2.1.346: Ein Hintergrundjob mit bestätigter erster Antwort. Die Probe verfolgte die tatsächliche, vom CLI-Listing gelieferte UUID. Der Status blieb nach `claude stop` mit Exit 0 und einem Attach-Versuch ohne Terminaleingabe bei `done` ohne PID. Die nötige Bestätigung `stopped` blieb aus. Deshalb wurde kein Resume ausgelöst und keine Kopiernotiz oder Fortsetzungsantwort geprüft. Details im [Spike](../research/agent-inbox/spike-03.md). 03 bleibt offen.

- Dritte Opt-in-Probe mit Claude Code 2.1.346: Vor dem Stoppen war die PID aktiv. Die ursprüngliche Attach-ID und UUID meldeten anschließend `stopped` ohne PID. Konfigurationsflags beim Resume führten laut CLI-Notiz zu einer Kopie, weil der Job seine gespeicherten Optionen behält. Die Kopie wurde gestoppt. Derselbe Probejob wurde darauf mit seinen gespeicherten Optionen fortgesetzt. Benutzer-Eingabe und Claude-Antwort stehen mit eindeutiger Markierung unter der Original-UUID. Der Adapter wurde nicht geändert. Die Live-Ablehnung wegen eines Ratenlimits fehlt weiterhin, deshalb bleibt 03 offen. Details und CLI-Notiz im [Spike](../research/agent-inbox/spike-03.md).

- Adapter-Nachlauf: Minimap prüft den gespeicherten Job für dieselbe Attach-ID, UUID und denselben Arbeitsordner. Die Fortsetzung verlangt bestätigtes `stopped`, die abgeschalteten Hooks, leere Einstellungsquellen, eine strikte MCP-Konfiguration und einen zulässigen Freigabemodus. Bei unbelegten oder unbekannten Optionen wird keine Antwort an die CLI geschickt. Bei erfolgreicher Prüfung übergibt der Adapter ausschließlich `--bg --resume <UUID> -- <Antwort>`. 12 Tests mit Ersatz-CLI und der neu gebaute Fake-E2E-Fall 44 (`run-8t5Nee`) bestanden. Typprüfung, gezieltes ESLint und `quality:change` bestanden. Im ersten kombinierten Testlauf meldete der bestehende Abbruchtest `unclear`; im isolierten Wiederholungslauf bestand er. Der erste E2E-Lauf bestand, benötigte aber beim Beenden einen harten Abbruch durch den Harness. Der Wiederholungslauf endete regulär. Die Live-Ablehnung wegen eines Ratenlimits bleibt offen.

- Live-Smoke durch den gebauten Minimap-Adapter bestanden (Claude Code 2.1.346 unter Windows). Stopp bei aktiver PID, danach bestätigtes `stopped`, Prüfung der gespeicherten Optionen und Fortsetzung ohne Konfigurationsflags. Eingabe und Claude-Antwort stehen in der Original-UUID. Ein Vorversuch vor dem ersten Modell-Turn fand einen leeren Cache für verwaltete Einstellungen. Der Adapter akzeptiert nur ein nachweislich leeres JSON-Objekt und verweigert nichtleere oder ungültige Richtliniendaten. Die 20 gezielten Tests bestanden. Keine Live-Ablehnung wegen eines Ratenlimits beobachtet, 03 bleibt offen.

- Opt-in-Liveprüfung für Ratenlimits über den gebauten Minimap-Adapter (Windows, Claude Code 2.1.346): Genau ein Print-Turn, Exit 0, `rate_limit_event.status: allowed`, kein Wiederholungsereignis mit HTTP-Status. Der Adapter lieferte `no_reply`. Der Dienst lehnte den Turn nicht ab. Das letzte Kriterium bleibt offen; 03, 08 und 11 wurden nicht geschlossen.

- Abnahmeentscheidung: Der Nutzer hat den bestandenen Ersatz-CLI-Test mit HTTP 429 als Nachweis akzeptiert. Der Adapter meldet dabei `rate-limited`. Der Live-Turn war erlaubt. Das Ratenlimit wird nicht gezielt ausgelöst. Die Fortsetzung in derselben UUID ist zusätzlich mit dem gebauten Adapter live nachgewiesen. 03 ist geschlossen.
