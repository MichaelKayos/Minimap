---
stage: verify
---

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

- [x] Nach gesichertem Text auf „Nur lesen“ gewechselt: Nach einem Neustart steht „Nur lesen“ da, und der nächste Auftrag geht mit „Nur lesen“ hinaus.
  - Prüfung: critical · Test, vorher rot, und einmal in der gebauten App
  - Beleg: `tests/unit/renderer/src/components/sessions/NativeChat.saved-choice.test.ts`, vorher rot; Journey in `tests/e2e/jobs/12-nichts-verlieren/entwurfswahl.e2e.mjs`, in der gebauten App grün
- [x] Dasselbe gilt für Aufwand und Modell.
  - Prüfung: critical · Komponententest je Wahl, vorher rot
  - Beleg: `tests/unit/renderer/src/components/sessions/NativeChat.saved-choice.test.ts`, je Wahl ein Fall, vorher rot
- [x] Nachgeladene Vorgaben allein ergeben weiterhin keine neue Fassung und überschreiben keine bewusste Wahl.
  - Prüfung: critical · Komponententest
  - Beleg: `tests/unit/renderer/src/components/sessions/NativeChat.saved-choice.test.ts`, vier Ausgangslagen
- [x] Ist beim Öffnen unklar, welche Wahl galt, gilt die engere.
  - Prüfung: critical · Komponententest, unabhängige Sicherheitsprüfung
  - Beleg: `tests/unit/renderer/src/components/sessions/NativeChat.saved-choice.test.ts`; unabhängige Sicherheitsprüfung am 01.01.2027, ihre Funde P1 und P2 zur Wahl sind behoben
- [x] Für das Chatfeld am Handy ist belegt, ob derselbe Fehler besteht; wenn ja, ist er mit behoben.
  - Prüfung: critical · Test oder Codebeleg im Ticket
  - Beleg: Der Fehler bestand in anderer Form: Das Handy überging die Wahl am Rechner. Behoben, `tests/unit/main/sessions/device-orders.test.ts`

## Comments

- 01.01.2027, Projektleitung: Angelegt. 544 ist für die Rücknahme hochgeladener Dateien am Handy vorgemerkt.
- 01.01.2027, Umsetzung: Gebaut. Aufwand und Modell nimmt das Handy weiter aus dem letzten Lauf, nur der Zugriff wird enger. Offen: Ein Workflow, der einen Chat weiterverwendet, beachtet die Wahl im Chatfeld nicht (`workflow-native-delivery.ts`, bestand vorher). Lehnt der Anbieter einen Auftrag wegen des Zugriffs ab, steht danach „Nur lesen“ da und bleibt jetzt auch nach einem Neustart.
