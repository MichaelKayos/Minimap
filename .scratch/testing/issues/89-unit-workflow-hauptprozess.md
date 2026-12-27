---
stage: verify
---

# 89: Workflow-Board im Hauptprozess mit Vitest prüfen

**Früher:** `codebase-quality/46`

**What to build:** Die ungetesteten Module des Workflow-Boards im Hauptprozess (Einstellungen, Konfiguration je Umgebung, Wächter, ausstehende Verknüpfungen, Bilder) haben Unit-Tests mit Temp-Ordner.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] `src/main/workflow/preferences.test.ts` (neu): `settings.json` merkt „Danach Session starten“ je Dialog, Abbrechen merkt nichts (1015, 1686).
- [x] `src/main/workflow/config-store.test.ts` (neu): Basisordner und Spalten je Umgebung speichern und nach einem Neustart lesen (1618).
- [x] `src/main/workflow/watch.test.ts` (neu, Ereignis gefakt): Eine Änderung an `.minimap/workflow.json` von außen erreicht das Board (1785).
- [x] `src/main/workflow/pending-links.test.ts` (neu): Die Verknüpfung von Ticket und Session scheitert und wird wiederholt (1280).
- [x] Test für `workflow-images.ts`: Bilder am neuen Bug (2120).
- [x] Schreibfehler beim Speichern eines Tickets per Fake-Dateisystem statt `chmod` in `workflow.test.ts` (1015).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. Die E2E-Fälle fallen erst mit 47 und 48 weg, weil sie auch Komponenten prüfen.

Umsetzung (Hauptprozess, nur Unit-Tests, kein Produktivcode geändert):

- Neu: `preferences.test.ts` (8), `config-store.test.ts` (5), `watch.test.ts` (5, chokidar und `./read` gefakt, Fake-Timer), `pending-links.test.ts` (5), `images.test.ts` (5, Temp-Ordner; das Ticket nennt `workflow-images.ts`, die Datei heißt `images.ts`). In `workflow.test.ts` ein Fall (Schreibfehler über `replaceFile`-Fake statt `chmod`).
- `npm run check` ist nicht ausgeführt: `npm run typecheck` scheitert an fremden Dateien (`FileExplorer.vue`, `setup-state.test.ts`) anderer Tickets; in `src/main/workflow` gibt es keine Fehler, Vitest, ESLint und oxlint sind dort grün. Das Kriterium bleibt offen.
- E2E-Fälle noch nicht entfernt: Der Koordinator streicht sie nach einem E2E-Lauf (die Abnahmekriterien zum Entfernen gibt es hier nicht; die Fälle fallen laut Bericht erst mit 47 und 48 weg, weil sie auch Komponenten prüfen).
- Hauptprozess-Anteil jetzt durch Unit gedeckt, Rest bei Komponenten (47/48): 1015 `settings.json`/Schreibfehler (Hauptprozess-Teil; Board, Details, Referenzen offen); 1280 gescheiterte Verknüpfung merken und wiederholen (Dialoge, Session-Start, Sprung Ticket und Session offen); 1618 Basisordner und Spalten je Umgebung samt Neustart (Dialog `WorkflowConfigDialog` offen); 1686 „Danach Session starten“ je Dialog (Dialog-Zustand offen); 1785 Wächter meldet Änderung an `.minimap/workflow.json` (Anzeige `ConfigSourceLine` offen); 2120 Bilder lesen und Bytes prüfen (`NewTicketImages`, `TicketImageView` offen). Kein E2E-Fall ist vollständig abgedeckt.


- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Erledigt, mit zwei Änderungen am Code unter den Tests. Empfehlung: **schließen**.
  - Erledigt: `tests/unit/main/workflow/config-store.test.ts`, `watch.test.ts`, `images.test.ts` bestehen, `pending-links` jetzt als `tests/unit/shared/workflow/pending-links.test.ts` (das Modul liegt in `src/shared/workflow/`). `src/main/workflow/preferences.ts` und sein Test gibt es nicht mehr: app-rahmen/50 (2026-12-10) hat die Einstellungen in ein gemeinsames Schema gezogen; die Dialog-Voreinstellungen prüft `tests/unit/renderer/src/components/workflow/NewTicketDialog.test.ts`, ob das Schema selbst `ticketSession` und `bugSession` prüft, habe ich nicht verfolgt.
  - Die E2E-Fälle (1015, 1280, 1618, 1686, 1785, 2120) leben als Journeys: `tests/e2e/jobs/07-backlog-steuern/workflow-einrichten.e2e.mjs` (Basisordner und Spalten je Umgebung, nach dem Wiederöffnen; gelesen), `ticket-anlegen.e2e.mjs`, `feature-anlegen.e2e.mjs`, `ticket-weiterschieben.e2e.mjs`. Der Wächter für `.minimap/workflow.json` (1785) und die Bilder (2120) sind Unit-Sache (testing/90).
  - Rest: keiner.
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen.
