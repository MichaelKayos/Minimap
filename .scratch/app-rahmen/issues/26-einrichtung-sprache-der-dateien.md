# 26: Einrichtung schreibt in der Sprache der App statt des Repos

**What to build:** Die Einrichtung schreibt ihre Dateien in der Sprache der Oberfläche.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Die Einrichtung schreibt ihre Dateien in der Sprache der Oberfläche. Im Testlauf war das Englisch (`"language": "en"`), obwohl Doku und Tickets dieses Repos deutsch sind. Die Startvorlagen haben darum englische Namen und Texte, aber deutsche IDs (`feature-klaeren`, `umsetzen`), und schreiben Wörter wie „Comments“, die nicht zu den Tickets passen.

## Was passieren sollte

Der Dialog „Projekt einrichten“ hat eine Auswahl „Sprache der Dateien“ (Deutsch, English), vorbelegt mit der Sprache der App; geraten wird nicht. Die gewählte Sprache gilt für alles, was die Einrichtung schreibt: Inhaltsdateien, erstes Feature, `workflow.json`, Startvorlagen und den Auftrag der Einrichtungs-Session, und steht als `language` in `setup.json`. Die IDs der Startvorlagen bleiben, wie sie sind.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (App englisch, Dateien deutsch gewählt) und besteht nach der Behebung.
- [ ] Der Dialog zeigt die Auswahl, vorbelegt mit der Sprache der App; ein Wechsel aktualisiert die Liste der Dateien.
- [ ] Inhaltsdateien, erstes Feature, `workflow.json`, Startvorlagen, Auftrag und `setup.json` folgen der gewählten Sprache.
- [ ] E2E: Einrichtung mit einer anderen Dateisprache als der App.
- [ ] `issue-tracker.md` nennt die Auswahl unter „Setup record“.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: entschieden, die Sprache kommt aus einer Auswahl im Dialog, vorbelegt mit der Sprache der App, ohne Raten. Heute setzt `context()` in `src/main/ipc/routes/setup.ts` `language` und `sessionTemplateSeeder` aus `currentLanguage()`; die Wahl muss vom Dialog über `runSetup` dorthin kommen.
