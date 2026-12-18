# 05: Doku und Tickets wahr machen

**Früher:** `technik/30`, davor `feinschliff/23`

**What to build:** Plan, Tickets, README und Doku beschreiben den Stand, der da ist. Wer nach offener Arbeit sucht, findet nur offene Arbeit. Befunde Q4 bis Q7, Q11, Q12, A6.

1. **`terminal/specs/windows-terminal.md`** (Q5): E-2 bis E-4 als entschieden mit Verweis auf ADR 0003, 0004, 0006. Abschnitt 3 (Weg B), Abschnitt 4 (Dateinamen der Plattform), Abschnitt 7 und Abschnitt 9 (WebGL) an den Stand anpassen. Der Satz „Darf nicht passieren: Terminal unter macOS ändert sich“ nennt die Ausnahme durch die Beta.
2. **Status der Tickets** (Q6): Ist nur noch übrig, was ein Mensch, ein Mac oder der Besitzer des Repos tun muss, steht `ready-for-human` mit einer Zeile, wer was tun muss. Betrifft `windows-terminal` 02 bis 09 und `architektur` 01, 02, 04, 10, soweit nach diesem Plan noch offen.
3. **Abgehakt ohne Beleg** (Q7): „Unter macOS ändert sich nichts“ in `windows-terminal` 01 bis 05 und 09 bekommt den Zusatz „nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft“ oder wird geöffnet. „Zeigt den Befehl wie heute“ in `sessions/28` berichtigen. Die drei „nach Bauart“ in `app-rahmen/07`, `05`, `08` in der laufenden App prüfen oder öffnen. In `terminal/03` das erste Kriterium abhaken, die Ursache ist belegt.
4. **`terminal/12`** (Q4): Abschnitt macOS neu schreiben. Er nennt, was sich dort geändert hat (Beta, ADR 0007, Start-Ansicht, Sprachen, dieser Plan) und was ein Mensch auf einem Mac prüft: `npm ci`, `npm run check`, `npm run test:e2e`, `npm run install-app`, eine echte Session, Tastatur, Start aus dem Finder und aus einer Shell von Claude Code (A6).
5. **README:** Abschnitt zum Vertrauen in den Ordner, `claude.cmd`, Sprachen, `npm run check`, Tasten im Terminal unter Windows, Stand der Tickets.
6. **`docs/user-flows.md`:** Abschnitt 8 (Start einer Session) mit den Schritten und Texten von heute. „Wartet auf Verbindung“, „Neu verbinden“, Sprache, Tabelle der Kürzel (aus Ticket architecture/04).
7. **`docs/electron-testing.md`:** Was die Suite prüft, die zweite Stufe aus `testarchitektur/08`, der Stand von CI, macOS ohne Login-Shell (ADR 0007).
8. **Glossar:** PTY-Helfer, Aufbau, Schritt, „das Bild steht“, Port, Adapter, Zusammenbau.
9. **ADR:** eine für den gemeinsamen PTY-Helfer. In ADR 0006 der Weg zurück auf eine feste Version von `node-pty` als offener Punkt. ADR 0001 nennt die echte Größe des Pakets.
10. **Screenshots:** `npm run screenshots`, die vier Bilder in `docs/screenshots/` sind neu.
11. **PR 7:** Titel und Beschreibung nennen, was der Branch enthält, mit Verweis auf die drei Pläne. Der Hinweis, dass CI nicht läuft und was stattdessen lief, steht oben.

**Blocked by:** 04, terminal/13, app-rahmen/15, sessions/29, sessions/30, sessions/31, terminal/14, terminal/15, terminal/16, sessions/32, app-rahmen/16, sessions/33, app-rahmen/17, sessions/34, app-rahmen/18, sessions/35, app-rahmen/19, security/01, prozesse-und-zusammenbau/11, architecture/14, testing/03, prozesse-und-zusammenbau/08

**Status:** resolved

- [x] Suche in `.scratch/` und `docs/`: kein Verweis mehr auf `platform/windows.ts`, `platform/index.ts`, `NewSessionView` außer in Verlaufstext, der als solcher erkennbar ist
- [x] Kein Ticket, dessen Arbeit getan ist, steht auf `ready-for-agent`
- [x] Jedes abgehakte Kriterium zu macOS sagt, wodurch es belegt ist
- [x] README, `user-flows.md`, `electron-testing.md` und Glossar gegen die laufende App gelesen: Jeder zitierte Text der Oberfläche kommt im Katalog vor (Suche) — Texte, die nur in Sonderzuständen erscheinen, nur per Katalog belegt (siehe Comments)
- [x] `docs/screenshots/` ist neu, die Bilder zeigen den Stand nach diesem Plan
- [x] PR 7 hat die neue Beschreibung

## Comments

