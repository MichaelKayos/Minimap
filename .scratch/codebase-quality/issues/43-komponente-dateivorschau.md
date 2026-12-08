# 43: Dateivorschau und Editor als Komponente prüfen

**What to build:** `FilePreview.vue` hat Komponententests für Umschalter, Zeilennummern, Hinweise, Bearbeiten, Speichern und Nachladen; die E2E-Fälle dazu sind entfernt oder auf Layout und Zwischenablage gekürzt.

**Type:** task

**Blocked by:** 40

**Status:** needs-triage

## Abnahmekriterien

- [ ] `src/renderer/src/components/FilePreview.test.ts` (Renderer-Worker und `CanvasView` gestubbt) prüft:
  - [ ] Umschalter Quelltext/Gerendert, Kopfzeilenpfad, Esc emittiert `back` (3477)
  - [ ] Zeilennummern in Code und Text, keine in gerendertem Markdown (3964, ohne Layout)
  - [ ] Hinweise „gibt es nicht“, „Keine Vorschau“, „nur der Anfang“, „außerhalb des Ordners“ und der Knopf für das Standardprogramm (4086)
  - [ ] Tippen setzt `*`, Speichern ruft `api.preview.save` (4205)
  - [ ] gerendertes Markdown ohne Textfeld, der Entwurf bleibt beim Umschalten (4258)
  - [ ] kein Editor bei `kind: none` oder `truncated` (4284)
  - [ ] gescheitertes Speichern zeigt das Banner mit `role=alert`, `*` und Text bleiben (4313)
  - [ ] speichert nur in der aktiven Hälfte (4335)
  - [ ] stilles Nachladen behält die Auswahl (4597)
  - [ ] „Automatisch speichern“ nach der letzten Eingabe, mit Fake-Timern (4755)
  - [ ] Banner-Knöpfe „Meine Fassung behalten“ und „Neu laden“ (Rest von 4633)
- [ ] E2E: 4086, 4258, 4284, 4313, 4335, 4597, 4633, 4755 entfernt; 3477, 3964, 4205 auf Layout und Zwischenablage gekürzt (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. `FilePreview.vue` hat 761 Zeilen; das Mounten ist die größte Einzelinvestition (M), danach je Fall S. Zeigt der Spike in 40, dass `selectionStart` in der DOM-Umgebung nicht trägt, bleibt 4597 E2E. 4313 läuft heute unter Windows nicht (übersprungen).
