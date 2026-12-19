# Job 08: Parallel in Worktrees arbeiten

> Wenn mehrere Agenten gleichzeitig ändern, will ich jedem einen eigenen Worktree geben und ihn danach aufräumen.

`describe` je Use Case: `Parallel in Worktrees arbeiten › <Use Case>`. Bestand und Herkunft der Fälle: testing/49, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht ohne Git, ohne `.scratch` und `.minimap`.

`ausgangslage.mjs` legt je Journey zusätzlich an:

- **Antworten von git** (`git-antworten.json` im Testprofil, gelesen vom Ersatzteil in `tests/fakes/platform.ts`): ein Repo auf `main` ohne Worktrees (`freshRepo`; `worktree add` legt den Ordner an und nennt ihn danach) oder mit einem Worktree neben dem Ordner unter `Nordlicht.worktrees/<name>` (`repoWithWorktree`). Ohne die Datei fehlt git.
- **Session im Worktree** (Use Cases 2 und 3): „Karte im Worktree bauen“ als `background`, `idle` in `agents.json`, Startordner `Nordlicht.worktrees/karte-12`.
- **Befehle der Vorbereitung** (nur Use Case 1, Abzweig): `.minimap/worktree.json` im Hauptordner.
- **Tickets** (nur Use Case 4): Feature Alpha unter `.scratch/` im Hauptordner und im Worktree `alpha-02`.

`afterEach` schreibt `agents.json` zurück und löscht `git-antworten.json`, `Nordlicht.worktrees/`, `.git`, `.scratch` und `.minimap`. Jede Journey wählt den Bereich der Seitenleiste selbst, die Worktrees über „Gehe zu › Worktrees“.

Ersatzteile: git antwortet aus Aufzeichnungen; `claude --bg` gelingt mit dem Auftrag „langsamer Start“ ohne Terminal, sonst fragt es im Terminal nach dem Vertrauen (`fake-claude-bg.cjs`). Beide schreiben die Session mit ihrem Startordner nach `agents.json`; dort prüft der letzte Schritt, wo sie startete.

## 1. Session in einem eigenen Worktree starten

Datei: `session-im-eigenen-worktree.e2e.mjs`

- **Auslöser:** Dialog „Neue Session“ (Alt+Klick auf „Neue Session“), Worktree „Neuer Worktree“, „Starten“.
- **Ergebnis:** Die Session startet in einem neuen Worktree `session-xxxx` neben dem Ordner; Kopf und Kachel nennen ihn, der Auftrag sagt dem Agenten, wo er arbeitet.
- **Grenzen:** IPC, git (`worktree add`), Dateisystem, PTY des Starts (Vertrauen), Start der Session im Ordner des Worktrees. Abzweig: ein echter Befehl der Vorbereitung in `cmd.exe` oder `/bin/sh`.

### Journey: Die Session arbeitet in einem neuen Worktree neben dem Ordner, und ihre Kachel nennt ihn

1. Umgebung Nordlicht öffnen → der Schalter „Worktree“ ist bedienbar.
2. Alt+Klick auf „Neue Session“, „Baue die Karte.“ eingeben → steht in „Erste Nachricht“.
3. Worktree „Neuer Worktree“ → „Branch“ `minimap/session-xxxx`.
4. → Der Auftrag endet mit „Du arbeitest im Worktree session-xxxx (Branch …, Basis main). Committe auf diesem Branch und merge nicht selbst.“
5. „Starten“ → im Aufbau „Worktree angelegt“.
6. Claude Code fragt im Terminal nach dem Vertrauen, „j“ → der Kopf nennt „Worktree session-xxxx“.
7. Zurück ins Raster → die Kachel nennt „Worktree session-xxxx“.
8. `agents.json` → die Session startete in `Nordlicht.worktrees/session-xxxx`.

### Journey (Abzweig): Ein gescheiterter Befehl der Vorbereitung zeigt seine Ausgabe, und die Session startet trotzdem im Worktree

1. `.minimap/worktree.json` mit `echo vorbereitung-kaputt && exit 3`, Umgebung Nordlicht öffnen → der Schalter „Worktree“ ist bedienbar.
2. Alt+Klick auf „Neue Session“, „Neuer Worktree“ → „Branch“ `minimap/session-xxxx`.
3. „langsamer Start“, „Starten“ → der Aufbau fragt „Befehle der Vorbereitung ausführen?“.
4. „Ausführen“ → „„echo vorbereitung-kaputt && exit 3“ endete mit Code 3.“
5. → Die Ausgabe steht aufgeklappt da, mit dem, was der Befehl ausgab.
6. „Trotzdem starten“ → der Kopf nennt „Worktree session-xxxx“.
7. `agents.json` → die Session startete in `Nordlicht.worktrees/session-xxxx`.