- Punkte 1 bis 9 umgesetzt (4. Dezember 2026), nur Markdown. Punkte 10 und 11 offen.
- Suche (Kriterium 1): Treffer bleiben nur in datierten Kommentaren der Tickets, in `docs/review/` (Stand 3. Dezember 2026, Commit `0b6253e`) und in `quality/specs/feinschliff-review.md`. Im Text von `terminal/06`, `sessions/28` und `spec.md` sind die alten Namen als „damals“ markiert.
- Status geändert: `terminal/05` → `resolved`; `/09` → `ready-for-human`; `/04`, `/10` mit Zeile, wer was tut. `terminal/03`, `infrastructure/03`, `01` → `ready-for-human`; `/10` → `resolved`; `/15` bekommt die Zeile, wer was tut. `app-rahmen/07`, `app-rahmen/10`, `app-rahmen/13` → `ready-for-agent`, je ein Kriterium „nach Bauart“ wieder geöffnet. `sessions/28`, `terminal/09`, `terminal/10` bleiben `ready-for-agent`: Offen sind Messungen (`terminal/17`) und E2E (`testing/03`).
- Kriterium 2 offen: `architecture/14` und `infrastructure/05` stehen auf `ready-for-agent`, obwohl dort nur noch ein Lauf bzw. ein Schritt von Luis fehlt. Nicht Teil von Punkt 2, nicht angefasst.
- Kriterium 4 offen: Jeder zitierte Text in README, `user-flows.md`, `electron-testing.md` und Glossar ist per Suche im Katalog (`src/shared/i18n/de/*.ts`, Namen der Sprachen in `i18n/index.ts`) gefunden, teils als Vorlage mit Wert (etwa „Name (ganzer Ordner)“). In der laufenden App nicht gelesen.
- Neu: ADR 0008 (gemeinsamer PTY-Helfer). ADR 0006 nennt den Weg zurück auf eine stabile Fassung als offenen Punkt, ADR 0001 die gemessene Größe des Windows-Pakets.
- Feinschliff 25 (4. Dezember 2026): Punkt 10 erledigt: `npm run screenshots` lief (91 Fälle grün beim zweiten Lauf; der erste scheiterte an einem Fokus-Wettlauf, behoben in diesem Commit), die vier Bilder zeigen Kacheln mit Quadrat statt Papierkorb, „Archiv (1)“, die Startseite mit Erklärung. Im Fuß der Bilder steht der Pfad des Testordners unter `%TEMP%` mit dem Windows-Benutzernamen, wie schon in den alten Bildern (`07`).
- Kriterium 2 abgehakt: `architecture/14` ist `resolved`, `/22` `ready-for-human`; `sessions/28` und `terminal/09` jetzt `ready-for-human` (nur Mac bzw. Messung auf anderem Rechner). Auf `ready-for-agent` stehen nur Tickets mit offener Arbeit für einen Agenten und Grund unter „Comments“: `sessions/32`, `05`, `terminal/10`, `sessions/25` und 52 bis 55 (nicht begonnen), `security/02`, `07`.
- Punkt 11 (PR 7): Entwurf in [`pr7-beschreibung.md`](../specs/feinschliff-pr7-beschreibung.md). Nicht eingesetzt: Das Repository gehört nicht diesem Agenten, Luis gibt frei oder setzt ihn ein.
- Status bleibt `ready-for-agent`: Kriterium 4 (Doku gegen die laufende App lesen) ist offen; Kriterium 6 (PR 7) wartet auf Luis.
- Feinschliff 25, Nachtrag: Mit Freigabe von Luis Titel und Beschreibung von PR 7 gesetzt („Minimap unter Windows: Umbau, Terminals, Sprachen und Feinschliff“, Text aus `pr7-beschreibung.md` mit Zahlen von `c242d2b`). Offen bleibt Kriterium 4.
- Nachlauf (4. Dezember 2026), Kriterium 4: Die E2E-Suite schreibt mit `MINIMAP_E2E_SEEN=<datei>` jeden sichtbaren Text mit (DOM aller Fenster, App-Menü, Kontextmenüs, Dialoge, Fenstertitel; `tests/e2e/wdio.conf.mjs`). Voller Lauf grün (fake 92, real 3, sprache 1, englisch 1). Von 160 zitierten oder fetten Stellen in README, `user-flows.md`, `electron-testing.md` und Glossar kamen 93 im Lauf vor. Die übrigen:
  - Kein Text der Oberfläche: Leitsätze im README, Begriffe im Glossar, Name des CI-Workflows „Prüfungen“, Dienstname „Minimap ConPTY“, „Session is starting“ (Ausgabe von claude).
  - Menüpfade, deren Teile gesehen wurden (Ansicht/Sprache, Datei/Startseite, Gehe zu/Daneben öffnen …, Hilfe/Performance-Aufzeichnung starten). „Darstellung“ und „Im Finder zeigen“ gibt es nur unter macOS.
  - Live im Paket gelesen (`dist\win-unpacked`, frisches Profil, echte Session in `D:\Projects\test`): Kontextmenü der Dateien (In Session einfügen, Daneben öffnen, Im Standardprogramm öffnen, Im Datei-Explorer zeigen, Pfad kopieren), Startseite „Noch kein Ordner geöffnet.“, Rückfrage beim Beenden mit allen drei Knöpfen. „Die Terminalverbindung ist abgebrochen.“ steht im Terminal (Canvas), gesehen im Lauf von Feinschliff 25 (`06-helfer-beendet-neu-verbunden`).
  - Nur per Katalog belegt, in der App nicht gesehen (brauchen Sonderzustände): „Läuft in der Claude-Desktop-App. Hier nur zum Lesen.“, „in VS Code“, „In einem anderen Fenster offen.“, „Kein Verlauf vorhanden.“, „Session wird geweckt“, „Session übernehmen“, „Standard – jetzt …“, „Verweis“ (nur Screenreader), „Das dauert länger als üblich.“, „Minimap bleibt offen.“ (nur wenn Beenden scheitert), der Fenstertitel „N Sessions werden beendet …“.
  - Tabelle der Kürzel: nicht live gedrückt, belegt durch die E2E-Fälle aus Ticket 13.
  - Abweichungen behoben: In `user-flows.md` standen Knöpfe mit Zeichen, die die App nicht zeigt (**◀ Raster** → **← Raster**, **▶ Fortsetzen** → **Fortsetzen**, **＋ Neue Session** → **Neue Session**); in `electron-testing.md` „◫ Daneben“ → „Daneben“.
  - Alle Kriterien abgehakt → `resolved`.
