---
stage: verify
---

# 62: Import-Dialog im Feature Backlog

**What to build:** „Anforderungen importieren …“ im Menü der Kopfzeile des Feature Backlogs öffnet den abgenommenen Dialog aus 61, merkt die Zuordnung lokal je Ordner und schreibt über 60 ([Spec](../specs/anforderungen-importieren.md), Entscheidungen 11, 12).

**Type:** task

**Blocked by:** 60, 61

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Eintrag steht im Menü der Kopfzeile des Feature Backlogs und in der Suche als Aktion; die Quelle wird mit dem Ordnerdialog des Systems gewählt.
  - Prüfung: standard · Komponententest und Live-Prüfung · manual
  - Beleg: test · FeatureList.test.ts (Menü ⋯), AppSearch.sources.test.ts (Aktion), E2E anforderungen-importieren · ff7d7d2fc
- [x] Der Dialog entspricht dem Clickdummy aus 61; Vorschau vor dem Schreiben, „Importieren“ erst danach aktiv.
  - Prüfung: review · Live-Prüfung mit der Fixture · manual
  - Beleg: screenshot · ![Vorschau](../prototype/anforderungen-importieren/shots/live-vorschau-1280.png) · ff7d7d2fc
- [x] Felder und Zuordnungen werden lokal je Ordner gemerkt und beim nächsten Öffnen vorbelegt, nicht in `.minimap/workflow.json`.
  - Prüfung: standard · Unit-Test der Einstellung · manual
  - Beleg: test · requirements-import.node.test.ts (gemerkte Zuordnung), tests/unit/shared/settings.test.ts · ff7d7d2fc
- [x] Nach dem Import zeigt das Feature Backlog die neuen Epics und Features ohne Neuladen; bei 700 Dateien bleibt die Oberfläche bedienbar und zeigt den Fortschritt als Wort.
  - Prüfung: standard · Live-Prüfung mit erzeugter Quelle · manual
  - Beleg: test · E2E jobs/07-backlog-steuern/anforderungen-importieren (Backlog ohne Neuladen); import-planner.load.test.ts (Worker, 5000 Dateien, Hauptprozess höchstens 18 ms am Stück) · ff7d7d2fc
- [x] Eine E2E-Journey importiert die Fixture und öffnet ein Board mit den Tickets.
  - Prüfung: standard · E2E grün in der CI · manual
  - Beleg: befehl · CI grün, E2E (Linux) mit jobs/07-backlog-steuern/anforderungen-importieren, Lauf 50436480510 · ff7d7d2fc

## Comments

- 19.12.2026: gebaut in Welle 3 (71033cd0a … 5f6e6e8cb), Review-Funde behoben; Clickdummy-Entwürfe nach src/ übernommen. Prüfung: `npm run check:fast` (nur bekannte Last-Flakes und EPERM in extension-trust), `npm run quality:change` Exit 0, CI grün in PR #122 (Lauf 50436480510, ff7d7d2fc). Von Hand prüfen: Import eines echten Vaults im Dialog, Teil-Import und erneuter Import.
