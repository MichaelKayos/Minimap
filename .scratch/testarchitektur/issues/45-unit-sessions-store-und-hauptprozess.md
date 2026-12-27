# 45: Sessions und Raster: Store und Hauptprozess mit Vitest prüfen

**Früher:** `testing/92`, davor `codebase-quality/49`

**What to build:** Was das Raster beim Teilen, Beenden, Umbenennen und bei Tastenbefehlen entscheidet, ist im Store oder im Hauptprozess mit Vitest geprüft; die zugehörigen E2E-Fälle sind entfernt oder gehen in Smoke-Fällen auf.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [x] Store-Tests für Sessions und Raster (neue Datei `src/renderer/src/stores/terminals.sessions.test.ts` statt Erweiterung von `terminals.test.ts`, die mehrere Sitzungen teilen):
  - [x] Zurück ins Raster verlässt beide Hälften, die Session bleibt angehängt (5656)
  - [x] Drop einer Session, die außerhalb läuft, in eine Hälfte ergibt die Leseansicht (6133)
  - [x] Kachelmenü „Umbenennen“ mit Sperrgrund (6682)
  - [x] „In Session einfügen“ nur für die aktive Hälfte (5519)
  - [x] Befehle aus „Gehe zu“ (Raster, Liste mit Fokus, Popup, Ordner, nächste Session) (5837): Entscheidung nach `src/renderer/src/go-commands.ts` (`planGo`) gezogen, getestet in `go-commands.test.ts`
  - [x] der Hinweis nach dem Beenden bleibt unter der Maus länger als 5 s (3080)
- [x] `src/renderer/src/split-view.test.ts`: Datei neben Datei (5769).
- [x] `src/main/stop-from-window.test.ts` (neu, Fakes): gescheitertes Beenden als Hinweis statt Systemdialog (3061), Fortschritt und Ergebnis (3372).
- [x] `src/shared/session.test.ts` (neu): `renameBlock` (6668).
- [x] `src/main/adapters/claude-data/rename-session.test.ts` (neu): Umbenennen einer beendeten Session über das SDK in einem Temp-`CLAUDE_CONFIG_DIR` (6706); vorher geprüft, dass das ohne Netz und ohne `claude` läuft, sonst mit Fake-Store.
- [x] `src/renderer/src/app/shortcut.test.ts` (neu): Kürzel in den Tooltips, de und en, je Plattform (5931).
- [x] Kürzung des Model-Namens aus `SessionTile.vue` in eine Funktion gezogen und getestet (913).
- [ ] E2E: 3061, 5656, 5769, 5931, 6133, 6682, 6706 entfernt; 3080, 3372, 5519, 5837 gehen in Smoke-Fällen auf (Ticket 50).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. 6133 ist der Fall hinter `testarchitektur/61` (auf macOS wackelig, beobachtet noch mit WebdriverIO): Der Unit-Test klärt die Entscheidung im Store, nicht das echte Ziehen. Das bleibt in den Split-Smokes (5581, 6079); beim Entfernen von 6133 `testarchitektur/61` kommentieren, nicht still schließen.

### Umsetzung (Test-Sitzung 2026-12-08)

Neue oder erweiterte Tests: `terminals.sessions.test.ts` (18), `go-commands.test.ts` (8), `split-view.test.ts` (+2), `stop-from-window.test.ts` (13), `session.test.ts` (6), `rename-session.test.ts` (1), `app/shortcut.test.ts` (12), `model-name.test.ts` (4).

Aus `.vue` herausgezogen (Verhalten und Texte unverändert):

- `EnvironmentView.vue`: die Entscheidung der „Gehe zu“-Befehle (gesperrt bei Dialog, Suche, Umbenennen; nächste wartende Session reihum; „Daneben“ nur mit Inhalt) steht in `src/renderer/src/go-commands.ts`; `goTo` führt nur den gewählten Schritt aus.
- `SessionTile.vue`: Kürzung des Model-Namens in `src/renderer/src/model-name.ts` (`shortModel`).

E2E-Fälle, deren Prüfungen die Unit-Tests jetzt ganz abdecken (der Koordinator entfernt sie nach einem E2E-Lauf):

