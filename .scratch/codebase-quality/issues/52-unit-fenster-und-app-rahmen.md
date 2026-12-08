# 52: Fenster und App-Rahmen im Hauptprozess mit Vitest prüfen

**What to build:** Öffnen und Wechseln von Umgebungen, Fensterzustand, Fenstertitel, Rückfrage beim Schließen, Diagnose, Sprachwechsel und Menü haben Unit-Tests mit gefaktem Electron; die E2E-Fälle dazu sind entfernt oder im Ordner-Smoke aufgegangen.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Ein Fake für `BrowserWindow` und `WebContents` steht bereit (`tests/unit/fake-window.ts` aus Ticket 40, oder hier angelegt und dort übernommen).
- [ ] `src/main/open-environment.test.ts` (neu, `vi.mock('electron')`): Abbruch und Fehler lassen die Startseite offen (6957), Wechsel ohne Rückfrage schließt das alte Fenster (6974), Entfernen und Wiederherstellen (6985), gelöschter Ordner ohne Dialog (7006), Abbruch, Fehler und gleicher Ordner (7053), schnelle Doppelklicks öffnen ein Fenster (7097).
- [ ] `src/main/windows.test.ts` (neu): Die offene Umgebung kommt nach vorn (7077).
- [ ] `window-all-closed` und `activate` aus `src/main/app/compose.ts` herausgelöst und getestet (7124, heute nur unter macOS).
- [ ] `src/main/leave.test.ts` (neu): Nur das gefragte `webContents` antwortet, zerstörte oder abgestürzte Fenster gelten als frei (4552).
- [ ] `src/main/window-state-store.test.ts` (neu): Größe und Lage je Umgebung (3842).
- [ ] `src/main/attention-window.test.ts` (neu): Fenstertitel bei 0, 1, 2, 0 wartenden Sessions (3817).
- [ ] `src/main/diagnostics.test.ts` (neu): `operations.jsonl` mit Prozesswerten und Spans (3714).
- [ ] `src/main/language.test.ts`: Listener bekommen den Wechsel (3925); `menu-template.test.ts` prüft die Reihenfolge der Menüs auch auf Englisch (Stufe `englisch`).
- [ ] E2E: 3817, 3842, 6957, 7053, 7077, 7097, 7124 entfernt; 3714, 4552 gekürzt, 6974 im Ordner-Smoke aufgegangen (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine Komponententests; der Fenster-Fake ist klein und kann hier entstehen. Größter Zeitgewinn eines Bereichs (7077 und 7097 brauchen heute je etwa 20 s). Startseite und Sprache in der Oberfläche: Ticket 53. Das Herauslösen aus `compose.ts` ändert App-Code. 7124 läuft heute nie (übersprungen außer unter macOS); als Unit-Test läuft es überall.
