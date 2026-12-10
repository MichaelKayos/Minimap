---
stage: verify
---

# 35: Neues Feld statt Ersetzen

**What to build:** Was geöffnet wird und noch in keinem Feld steht, ersetzt nicht mehr das aktive Feld, sondern bekommt ein neues Feld rechts neben dem aktiven, das aktiv wird. Das gilt für Shells und, als Änderung an `app-rahmen/36`, auch für Sessions und Dateien.

**Type:** task

**Blocked by:** app-rahmen/38, app-rahmen/39

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 22. Ändert im Plan `app-rahmen/specs/felder.md` die Tabelle „Öffnen“ (Spalte „ersetzt das aktive Feld“) und die Zeilen zu Spezifikation Session-App 5.3, 7.2 und 9.1.

## Entwurf

- Neues Feld wie „Rechts teilen“ am aktiven Feld, mit dem Geöffneten statt leer.
- Steht es schon in einem Feld, wird dieses aktiv (unverändert aus `app-rahmen/39`).
- Ist das aktive Feld leer, wird es gefüllt.
- Ohne Anordnung: Vollbild wie heute. Ist eine Anordnung geparkt, öffnet sie sich und bekommt das neue Feld.
- Ist rechts neben dem aktiven Feld kein Platz für zwei Felder der Mindestgröße (240 × 160), kommt das neue Feld darunter (entschieden 2026-12-09).
- Ist auch darunter kein Platz, öffnet es trotzdem darunter (entschieden 2026-12-09). Die Mindestgröße bleibt: Die Anordnung wird größer als der Hauptbereich und rollt, wie schon heute (`arrange` in `sessions/split-view.ts`).

## Abnahmekriterien

- [x] „Neue Session“ (Schnellstart und Dialog) öffnet in einem neuen Feld rechts neben dem aktiven; das neue Feld wird aktiv, das bisherige bleibt unverändert.
- [x] Ein Klick auf eine Kachel oder Zeile im Baum, deren Session in keinem Feld steht (Shells mit Ticket 29), öffnet sie ebenso in einem neuen Feld.
- [x] Dateien (normaler Klick im Explorer, `Cmd/Strg+P`) öffnen ebenso in einem neuen Feld; eine Datei mit ungespeicherten Änderungen verlässt dabei kein Feld, es gibt also keine Rückfrage.
- [x] Ist rechts kein Platz für zwei Felder der Mindestgröße, öffnet das neue Feld unter dem aktiven (Test).
- [x] Ist auch darunter kein Platz, öffnet es trotzdem darunter; nichts wird ersetzt, die Anordnung rollt (Test).
- [x] Ein leeres aktives Feld wird gefüllt, statt ein weiteres anzulegen.
- [x] Ohne Anordnung öffnet es im Vollbild; eine geparkte Anordnung öffnet sich mit dem neuen Feld.
- [x] Der Plan `app-rahmen/specs/felder.md` ist an die neue Regel angepasst (Tabelle „Öffnen“, Kontextmenü „Rechts daneben öffnen“, Zeilen zu 5.3, 7.2, 9.1 und Datei-Klick).
- [x] Tests für die drei Fälle (schon im Feld, leeres aktives Feld, neues Feld), je für Session und Datei (Shell mit Ticket 29).
- [x] `npm run check` und `npm run quality:change` grün.

## Comments
- 2026-12-09, Triage: Gebaut auf dem Felder-Zweig (`worktree-triage-app-rahmen-36`, Stand app-rahmen/41) im Zweig `feature/terminal-35-neues-feld`. „Neues Terminal“ gibt es erst mit Ticket 29; dort steht das Kriterium schon, hier nur Sessions und Dateien. „Trotzdem darunter“ nutzt das Rollen der Anordnung aus `split-view.ts`, statt die Mindestgröße zu unterschreiten.
- 2026-12-10, Umsetzung (Zweig `feature/terminal-35-neues-feld`, Commits `ea3a9693` bis `a5aac30c`): neues Ereignis `open` in `main-view.ts`, Seite aus der gemessenen Box des aktiven Feldes (`sideFor` in `split-view.ts`: rechts ab 2 × 240 px, sonst darunter, ungemessen rechts), Messung aus `LayoutArea.vue` in `stores/view.ts`. Kachel, Baum, Leiste, Dateien (Explorer, Strg+P, Ticket-Knöpfe) und neue Session öffnen daneben, ohne Rückfrage, weil nichts ein Feld verlässt. Ein Start im Vollbild (Bestätigung im Terminal, zweiter Start) parkt die Anordnung jetzt, statt sie zu verwerfen; das behebt zwei ältere Fälle, in denen eine geänderte Canvas oder Datei ohne Rückfrage verloren ging. Plan `app-rahmen/specs/felder.md` angepasst. Unabhängiges Review: kein P0; die zwei P1 (beide älter) und die P2 sind behoben.
- 2026-12-10, Prüfung: `npm run check` grün (5501 Tests). `npm run quality:change -- --base 4f5af546` grün; gegen `main` meldet es Befunde aus den Felder-Commits, die noch nicht in `main` sind, keinen aus dieser Änderung. E2E-Stufe `fake` komplett: 142 bestanden (Vergleich vor der Änderung: 141). Ein früherer Lauf vor den Review-Korrekturen hatte 3 Fehler (05, 09, 14:1220); nach den Korrekturen keine. Nicht gelaufen: Stufen `real`, `sprache`, `englisch` und `tests/web`.
- Noch offen: Der Zweig baut auf dem Felder-Zweig (`worktree-triage-app-rahmen-36`) auf und kommt nach PR 20, wenn dieser dort gemergt ist. Von Hand zu prüfen: Öffnen neben einem schmalen Feld (darunter), Rollen bei vielen Feldern.