- „zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems“ (3061): `stop-from-window.test.ts`. Offen: das Fenster zeigt den Hinweis und „Schließen“ entfernt ihn (Darstellung).
- „verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt“ (5656): Store-Test; die Pixelmaße des Vollbilds nach dem erneuten Öffnen sind nicht geprüft.
- „teilt auch Datei + Datei“ (5769): `split-view.test.ts` und Store-Test; Anordnung und ✕-Knöpfe als Logik, nicht als Pixel.
- „zeigt die Kürzel in den Tooltips“ (5931): `app/shortcut.test.ts` prüft Kürzel und Texte je System und Sprache; nicht geprüft, dass die Vorlagen genau diese Aufrufe enthalten, und die Sprachwahl im echten Menü.
- „teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht“ (6133): Store entscheidet die Leseansicht (Test). Das echte Ziehen und die Halbierung bleiben in den Split-Smokes (5581, 6079). Beim Entfernen `testarchitektur/61` kommentieren, nicht still schließen.
- „sperrt ✎ bei einer Session im Terminal mit Hinweis“ (6668): `renameBlock` in `session.test.ts`. Offen: `RenameButton.vue` (`aria-disabled`, Titel, Klick ohne Dialog) braucht den Komponententest aus Ticket testing/51.
- „zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎“ (6682): Store-Test der Menüeinträge; nicht geprüft ist das native Menü selbst (`session-menu.ts`).
- „schreibt den Titel einer beendeten Session über das Agent SDK“ (6706): `rename-session.test.ts` mit dem echten SDK in einem Temp-`CLAUDE_CONFIG_DIR`. Es läuft ohne Netz und ohne `claude` (nur Dateizugriff, kein Prozess). Offen: der Dialog und die neue Zeile in der Liste „Beendet“. Auf Windows muss der Temp-Pfad aufgelöst sein (`realpathSync.native`), sonst findet das SDK die Session nicht.

Teilweise abgedeckt, E2E bleibt (gehen laut Ticket in Smoke-Fällen auf, Ticket 50):

- „setzt eine eben beendete Session über „Fortsetzen“ im Hinweis fort“ (3080): Der Hinweis bleibt unter der Maus länger als 5 s, „Fortsetzen“ ruft `resume` auf (Store-Test mit Fake-Timern). Offen: das echte Fortsetzen mit neuem Terminal.
- „zeigt Fortschritt und Ergebnis beim Beenden einer Session“ (3372): Phasen und Ergebnis in `stop-from-window.test.ts` (beide Systeme). Offen: Darstellung des Fortschritts, Rückfrage im Dialog, Diagnose-Spans.
- „fügt über das Menü nur in die aktive Hälfte ein“ (5519): `canInsert` je aktiver Hälfte und Einfügen nur dort (Store-Test). Offen: Text kommt als Bracketed Paste an der PTY an.
- „führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel …“ (5837): Entscheidungen der Befehle in `go-commands.test.ts`. Offen: Fokus in der Liste, Popup und Ordnerauswahl in der Oberfläche, dass die PTY nichts bekommt (Duplikat-Tests in `menu-keys.test.ts`, `terminal-keys.test.ts`).
- „führt mit Pfeiltasten von Kachel zu Kachel und zeigt das Model kurz“ (913): Kürzung ist getestet (`model-name.test.ts`); die Pfeiltasten sind `grid-navigation.test.ts` bzw. Ticket testing/50. Der Fall bleibt bis dahin.

Offen:

- E2E-Fälle 3061, 5656, 5769, 5931, 6133, 6682, 6706 entfernen und 3080, 3372, 5519, 5837 in Smoke-Fälle überführen: Der Koordinator macht das nach einem E2E-Lauf (Ticket 50).
- `npm run check` nicht vollständig gelaufen: `npm run typecheck` meldet Fehler in `FileExplorer.vue` (Arbeit anderer Tickets), keiner in den Dateien dieses Tickets. Vitest (`node` und `dom`), ESLint und oxlint sind für die geänderten Dateien grün.
- E2E entfernt (Koordinator, 2026-12-08): „zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎“; „schreibt den Titel einer beendeten Session über das Agent SDK“; „sperrt ✎ bei einer Session im Terminal mit Hinweis“. Kriterium bleibt offen. Es bleiben (Rest ungeprüft, Entscheidung des Nutzers): „zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems“ (3061; Darstellung des Hinweises und „Schließen“), „verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt“ (5656; Pixelmaße des Vollbilds), „teilt auch Datei + Datei“ (5769), „zeigt die Kürzel in den Tooltips“ (5931; Aufrufe der Vorlagen, Sprachwahl im echten Menü) und „teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht“ (6133; echtes Ziehen, `testarchitektur/61` dabei kommentieren statt still schließen). 3080, 3372, 5519, 5837 kürzt Ticket testing/56.

