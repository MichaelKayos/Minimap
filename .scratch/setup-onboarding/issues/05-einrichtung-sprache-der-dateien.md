---
stage: verify
---

# 05: Einrichtung schreibt in der Sprache der App statt des Repos

**Früher:** `app-rahmen/26`

**What to build:** Die Einrichtung schreibt ihre Dateien in der Sprache der Oberfläche.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Die Einrichtung schreibt ihre Dateien in der Sprache der Oberfläche. Im Testlauf war das Englisch (`"language": "en"`), obwohl Doku und Tickets dieses Repos deutsch sind. Die Startvorlagen haben darum englische Namen und Texte, aber deutsche IDs (`feature-klaeren`, `umsetzen`), und schreiben Wörter wie „Comments“, die nicht zu den Tickets passen.

## Was passieren sollte

Der Dialog „Projekt einrichten“ hat eine Auswahl „Sprache der Dateien“ (Deutsch, English), vorbelegt mit der Sprache der App; geraten wird nicht. Die gewählte Sprache gilt für alles, was die Einrichtung schreibt: Inhaltsdateien, erstes Feature, `workflow.json`, Startvorlagen und den Auftrag der Einrichtungs-Session, und steht als `language` in `setup.json`. Die IDs der Startvorlagen bleiben, wie sie sind.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach (App englisch, Dateien deutsch gewählt) und besteht nach der Behebung.
- [x] Der Dialog zeigt die Auswahl, vorbelegt mit der Sprache der App; ein Wechsel aktualisiert die Liste der Dateien.
- [x] Inhaltsdateien, erstes Feature, `workflow.json`, Startvorlagen, Auftrag und `setup.json` folgen der gewählten Sprache.
- [x] E2E: Einrichtung mit einer anderen Dateisprache als der App.
- [x] `issue-tracker.md` nennt die Auswahl unter „Setup record“.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: entschieden, die Sprache kommt aus einer Auswahl im Dialog, vorbelegt mit der Sprache der App, ohne Raten. Heute setzt `context()` in `src/main/ipc/routes/setup.ts` `language` und `sessionTemplateSeeder` aus `currentLanguage()`; die Wahl muss vom Dialog über `runSetup` dorthin kommen.
- Umgesetzt 2026-12-08 zusammen mit der Überarbeitung des Dialogs (impeccable): `setup.plan` und `setup.run` nehmen `language` an (`src/shared/contract/setup.ts`), die Route baut den Kontext damit (`context(language)` in `src/main/ipc/routes/setup.ts`), ohne Angabe gilt weiter die Sprache der App. Der Dialog hat die Segmente „Deutsch | English“ neben dem Ticket-Ordner; ein Wechsel plant neu.
- Test: E2E-Stufe „englisch“ (`tests/e2e/sprache/englisch.e2e.mjs`): App englisch, „Deutsch“ gewählt; geprüft werden `setup.json` (`language: de`), `issue-tracker.md`, das erste Feature, die Spalten in `workflow.json` und eine Startvorlage. Der Auftrag der Einrichtungs-Session ist nicht eigens geprüft (der Fall startet keine Session); er kommt aus denselben Vorlagen mit `context.language`.
- Dialog neu gestaltet: Liste nach Zweck (Anweisungen für Agenten, Tickets, Board und Vorlagen) mit Zahl je Gruppe, Dateien eines Unterordners in einer Zeile, Startvorlagen eingeklappt, „wird angelegt“ nur noch für Screenreader je Zeile, die Session-Wahl im Fuß neben dem Knopf. Gruppierung in `src/renderer/src/components/setup/plan-groups.ts` mit Unit-Tests.

