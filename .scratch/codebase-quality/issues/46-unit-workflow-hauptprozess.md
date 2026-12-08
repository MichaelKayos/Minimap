# 46: Workflow-Board im Hauptprozess mit Vitest prüfen

**What to build:** Die ungetesteten Module des Workflow-Boards im Hauptprozess (Einstellungen, Konfiguration je Umgebung, Wächter, ausstehende Verknüpfungen, Bilder) haben Unit-Tests mit Temp-Ordner.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] `src/main/workflow/preferences.test.ts` (neu): `settings.json` merkt „Danach Session starten“ je Dialog, Abbrechen merkt nichts (1015, 1686).
- [ ] `src/main/workflow/config-store.test.ts` (neu): Basisordner und Spalten je Umgebung speichern und nach einem Neustart lesen (1618).
- [ ] `src/main/workflow/watch.test.ts` (neu, Ereignis gefakt): Eine Änderung an `.minimap/workflow.json` von außen erreicht das Board (1785).
- [ ] `src/main/workflow/pending-links.test.ts` (neu): Die Verknüpfung von Ticket und Session scheitert und wird wiederholt (1280).
- [ ] Test für `workflow-images.ts`: Bilder am neuen Bug (2120).
- [ ] Schreibfehler beim Speichern eines Tickets per Fake-Dateisystem statt `chmod` in `workflow.test.ts` (1015).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. Die E2E-Fälle fallen erst mit 47 und 48 weg, weil sie auch Komponenten prüfen.
