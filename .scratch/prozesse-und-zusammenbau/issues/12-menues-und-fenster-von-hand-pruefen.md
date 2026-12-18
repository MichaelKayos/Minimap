# 12: Menüs und Fenster nach architecture/93 von Hand prüfen

**Früher:** `app-rahmen/47`

**What to build:** Die Teile, die mit architecture/93 aus Electron in Ports gewandert sind, an der echten App unter Windows und macOS prüfen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-human

Plan: [Politur](../../architecture/specs/politur.md), Stand nach Welle 2 (Entscheidung Q11). Unit-Tests prüfen die Menüs als Daten; an der echten App unter Windows und macOS hat das niemand geprüft.

## Abnahmekriterien

- [ ] Kontextmenü einer Session (Raster und Liste): jeder Eintrag tut, was er sagt; ein mit Esc oder Klick daneben geschlossenes Menü lässt nichts hängen, ein zweites öffnet sich sofort.
- [ ] Kontextmenü eines Eintrags im Explorer: dasselbe.
- [ ] ☰-Menü (Windows) bzw. Menüleiste (macOS): Einträge, Kürzel, Haken und ausgegraute Einträge stimmen, auch nach einem Sprachwechsel.
- [ ] Zoom vergrößern, verkleinern, zurücksetzen.
- [ ] Punkt im Dock (macOS) bzw. in der Taskleiste (Windows), wenn eine Session wartet.
- [ ] Fensterlage: Größe und Ort nach Neustart, auch auf einem zweiten Bildschirm.
- [ ] Diagnose starten und stoppen aus dem Menü.

## Comments

- 2026-12-10, angelegt nach Welle 2. Das Schließen ohne Wahl löst `popup` jetzt eine Runde später mit „keine Wahl“ auf; ein Klick, den Electron nach dem Schließen meldet, gewinnt (Unit-Test in `tests/unit/main/adapters/electron/menus.test.ts`). Ob Electron den Klick unter Windows und macOS wirklich in derselben Runde meldet, zeigt erst diese Prüfung.
