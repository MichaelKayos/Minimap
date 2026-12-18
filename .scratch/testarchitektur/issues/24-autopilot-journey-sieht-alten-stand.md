---
stage: backlog
---

# 24: Journey „Tickets ohne Klick starten“: Fall 11 sieht den Autopilot aus und kein Git

**Früher:** `testing/67`, davor `technik/236`

**What to build:** Ursache finden und beheben, warum der zweite Fall von `tests/e2e/jobs/07-backlog-steuern/tickets-ohne-klick-starten.e2e.mjs` („Ist der Autopilot an, holt schon das Öffnen der Umgebung das Ticket …“) unter Linux in der CI gelegentlich scheitert: Die Kachel „#02 Zwei“ erscheint nicht innerhalb von 10 s.

Befund aus dem Lauf von Pull Request MichaelKayos/Minimap#88 (16.12.2026, „Linux / Electron (3/3)“, Artefakt `electron-e2e-diagnostics-linux-3`): Der Schnappschuss zeigt nach dem Öffnen von Nordlicht „Autopilot aus“ und unter „Neue Session“ „Kein Git“, obwohl `autopilotOn()` den Schalter vor `openProject()` in `autopilot.json` schreibt und `useAutopilot` die Antworten für git schreibt. Der Hauptprozess liest also einen Stand aus dem ersten Fall oder liest zu früh. Verdächtig:

- `afterEach` des ersten Falls schaltet über `saveConfig({ on: false })` aus und löscht dann die Dateien; ein später Schreibvorgang des Wächters (Gedächtnis oder Läufe) könnte nach `autopilotOn()` landen.
- Der Wächter hält `startsByFolder` (`settling`, bis zu `SETTLE_MS` = 60 s) über das Schließen des Fensters hinweg (`close` in `src/main/autopilot/watcher.ts` räumt es nicht).
- „Kein Git“: Ob die Umgebung git kennt, steht womöglich aus einem früheren Lesen ohne Antwortdatei fest.

Zweiter Fehler dieses Falls nach Pull Request MichaelKayos/Minimap#73 (15.12.2026); beide Male grün bei Wiederholung. Unter Windows lokal bisher nicht gesehen.

**Type:** bug

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Ursache ist benannt: Ausgangslage der Journey oder Verhalten der App (Wächter, git-Erkennung) beim Wiederöffnen.
- [ ] Der Fall besteht 20 Läufe in Folge unter Linux (`node tests/e2e/run.mjs --files=07 --repeat-each=20` oder der Flake-Lauf).
- [ ] Ist es die App: ein Unit-Test zeigt das Verhalten beim Wiederöffnen innerhalb von `SETTLE_MS`.

## Comments

Dritter Fehler im Folgelauf von #88 (16.12.2026): Die Kachel erschien, aber die Kopie im Worktree bekam weder `stage` noch `sessions:`; auch hier sah der Wächter offenbar noch den Lauf des ersten Falls. Abhilfe in der Journey: Der zweite Fall startet Minimap neu (`restartAndOpenProject`), wie es Q10 meint (Schalter aus einem früheren Lauf); lokal unter Windows Job 07 dreimal grün. Offen bleibt die Frage an die App: Soll der Wächter beim Schließen des letzten Fensters eines Ordners sein Gedächtnis (`startsByFolder`) räumen?
