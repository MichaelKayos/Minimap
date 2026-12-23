# 14: Korrigierte Stände für die Zusammenführung festlegen

**What to build:** Die beiden geprüften Quellstände und eine gemeinsame Arbeitsbasis für die fachliche Integration dokumentieren.

**Type:** review

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · Integration](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** erweiterungen/43, erweiterungen/44, erweiterungen/45, erweiterungen/46, workflows/61, kern-und-ports/10

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. Zuerst den korrigierten Ereignisstand mit main prüfen. Den Erweiterungsstand dagegen vergleichen. Die Konfliktliste aus integration.cjs gehört zum eingefrorenen Review. Bei neuen Ständen neu ermitteln. Kein automatischer Merge, kein Push und kein Umschreiben der Quellbranches.

## Abnahmekriterien

- [ ] Beide Stände sowie die gemeinsame Basis sind über vollständige Commit-IDs nachvollziehbar. A1–A7 und B1–B3 sind durch bestandene Gegenproben oder gleichwertige Modulprüfungen belegt.
  - Prüfung: critical · Die Review nennt die konkreten Nachweise beider Seiten. Ein roter Befund bleibt ein Blocker. · manual
- [ ] Jede Konfliktdatei ist einem Integrationsauftrag oder einer geprüften mechanischen Auflösung zugeordnet.
  - Prüfung: critical · Beschreiber und Typen, Host, Renderer, App und Tests haben je einen verantwortlichen Arbeitsschritt. Keine Seite wird pauschal bevorzugt. · manual
- [ ] Ein separater Integrationszweig sowie die Reihenfolge der Arbeiten sind vereinbart. Es werden nur baubare Zwischenstände übergeben.
  - Prüfung: critical · Die Projektleitung dokumentiert Ausgangsstand und Rückweg. Keine Arbeitskopie mit offenen Konfliktmarkern wird zur automatischen Umsetzung freigegeben. · manual

## Comments

22.12.2026 · Der Nachweis zum Zusammenführen der 48 Konfliktdateien liegt vor. Der Ausgangsstand lässt sich über den ersten Elterncommit von 201fbb48b prüfen. Die persönliche Abnahme bleibt offen. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Prüfauftrag an eine Person. Der Abschluss verlangt den bezeichneten Stand und die dokumentierte Entscheidung.