## 2. Sehen, wie weit ein Worktree ist

Datei: `worktree-im-blick.e2e.mjs`

- **Auslöser:** Kachel, „Gehe zu › Worktrees“ (Gruppe „Worktrees“ unter Arbeitsstände, M15 74), Klick auf einen Worktree; ein Wechsel des Branches von außen.
- **Ergebnis:** Kachel, Eintrag, Ansicht des Worktrees und Fußzeile der Session nennen den Worktree mit Zustand als Wort, Commits und geänderten Dateien; die Statusleiste nennt den Branch des Ordners.
- **Grenzen:** git (Liste, Status, Log, Diff), IPC, Fenster. Abzweig: Dateiwächter auf `.git/HEAD`, ohne git.

### Journey: Kachel, Reiter, Ansicht und Fußzeile der Session nennen den Worktree mit Zustand, Commits und Dateien

1. Session im Worktree `karte-12`, Umgebung Nordlicht öffnen → die Kachel „Karte im Worktree bauen“ nennt „Worktree karte-12“.
2. Gruppe „Worktrees“ unter Arbeitsstände → Eintrag „karte-12, 2 Commits voraus, …“.
3. Eintrag anklicken → Ansicht mit der Überschrift „karte-12“.
4. → Bereich „Commits“ mit „Karte: erste Fassung“.
5. → geänderte Datei `src/karte.ts`, „geändert“, 12 hinzugefügt, 3 entfernt.
6. → im Raster der Ansicht nur die eine Kachel.
7. „Karte im Worktree bauen“ im Eintrag → Vollbild der Session.
8. → die Fußzeile nennt „Worktree karte-12“ und „2 Commits voraus“.
9. Klick auf „Worktree karte-12“ → Ansicht des Worktrees.
10. „Alle Sessions“ → Raster „Sessions“.

### Journey (Abzweig): Die Statusleiste nennt den Branch des Ordners und folgt einem Wechsel

1. Umgebung Nordlicht ohne Git öffnen → die Statusleiste nennt keinen Branch.
2. `.git/HEAD` von außen auf `codex/anzeige` → die Statusleiste nennt `codex/anzeige`.
3. `.git/HEAD` von außen auf einen Commit → die Statusleiste nennt `a1b2c3d`.

## 3. Einen Worktree zusammenführen lassen

Datei: `worktree-zusammenfuehren.e2e.mjs`

- **Auslöser:** „Zusammenführen …“ in der Ansicht eines Worktrees, „Session starten“.
- **Ergebnis:** Eine Session mit der Vorlage „Worktree zusammenführen“ arbeitet im vorhandenen Worktree; läuft dort schon eine, fragt Minimap erst.
- **Grenzen:** git, IPC, Dialoge im Fenster, PTY des Starts (Vertrauen), Start der Session im Ordner des Worktrees.

### Journey: Eine Session mit der Vorlage „Worktree zusammenführen“ arbeitet im Worktree, neben der laufenden

1. Session im Worktree `karte-12`, Umgebung Nordlicht öffnen, Gruppe „Worktrees“ unter Arbeitsstände → der Eintrag nennt die Session.
2. Eintrag anklicken → Ansicht „karte-12“.
3. „Zusammenführen …“ → „Session mit Vorlage starten“, „Worktree zusammenführen“ gewählt.
4. → Der Prompt nennt Worktree, `Branch: minimap/board/12-karte` und `Basis: main`.
5. „Session starten“ → der Dialog ist zu, ohne Rückfrage zur laufenden Session (ADR 0024).
6. Claude Code fragt im Terminal nach dem Vertrauen, „j“ → der Kopf nennt „Worktree karte-12“.
7. `agents.json` → die neue Session startete in `Nordlicht.worktrees/karte-12`.

## 4. Tickets aus Worktrees im Board sehen

Datei: `tickets-im-worktree.e2e.mjs`

- **Auslöser:** Board eines Features öffnen, während ein Worktree die Tickets geändert hat; ein Kriterium abhaken.
- **Ergebnis:** Das Board zeigt die Fassung aus dem Worktree mit „im Worktree <Name>“, die Kopie nur lesend; Abhaken schreibt in den Worktree. Ist der Worktree weg, gilt wieder der Hauptordner.
- **Grenzen:** Dateisystem (Lesen und Schreiben im Worktree), git, IPC. Abzweig: der Beobachter von git über die Zeit.

### Journey: Abhaken schreibt in die Fassung aus dem Worktree, und „Als Datei öffnen“ zeigt sie nur lesend

