# 38: Probe-Erweiterung, Teil 1: Feld und rechte Leiste

**What to build:** Die Probe-Erweiterung zeigt ihre Ansicht in einem Feld mit eigener Art und als gewählten, gemerkten Inhalt der rechten Leiste, ohne Änderung an Rahmen und Host-API.

**Type:** task

**Blocked by:** 35, 36

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 10, 11, 38, 41, 96, 110

**Anforderungen:** A14

**Geteilte Dateien:** `tests/support/ribbon-probe.ts`, `tests/support/ribbon-probe-renderer.ts`.

## Abnahmekriterien

- [ ] Der Test prüft: Die Ansicht der Probe steht in einem Feld mit eigener Art, übersteht Speichern und Lesen der Anordnung und steht als gewählter Inhalt in der rechten Leiste, auch nach einem neuen Start des Tests.
  - Prüfung: standard · Unit-Test mit beiden Orten · test
- [ ] Die Pfadliste aus A14 steht als eine Datei im Repo. Ein zweiter Test scheitert, wenn der Commit der Probe eine Datei daraus ändert oder eine Datei daraus die ID der Probe nennt.
  - Prüfung: standard · Test liest die Pfadliste; Zielwert 0 gegen Ausgangswert 10 (9 Rahmen, 1 Host-API) · test
- [ ] Die Probe steht in keiner ausgelieferten Liste; der Test setzt die Listen per Mock.
  - Prüfung: standard · Die Probe taucht in keinem Import unter `src/` auf · test
- [ ] `docs/howto/` beschreibt, wie eine Erweiterung eine Ansicht für Feld und rechte Leiste anmeldet, ohne die Probe als Vorlage zu nennen.
  - Prüfung: standard · Rezept gegen den Diff abgeglichen · manual
- [ ] Die Tabelle „Ausgangswert“ und die Zeile unter „Ziel“ des Plans tragen die gemessenen Werte für Feld und rechte Leiste.
  - Prüfung: standard · Plan nachgeführt · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
