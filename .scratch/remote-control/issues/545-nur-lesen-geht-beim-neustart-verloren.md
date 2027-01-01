# 545: Die Wahl „Nur lesen“ im Chatfeld übersteht einen Neustart

**What to build:** Was der Nutzer im Chatfeld zuletzt gewählt hat (Zugriff, Aufwand, Modell), gilt nach einem Neustart weiter. Ein Chat darf danach nie mehr als vorher gewählt.

**Type:** task

**Blocked by:** Merge von #472

**Status:** ready-for-agent

Verwandt: native-agent-sessions/127 (getrennt, ändert dieselben Dateien)

## Anlass

Fund von Codex 2 am 01.01.2027. Der Nutzer hat am 01.01.2027 zugestimmt, ihn vor dem ersten Release zu beheben.

**Nutzen:** Ein auf „Nur lesen“ gestellter Chat ändert keine Dateien, nur weil Minimap neu gestartet wurde.

## Befund

**Nachgestellt von Codex 2** in der gebauten Linux-App mit Testanbieter, je zweimal auf zwei Ständen: „Mit Dateifreigabe“ wählen, Text eingeben, Speichern abwarten, auf „Nur lesen“ wechseln, Minimap regulär schließen. Nach dem Neustart steht der Schalter wieder auf „Mit Dateifreigabe“, der Text bleibt. Ebenso fällt der Aufwand von Hoch auf Mittel zurück. Kein Auftrag startet dabei von selbst.

**Am Code belegt** (#472, `85da48e1fd`): `draftContent` in `src/renderer/src/sessions/native-draft.ts` lässt die Auswahl des Chatfelds (`options`) weg, damit nachgeladene Vorgaben keine neue Fassung ergeben. Darum zählt auch eine bewusste Wahl nicht als Änderung.

**Vermutet:** Die nächste Änderung am Text sichert die Wahl mit. Nicht geprüft ist das Chatfeld am Handy.

## Abnahmekriterien

- [ ] Nach gesichertem Text auf „Nur lesen“ gewechselt: Nach einem Neustart steht „Nur lesen“ da, und der nächste Auftrag geht mit „Nur lesen“ hinaus.
  - Prüfung: critical · Test, vorher rot, und einmal in der gebauten App
- [ ] Dasselbe gilt für Aufwand und Modell.
  - Prüfung: critical · Komponententest je Wahl, vorher rot
- [ ] Nachgeladene Vorgaben allein ergeben weiterhin keine neue Fassung und überschreiben keine bewusste Wahl.
  - Prüfung: critical · Komponententest
- [ ] Ist beim Öffnen unklar, welche Wahl galt, gilt die engere.
  - Prüfung: critical · Komponententest, unabhängige Sicherheitsprüfung
- [ ] Für das Chatfeld am Handy ist belegt, ob derselbe Fehler besteht; wenn ja, ist er mit behoben.
  - Prüfung: critical · Test oder Codebeleg im Ticket

## Comments

- 01.01.2027, Projektleitung: Angelegt. 544 ist für die Rücknahme hochgeladener Dateien am Handy vorgemerkt.
