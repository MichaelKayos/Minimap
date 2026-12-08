# 49: Sessions und Raster: Store und Hauptprozess mit Vitest prüfen

**What to build:** Was das Raster beim Teilen, Beenden, Umbenennen und bei Tastenbefehlen entscheidet, ist im Store oder im Hauptprozess mit Vitest geprüft; die zugehörigen E2E-Fälle sind entfernt oder gehen in Smoke-Fällen auf.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] `src/renderer/src/stores/terminals.test.ts` erweitert:
  - [ ] Zurück ins Raster verlässt beide Hälften, die Session bleibt angehängt (5656)
  - [ ] Drop einer Session, die außerhalb läuft, in eine Hälfte ergibt die Leseansicht (6133)
  - [ ] Kachelmenü „Umbenennen“ mit Sperrgrund (6682)
  - [ ] „In Session einfügen“ nur für die aktive Hälfte (5519)
  - [ ] Befehle aus „Gehe zu“ (Raster, Liste mit Fokus, Popup, Ordner, nächste Session) (5837)
  - [ ] der Hinweis nach dem Beenden bleibt unter der Maus länger als 5 s (3080)
- [ ] `src/renderer/src/split-view.test.ts`: Datei neben Datei (5769).
- [ ] `src/main/stop-from-window.test.ts` (neu, Fakes): gescheitertes Beenden als Hinweis statt Systemdialog (3061), Fortschritt und Ergebnis (3372).
- [ ] `src/shared/session.test.ts` (neu): `renameBlock` (6668).
- [ ] `src/main/adapters/claude-data/rename-session.test.ts` (neu): Umbenennen einer beendeten Session über das SDK in einem Temp-`CLAUDE_CONFIG_DIR` (6706); vorher geprüft, dass das ohne Netz und ohne `claude` läuft, sonst mit Fake-Store.
- [ ] `src/renderer/src/app/shortcut.test.ts` (neu): Kürzel in den Tooltips, de und en, je Plattform (5931).
- [ ] Kürzung des Model-Namens aus `SessionTile.vue` in eine Funktion gezogen und getestet (913).
- [ ] E2E: 3061, 5656, 5769, 5931, 6133, 6682, 6706 entfernt; 3080, 3372, 5519, 5837 gehen in Smoke-Fällen auf (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. 6133 ist der Fall hinter `sessions/41` (auf macOS wackelig, beobachtet noch mit WebdriverIO): Der Unit-Test klärt die Entscheidung im Store, nicht das echte Ziehen. Das bleibt in den Split-Smokes (5581, 6079); beim Entfernen von 6133 `sessions/41` kommentieren, nicht still schließen.