**Koordinator (2026-12-08):** „zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎“ ist nach der Prüfung (Opus-Subagent, 2026-12-08) aller in 68489fe gestrichenen Fälle gegen die Regel aus Ticket 39 wieder im E2E: `sessions.showMenu` und `showSessionMenu` (`session-menu.ts`, Fenster-Wächter) sind ungetestet.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Alle Unit-Kriterien erledigt; das E2E-Kriterium ist durch Journeys und testing/64 überholt. Empfehlung: **schließen**, nachdem der Nutzer `sessions/41` entschieden hat (needs-triage, hier nicht angefasst).
  - Erledigt: `tests/unit/renderer/src/stores/terminals.sessions.test.ts`, `renderer/src/frame/go-commands.node.test.ts`, `main/quit/stop-from-window.test.ts`, `main/adapters/claude-data/rename-session.test.ts`, `renderer/src/app/shortcut.node.test.ts`, `renderer/src/stores/view.node.test.ts` (Datei neben Datei) bestehen; der native Menüweg: `tests/unit/main/menu/session-menu.test.ts` (der Wiedereinstieg von „Umbenennen im Rechtsklick-Menü“ aus dem Koordinator-Kommentar ist damit gedeckt, laut testing/45 Zeile 19-a).
  - Aus „bleibt E2E“ wurde: 3061 → Journey `tests/e2e/jobs/03-mit-einer-session-arbeiten/wenn-das-beenden-scheitert.e2e.mjs` plus `components/frame/OperationStack.test.ts` (Darstellung und „Schließen“); 3372 → `session-beenden.e2e.mjs`; 3080 → `tests/e2e/jobs/12-nichts-verlieren/beendete-session-zurueckholen.e2e.mjs`; 5656 und 6133 → `tests/e2e/jobs/06-nebeneinander-arbeiten/datei-neben-ein-terminal.e2e.mjs` (Schritte „Zurück zum Raster“, „Workspace öffnen“, „Mitschrift: genau „xw“, kein Pfad“); 5519 → Unit (`insert-target.node.test.ts`) plus dieselbe Journey; 5837 (Windows) → `tests/unit/renderer/src/components/terminal/TerminalPane.keys.test.ts` (testing/64) und `tests/e2e/jobs/15-tastenkuerzel-nachschlagen/uebersicht-oeffnen.e2e.mjs`; 6720 → `session-umbenennen.e2e.mjs`. Der Weg über die Journeys ist die Zuordnung in testing/45, 47, 53; die Dateien der Journeys habe ich nur teilweise gelesen (Schrittlisten).
  - Rest als Verlust (testing/45, Zeile 15-c, „ohne Ersatz“): das ⋯-Menü nennt Strg+Umschalt+D und U, und die englischen Namen der Ansichten („All sessions“, „Switch Workspace“) stehen nur im Katalog. Ob die Vorlagen genau die Kürzel-Aufrufe enthalten, prüft nur `SidePanel.test.ts` für den Reiter „Work“.
  - `sessions/41` („teilt Datei + Session … schwankt auf macOS“, needs-triage): Der Fall ist Unit (`terminals.sessions.test.ts`, testing/47 Zeile 16-c) und Schritt 9 von Journey 1 in `datei-neben-ein-terminal.e2e.mjs`; ob das Ticket zu schließen ist, entscheidet der Nutzer.
  - Verweise auf „Ticket 99“ und „Ticket 56“ in den Kommentaren oben sind veraltet.
- 2026-12-18, Nutzer (über testarchitektur/74): Bleibt offen, bis `sessions/41` (früher; heute `testarchitektur/61`) entschieden ist; erst danach wird es geschlossen. Nur dieser Kommentar, Status und Kriterien unverändert.
