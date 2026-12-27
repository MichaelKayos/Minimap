---
stage: verify
---
# 81: Linux ohne Tray: Schließen wie bisher

**What to build:** Lässt sich unter Linux kein Symbol im Statusbereich anlegen, schließt der Knopf wie heute, damit nie eine App läuft, die man nicht sieht.

**Type:** task

**Blocked by:** 79

**Status:** ready-for-agent

Plan: [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md).

## Abnahmekriterien

- [x] Ohne Tray (Ersatz des Ports liefert `undefined`) verhält sich Schließen wie mit der Einstellung „beenden“ (Unit-Test).
- [x] Die Seite Einstellungen zeigt dann „in den Tray“ als nicht verfügbar, mit Grund als Wort.
- [ ] Von Hand geprüft unter GNOME ohne AppIndicator und mit; sonst `ready-for-human`.

## Comments

Risiko: Electron meldet einen fehlenden Statusbereich nicht überall als Fehler von `new Tray`; die Erkennung im Ticket klären.

2026-12-16: Gebaut in Welle 3, Prüfung am Ende (Commit 389f3aa8c, Schreiber sonnet). check:fast gegen origin/main auf diesem Stand grün (12086 bestanden). Neue Anfrage `app.trayAvailable`; die Seite Einstellungen sperrt „In den Tray“ ohne Tray und nennt den Grund. Erkennung: nur wenn `new Tray` wirft. Ein Desktop, auf dem `new Tray` nicht wirft, aber kein Statusbereich antwortet (etwa GNOME ohne AppIndicator), gilt als mit Tray; dann verbirgt Schließen ein Fenster, das man nicht zurückholen kann. Gegenmittel wäre eine Abfrage des StatusNotifierWatcher über DBus. Handprüfung unter GNOME mit und ohne AppIndicator offen.

2026-12-16: Nachtrag nach Entscheidung des Nutzers (Commit 6cdf79179): Unter Linux gilt der Tray nur als vorhanden, wenn `org.kde.StatusNotifierWatcher` auf dem Session-DBus einen Besitzer hat (`src/main/adapters/platform/status-notifier.ts`, gdbus, Rückfall dbus-send, je 1 s Zeitgrenze, alles Unklare heißt kein Tray). Die Prüfung läuft einmal asynchron beim Anlegen des Trays; bis zur Antwort schließt der Knopf wie bisher. Nicht erkannt: ein Watcher ohne sichtbares Panel; ein Watcher, der nach dem Start kommt oder geht. Reines XEmbed-Systray gilt als ohne Tray. check:fast gegen origin/main grün (12118 bestanden). Unter Cinnamon antwortet gdbus nach 6 ms mit `true`.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. E2E lokal (Linux): Kern 39 bestanden; Specs des Laufs (72, 73, 05b, 25–28) 26 bestanden. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 1528094db, 49f736859 und 4b54ff715 (Grund ohne Tray beschreibt die Auswahl, eigene Klasse), 5c6d38094 (hostParts teilt Tray, Terminal, PTY und Systemmonitor in Bausteine). Offen: Kriterium 3 (Handprüfung unter GNOME mit und ohne AppIndicator; sonst `ready-for-human`). Die Spalte wechselt trotzdem auf `verify` auf Anweisung des Orchestrators; die Handprüfung steht vor dem Schließen aus.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
