# 32: Kosten zieht vollständig um, die Seite ist ersetzbar

**What to build:** Der Rahmen importiert nichts mehr aus dem Bereich Kosten, und die Seite Kosten erklärt sich ersetzbar.

**Type:** task

**Blocked by:** 17, 25, 27, 30

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 2 · Entscheidungen 24, 29, 58, 67

**Anforderungen:** A4, A5, A6, A21

Größe: 59 Dateien im Bereich, 4 davon importieren den Store `view`.

## Abnahmekriterien

- [ ] Die Seite Kosten erklärt sich in den Daten der Erweiterung `costs` ersetzbar; sie schreibt in keine Session und hält keinen Entwurf.
  - Prüfung: standard · Unit-Test über die Daten der Erweiterung · test
- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr für Kosten; die vier Dateien mit dem Store `view` nutzen die schmale API.
  - Prüfung: standard · Diff beider Listen zeigt nur Streichungen · test
- [ ] Die Seite öffnet mit ihrem Umfang wie vorher, auch aus einem gemerkten Tab.
  - Prüfung: standard · Bestehende Tests der Kosten grün · test
- [ ] Der Zurück-Link nennt weiter die vorige Seite, gelesen über `FrameApi.previous` (Entscheidung 120).
  - Prüfung: standard · Komponententest von `CostPageFrame.vue` mit vorigem Eintrag · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `costs`, und `npm run probe:remove -- costs` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