1. Umgebung Nordlicht öffnen, Board Alpha → in „Bereit“ „Zwei im Worktree“.
2. → „Fünf“, nur im Worktree, trägt „im Worktree alpha-02“.
3. → „Drei“, nur im Hauptordner, trägt es nicht.
4. „Zwei im Worktree“ öffnen → die Ticket-Details nennen „im Worktree alpha-02“.
5. Kriterium „a“ abhaken → `- [x] a` in der Datei im Worktree.
6. Datei im Hauptordner → unverändert.
7. „Als Datei öffnen“ → die Kopie „02: Zwei im Worktree“.
8. → kein Textfeld: Die Kopie lässt sich nicht bearbeiten.
9. → Die Kopie zeigt Kriterium a abgehakt und b offen, den Stand der Datei im Worktree.

### Journey (Abzweig): Ist der Worktree aufgeräumt, zeigt das Board wieder die Tickets des Hauptordners

1. Umgebung Nordlicht öffnen, Board Alpha → „Zwei im Worktree“ und „Fünf“ aus dem Worktree.
2. Git nennt den Worktree nicht mehr → nach dem nächsten Blick „Zwei“.
3. → „Fünf“ ist weg.

## 5. Einen zusammengeführten Worktree aufräumen

Datei: `worktree-aufraeumen.e2e.mjs`

- **Auslöser:** „Aufräumen“ im Menü eines Eintrags in der Gruppe „Worktrees“, Rückfrage bestätigen.
- **Ergebnis:** Worktree und Ordner sind weg; die Rückfrage nannte vorher die ignorierten Dateien, die verloren gehen.
- **Grenzen:** Beobachter von git über die Zeit, Dialog im Fenster, git (`worktree remove`, `branch -d`), Dateisystem.

### Journey: Nach der Rückfrage sind Worktree und Ordner weg

1. Worktree `aufraeumen-35` zwei Commits voraus, Umgebung Nordlicht öffnen, Gruppe „Worktrees“ unter Arbeitsstände → Eintrag „aufraeumen-35, 2 Commits voraus, …“.
2. → kein „Aufräumen“ am Eintrag.
3. Die Basis bekommt den Branch → Eintrag „aufraeumen-35, zusammengeführt, …“.
4. Rechtsklick auf den Eintrag, „Aufräumen“ → Rückfrage „aufraeumen-35 aufräumen?“ nennt `.env`.
5. „Aufräumen“ bestätigen → die Rückfrage ist zu.
6. → die Gruppe nennt „Keine Worktrees“.
7. Ordner `Nordlicht.worktrees/aufraeumen-35` → weg.

## 6. Die Änderungen eines Worktrees durchsehen

Datei: `worktree-aenderungen.e2e.mjs`

- **Auslöser:** In der Ansicht eines Worktrees ± an einer Datei oder ein Commit in der Liste.
- **Ergebnis:** Der Diff der Datei steht im Hauptbereich; zurück in der Ansicht liegt der Fokus auf der Datei.
- **Grenzen:** git (Diff des Branches und eines Commits), Dateisystem (nicht verfolgte Datei, ohne git gelesen), IPC, Fokus im Fenster.

### Journey: ± zeigt den Diff einer Datei, und zurück steht der Fokus auf ihr

1. Worktree `karte-12` mit zwei geänderten und einer nicht verfolgten Datei, Umgebung Nordlicht öffnen, Eintrag anklicken → Ansicht „karte-12“.
2. „KARTE“ in „Geänderte Dateien filtern“ → `src/weg.ts` ist weg, `src/karte.ts` bleibt.
3. ± an `src/karte.ts` → Diff mit `zwei` entfernt und `ZWEI` hinzugefügt.
4. „karte-12“ im Rückweg → der Fokus steht auf `src/karte.ts`.
5. ± an `notiz.md` → „noch offen“ aus der Datei im Worktree, „Offene Änderungen“.
6. Eine Zeile von außen in `notiz.md` → der offene Diff zeigt sie.
7. Esc → der Fokus steht auf `notiz.md`.

### Journey (Abzweig): Ein Commit klappt auf zu Nachricht und Dateien und bleibt nach dem Diff offen

1. Umgebung Nordlicht öffnen, Eintrag anklicken → der Commit „Karte: erste Fassung“ ist zu.
2. Enter auf dem Commit → „Platz für den Status“ und zwei Dateien.
3. ± an der umbenannten Datei `src/neu.ts` → Diff mit „im Commit“, „Commit bbbbbbbb“.
4. „karte-12“ im Rückweg → der Commit ist noch offen, der Fokus steht auf der Datei.
