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

- [ ] „Neue Session“ (Schnellstart und Dialog) öffnet in einem neuen Feld rechts neben dem aktiven; das neue Feld wird aktiv, das bisherige bleibt unverändert.
- [ ] Ein Klick auf eine Kachel oder Zeile im Baum, deren Session in keinem Feld steht (Shells mit Ticket 29), öffnet sie ebenso in einem neuen Feld.
- [ ] Dateien (normaler Klick im Explorer, `Cmd/Strg+P`) öffnen ebenso in einem neuen Feld; eine Datei mit ungespeicherten Änderungen verlässt dabei kein Feld, es gibt also keine Rückfrage.
- [ ] Ist rechts kein Platz für zwei Felder der Mindestgröße, öffnet das neue Feld unter dem aktiven (Test).
- [ ] Ist auch darunter kein Platz, öffnet es trotzdem darunter; nichts wird ersetzt, die Anordnung rollt (Test).
- [ ] Ein leeres aktives Feld wird gefüllt, statt ein weiteres anzulegen.
- [ ] Ohne Anordnung öffnet es im Vollbild; eine geparkte Anordnung öffnet sich mit dem neuen Feld.
- [ ] Der Plan `app-rahmen/specs/felder.md` ist an die neue Regel angepasst (Tabelle „Öffnen“, Kontextmenü „Rechts daneben öffnen“, Zeilen zu 5.3, 7.2, 9.1 und Datei-Klick).
- [ ] Tests für die drei Fälle (schon im Feld, leeres aktives Feld, neues Feld), je für Session und Datei (Shell mit Ticket 29).
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments
- 2026-12-09, Triage: Gebaut auf dem Felder-Zweig (`worktree-triage-app-rahmen-36`, Stand app-rahmen/41) im Zweig `feature/terminal-35-neues-feld`. „Neues Terminal“ gibt es erst mit Ticket 29; dort steht das Kriterium schon, hier nur Sessions und Dateien. „Trotzdem darunter“ nutzt das Rollen der Anordnung aus `split-view.ts`, statt die Mindestgröße zu unterschreiten.
