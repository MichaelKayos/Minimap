# 42: Editor-Wächter und automatisches Speichern mit Vitest prüfen

**What to build:** Die Rückfrage vor dem Verlassen ungespeicherter Dateien (`stores/editing.ts`, Wächter in `stores/terminals.ts`) und der Schalter „Automatisch speichern“ (`src/main/auto-save.ts`) haben Unit-Tests; die E2E-Fälle dazu sind entfernt oder gehen im Bearbeiten-Smoke auf.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] `src/renderer/src/stores/editing.test.ts` (neu, Fake-`EditGuard`s): Abbrechen lässt alles (4398), Verwerfen schreibt nicht, Speichern ruft `guard.save()`; mit „Automatisch speichern“ wird ohne Frage gespeichert (4775); scheitert das, wird doch gefragt (4804).
- [ ] `src/renderer/src/stores/terminals.test.ts`: Der Wächter `leaving` fragt mit Änderungen im Editor bei anderer Datei (4433), bei Strg+P und Session-Wechsel (4454), beim Schließen einer Hälfte und bei „Neue Session“ (4493); ohne Änderungen nie.
- [ ] `src/main/auto-save.test.ts` (neu, Temp-Ordner, `vi.mock('electron')`): Der Schalter liest und schreibt `settings.json`, behält andere Einträge und meldet die Änderung (4745).
- [ ] E2E: 4433, 4454, 4493, 4745, 4775, 4804 entfernt; 4398 geht im Bearbeiten-Smoke auf (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. 4804 läuft heute unter Windows nicht (übersprungen); als Unit-Test läuft es überall. Überschneidet sich womöglich mit den Tickets aus 17 (CRAP-Befunde in `stores/editing.ts`); wer zuerst umsetzt, hakt beim anderen ab.
