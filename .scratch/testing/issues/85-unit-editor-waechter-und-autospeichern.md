---
stage: verify
---

# 85: Editor-Wächter und automatisches Speichern mit Vitest prüfen

**Früher:** `codebase-quality/42`

**What to build:** Die Rückfrage vor dem Verlassen ungespeicherter Dateien (`stores/editing.ts`, Wächter in `stores/terminals.ts`) und der Schalter „Automatisch speichern“ (`src/main/auto-save.ts`) haben Unit-Tests; die E2E-Fälle dazu sind entfernt oder gehen im Bearbeiten-Smoke auf.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] `src/renderer/src/stores/editing.test.ts` (ergänzt, Fake-`EditGuard`s): Abbrechen lässt alles (4398), Verwerfen schreibt nicht, Speichern ruft `guard.save()`; mit „Automatisch speichern“ wird ohne Frage gespeichert (4775); scheitert das, wird doch gefragt (4804).
- [x] `src/renderer/src/stores/terminals.editing.test.ts` (neu statt `terminals.test.ts`, das mehrere Sitzungen teilen): Der Wächter `leaving` fragt mit Änderungen im Editor bei anderer Datei (4433), bei Strg+P und Session-Wechsel (4454), beim Schließen einer Hälfte und bei „Neue Session“ (4493); ohne Änderungen nie.
- [x] `src/main/auto-save.test.ts` (neu, Temp-Ordner, `vi.mock('electron')`): Der Schalter liest und schreibt `settings.json`, behält andere Einträge und meldet die Änderung (4745).
- [x] E2E: 4433, 4454, 4493, 4745, 4775, 4804 entfernt; 4398 geht im Bearbeiten-Smoke auf (Ticket testarchitektur/50).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. 4804 läuft heute unter Windows nicht (übersprungen); als Unit-Test läuft es überall. Überschneidet sich womöglich mit den Tickets aus 17 (CRAP-Befunde in `stores/editing.ts`); wer zuerst umsetzt, hakt beim anderen ab.

### Umsetzung

Tests: `editing.test.ts` (+13, Fake-`EditGuard`s), `terminals.editing.test.ts` (15, neu), `src/main/auto-save.test.ts` (7, neu). Keine Extraktion aus `.vue` nötig. `npm run check` nicht gelaufen; `typecheck` zeigt nur Fehler in fremden Dateien (`FileExplorer.vue`, `setup-state.test.ts`).

Von den Unit-Tests vollständig abgedeckte E2E-Fälle (Entfernen erledigt der Koordinator nach einem E2E-Lauf):

- „fragt auch bei einer anderen Datei, und ohne Änderungen nie“ (4433)
- „fragt bei Cmd+P und beim Session-Wechsel in der Leiste“ (4454)
- „fragt beim Schließen der Hälfte und bei „Neue Session““ (4493; das Menü-Klicken des Menüeintrags selbst ist Verdrahtung, hier über `startNewSession`/`openDialog`)
- „merkt sich den Schalter in den Einstellungen der App“ (4745)
- „speichert beim Verlassen sofort und fragt nicht“ (4775)
- „meldet ein gescheitertes Speichern und fragt dann beim Verlassen doch nach“ (4804; der Teil „Hinweis ‚Das Speichern ist fehlgeschlagen‘“ gehört zu `FilePreview` und bleibt ungeprüft)

Noch nicht ersetzt: „fragt bei Esc und lässt mit „Abbrechen“ alles, wie es war“ (4398). Der Store-Teil (Abbrechen, Verwerfen schreibt nicht, Speichern ruft `save()`, Esc im Dialog = `cancelId`) ist abgedeckt; Esc-Taste in der Datei und Dialog sichtbar gehen im Bearbeiten-Smoke (Ticket testarchitektur/50) auf.

Offene Kriterien: E2E-Fälle entfernen (Koordinator), `npm run check` (Typecheck derzeit durch fremde Dateien rot).

- E2E entfernt (Koordinator, 2026-12-08): „fragt auch bei einer anderen Datei, und ohne Änderungen nie“; „fragt bei Cmd+P und beim Session-Wechsel in der Leiste“; „fragt beim Schließen der Hälfte und bei „Neue Session““; „merkt sich den Schalter in den Einstellungen der App“; „speichert beim Verlassen sofort und fragt nicht“; „meldet ein gescheitertes Speichern und fragt dann beim Verlassen doch nach“. Das Kürzen von 4398 im Bearbeiten-Smoke ist Ticket 56.

**Koordinator (2026-12-08):** Das E2E-Kriterium ist für die entfernten Fälle abgehakt. Kürzen und Smoke-Fälle führt das Kriterium selbst an Ticket testarchitektur/50 weiter; dort stehen sie unter „Übrig gebliebene E2E-Fälle“.

**Koordinator (2026-12-08):** Dass der Schalter „Automatisch speichern“ aus dem Hauptprozess im Store ankommt (`editing.follow()`), prüft jetzt `stores/editing.follow.test.ts`.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Alle Kriterien sind erledigt. Empfehlung: **schließen**.
  - Erledigt: Die Unit-Tests stehen unter `tests/unit/renderer/src/stores/editing.node.test.ts`, `terminals.editing.test.ts`, `editing.follow.test.ts` (alle im Ordner `stores/`) vorhanden. `src/main/auto-save.ts` und sein Test gibt es nicht mehr: app-rahmen/50 (2026-12-10) hat die Schalter in ein Schema für Einstellungen gezogen; `tests/unit/main/settings/settings.test.ts` prüft `autoSave` dort (gelesen: ein ungültiger Wert fällt auf `false`). Dass der Schalter im Store ankommt, prüft `editing.follow.test.ts`. Die sechs entfernten E2E-Fälle (4433, 4454, 4493, 4745, 4775, 4804) fehlen in der Suite.
  - 4398 („Esc fragt, Abbrechen lässt alles“): Das Kriterium „geht im Bearbeiten-Smoke auf (Ticket 99)“ ist ohne testing/99 erfüllt. testing/46 (Zeile 11-e) hat den Fall zur Journey gemacht: `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/datei-aendern-und-speichern.e2e.mjs`, „Die Änderung steht nach „Speichern“ in der Datei, auch über die Rückfrage beim Verlassen“ (Schritte „Esc fragt nach den ungespeicherten Änderungen“, „„Speichern“ führt zurück ins Raster“, „Die Datei hat auch das „!““). Die Datei habe ich gelesen.
  - Rest: keiner. Hinweis „Das Speichern ist fehlgeschlagen“ (FilePreview): `tests/unit/renderer/src/components/preview/FilePreview.test.ts` prüft das Banner. Der Verweis „Ticket 56“ in den Kommentaren oben ist veraltet; testing/56 ist heute Job 13 (Änderungen nachvollziehen).
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen.
