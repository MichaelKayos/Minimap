# 35: Neues Feld statt Ersetzen

**What to build:** Was geöffnet wird und noch in keinem Feld steht, ersetzt nicht mehr das aktive Feld, sondern bekommt ein neues Feld rechts neben dem aktiven, das aktiv wird. Das gilt für Shells und, als Änderung an `app-rahmen/36`, auch für Sessions und Dateien.

**Type:** task

**Blocked by:** app-rahmen/38, app-rahmen/39

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidung 22. Ändert im Plan `app-rahmen/specs/felder.md` die Tabelle „Öffnen“ (Spalte „ersetzt das aktive Feld“) und die Zeilen zu Spezifikation Session-App 5.3, 7.2 und 9.1.

## Entwurf

- Neues Feld wie „Rechts teilen“ am aktiven Feld, mit dem Geöffneten statt leer.
- Steht es schon in einem Feld, wird dieses aktiv (unverändert aus `app-rahmen/39`).
- Ist das aktive Feld leer, wird es gefüllt.
- Ohne Anordnung: Vollbild wie heute. Ist eine Anordnung geparkt, öffnet sie sich und bekommt das neue Feld.
- Ist rechts neben dem aktiven Feld kein Platz für zwei Felder der Mindestgröße (240 × 160), kommt das neue Feld darunter (entschieden 2026-12-09).
- Ist auch darunter kein Platz, öffnet es trotzdem darunter; die Felder dürfen dann kleiner als die Mindestgröße werden (entschieden 2026-12-09). Das ist eine Ausnahme von der Mindestgröße aus `app-rahmen/38`; Teilen per Kürzel und Menü bleibt daran gebunden.

## Abnahmekriterien

- [ ] „Neues Terminal“ und „Neue Session“ (Schnellstart und Dialog) öffnen in einem neuen Feld rechts neben dem aktiven; das neue Feld wird aktiv, das bisherige bleibt unverändert.
- [ ] Ein Klick auf eine Kachel oder Zeile im Baum, deren Session oder Shell in keinem Feld steht, öffnet sie ebenso in einem neuen Feld.
- [ ] Dateien (normaler Klick im Explorer, `Cmd/Strg+P`) öffnen ebenso in einem neuen Feld; eine Datei mit ungespeicherten Änderungen verlässt dabei kein Feld, es gibt also keine Rückfrage.
- [ ] Ist rechts kein Platz für zwei Felder der Mindestgröße, öffnet das neue Feld unter dem aktiven (Test).
- [ ] Ist auch darunter kein Platz, öffnet es trotzdem darunter, und die Felder werden kleiner als die Mindestgröße; nichts wird ersetzt (Test).
- [ ] Ein leeres aktives Feld wird gefüllt, statt ein weiteres anzulegen.
- [ ] Ohne Anordnung öffnet es im Vollbild; eine geparkte Anordnung öffnet sich mit dem neuen Feld.
- [ ] Der Plan `app-rahmen/specs/felder.md` ist an die neue Regel angepasst (Tabelle „Öffnen“, Kontextmenü „Rechts daneben öffnen“, Ausnahme von der Mindestgröße, Zeilen zu 5.3, 7.2, 9.1 und Datei-Klick).
- [ ] Tests für die drei Fälle (schon im Feld, leeres aktives Feld, neues Feld), je für Session, Shell und Datei.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments
