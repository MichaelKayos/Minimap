# 33: Probe-Erweiterung, Teil 2: Ribbon-Bereich und Ersetzung

**What to build:** Eine Probe-Erweiterung in den Unit-Tests meldet einen Ribbon-Bereich an und ersetzt die Seite Kosten; ihr Commit ändert keine Datei des Rahmens und der Host-API.

**Type:** task

**Blocked by:** 28, 30, 32, 38

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 2 · Entscheidungen 10, 11, 24, 30, 38, 96, 110

**Anforderungen:** A14, A18

**Geteilte Dateien:** `tests/support/ribbon-probe.ts`, `tests/support/ribbon-probe-renderer.ts`.

## Abnahmekriterien

- [ ] Die Probe (Ausbau von `tests/support/ribbon-probe.ts`) steht in keiner ausgelieferten Liste; der Test setzt die Listen per Mock.
  - Prüfung: standard · Die Probe taucht in keinem Import unter `src/` auf · test
- [ ] Der Test prüft: Der Ribbon-Bereich erscheint, die Ersetzung der Seite Kosten gilt, und fällt sie aus, gilt die eingebaute Seite.
  - Prüfung: standard · Unit-Test mit den drei Fällen · test
- [ ] Der Test aus Ticket 38 misst auch für diesen Commit 0 geänderte Dateien der Pfadliste.
  - Prüfung: standard · Test grün · test
- [ ] Die Zeile unter „Ziel“ des Plans trägt den gemessenen Wert für Ribbon-Bereich und Ersetzung.
  - Prüfung: standard · Plan nachgeführt · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
