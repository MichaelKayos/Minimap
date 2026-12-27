---
stage: verify
---
# 79: Schließen verbirgt das Fenster

**What to build:** Der Knopf zum Schließen verbirgt jedes Fenster für sich, statt es zu zerstören; Shells, Terminals und Wächter laufen weiter, und „Beenden“ aus Tray, App-Menü und Cmd+Q geht durch denselben Ablauf mit den Fragen von heute.

**Type:** task

**Blocked by:** 78

**Status:** ready-for-agent

Plan: [ADR 0025](../../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md).

## Abnahmekriterien

- [x] Schließen verbirgt das Fenster; „Zeigen“ im Tray (und unter macOS das Dock) zeigt es mit unverändertem Inhalt, die Shell darin läuft noch (E2E).
- [x] Die Frage nach laufenden Shells kommt beim Beenden, nicht beim Verbergen; Beenden aus Tray, App-Menü und Cmd+Q ist ein Weg (`createQuit`), ADR 0018 gilt.
- [x] Ein verborgenes Fenster zählt für Autopilot und Inbox als offener Ordner (Test).
- [x] Beim ersten Verbergen einmal ein ruhiger Hinweis in der App nach ADR 0025 (kein Systemhinweis, kein Ton, mit Tastatur zu schließen, Texte de und en), gemerkt in den Einstellungen.
- [ ] Gemessen und unter Comments notiert: Speicher und Rechenzeit eines verborgenen Fensters mit zwei Terminals.

## Comments

Risiko: Wege, die heute am Zerstören hängen (`window-all-closed`, `quitsWhenAllClosed`, gemerkter Fensterzustand in `window-state-store.ts`, Rückfrage bei Absturz in `page-health.ts`).

2026-12-16: Entscheidung des Nutzers (aus app-rahmen/78): Steht kein „Zeigen“ eines Ordners im Menü des Trays, erscheint dort „Minimap öffnen“ (zeigt das zuletzt benutzte Fenster), damit unter Linux ohne ankommenden Linksklick das verborgene Fenster erreichbar bleibt. Gehört zu diesem Ticket.

2026-12-16: Gebaut in Welle 2, Prüfung am Ende (Commits 044c4998b, ad25b1cf9, ef7ade551). check:fast nach dem Merge: ein Test des heutigen Stands der Einstellungen kannte `closeHintShown` nicht, in ef7ade551 behoben, der Test ist grün. E2E-Fall `tests/e2e/fake/72-schliessen-verbirgt.e2e.mjs` geschrieben, läuft am Ende; die E2E-Einstiege setzen `appTray: () => undefined`, Fall 72 startet mit `MINIMAP_E2E_TRAY=1`. Messung (Kriterium 5) steht aus. Auslegungen zur Abnahme: Der Hinweis beim ersten Verbergen erscheint im nächsten Fenster der App mit Fokus (Startseite: StartNotices mit `role="alert"`); auch die Startseite wird verborgen; Wechsel der Umgebung und „Schließen“ nach einem Absturz schließen weiter wirklich; ein Absturz in einem verborgenen Fenster holt es mit der Rückfrage nach vorn. Andockpunkt für 80 und 81: `closeBehavior` in `src/main/app/window-lifecycle.ts`. `npm run live` nutzt den echten Tray, Schließen verbirgt dort.

2026-12-16: Nach dem Review (Befund B, mit terminal/78): App-Fenster laufen mit `backgroundThrottling: false` (`src/main/adapters/electron/windows.ts`). Grund: Gebremst verarbeitet xterm im verborgenen Fenster die Ausgabe nur noch über gedrosselte Zeitgeber; über `hiddenBacklogChars` (5 Mio. Zeichen) bestätigt das Fenster erst nach der Verarbeitung, ab 100 000 unbestätigten Zeichen hält der Hauptprozess die PTY an, und ein Agent, der im Tray lange viel ausgibt, stünde. Folge: Electron meldet der Seite das Verbergen nicht mehr über die Page Visibility API, `visibilityState` bleibt `visible`. Darum prüft der Systemmonitor im Hauptprozess je Takt selbst, ob das Fenster zu sehen ist (`WindowRegistry.pageShown`: offen, nicht verborgen, nicht minimiert) und misst sonst nicht (Spec Q28 bleibt). Der Zweig „verborgen bestätigt beim Empfang“ in `output-flow.ts` greift für App-Fenster damit nicht mehr; er bleibt stimmig (xterm verarbeitet ungebremst, es bestätigt der Rückruf von `write`). Restrisiken: Ein verborgenes oder minimiertes Fenster verbraucht so viel CPU wie ein sichtbares, solange seine Terminals ausgeben (Parsen in xterm, Zeitgeber und `requestAnimationFrame` ungebremst, laut Electron werden Bilder des Fensters weiter gezeichnet); Animationen der Seite laufen weiter. Im Leerlauf bleibt es bei wenigen Zeitgebern. Nicht gemessen; Messung gehört zu Kriterium 5.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. E2E lokal (Linux): Kern 39 bestanden; Specs des Laufs (72, 73, 05b, 25–28) 26 bestanden. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 30845eed0 (verborgene Fenster ungedrosselt), 7cc819bff (Hinweis beim ersten Verbergen ruhig als status), a07178b0e (Rauchtest-Profil lässt Schließen die App beenden). Offen: Kriterium 5 (Messung von Speicher und Rechenzeit eines verborgenen Fensters mit zwei Terminals; mit `backgroundThrottling: false` wichtiger). Von Hand: Messung, macOS Dock, Vollbild.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
