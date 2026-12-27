# 11: E2E unter Linux grün

**Früher:** `testing/06`, davor `technik/38`

**What to build:** Alle Stufen von `npm run test:e2e` laufen unter Linux grün, und die Fälle für Tasten und Zwischenablage, die heute nur unter Windows laufen, laufen auch unter Linux, wo Linux denselben Weg nimmt.

**Type:** task

**Status:** ready-for-agent

## Herkunft

Laut `../../workflow-board/issues/09-integrierte-abloeufe-pruefen.md` scheitern unter Linux in der Stufe `fake` drei Fälle, die auf `main` genauso scheitern:

- „zeigt die Farben aus claude attach …“ erwartet außerhalb von Windows die Schrift Menlo. Unter Linux nimmt die App die mitgelieferte Cascadia Mono (`src/renderer/src/terminal-look.ts`), der Fall prüft also das Falsche (`tests/e2e/minimap.e2e.mjs`, Zweig `else` nach `isWindows`).
- „zeigt das Terminal erst, wenn sein Bild steht …“. Unter Windows scheitert derselbe Fall an den Start-Schritten: [testarchitektur/62](62-e2e-terminal-bild-findet-start-schritte-nicht.md). Hat er unter Linux dieselbe Ursache, wird er dort behoben.
- „protokolliert Fehler der Oberfläche … (Feinschliff 19)“

Danach bricht der Gesamtlauf ab. Linux nutzt außerdem dieselbe Tastenbehandlung wie Windows (`terminal-keys.ts`, Bild mit Strg+V statt Alt+V), die Fälle dazu laufen aber nur mit `isWindows`.

## Abnahmekriterien

- [x] Der Farbfall erwartet unter Linux Cascadia Mono und ist grün
- [x] Die beiden anderen Fälle sind unter Linux grün; war ein Fehler in der App, steht er unter „Comments“ und hat einen Test
- [ ] Fälle für Tasten und Zwischenablage, die heute an `isWindows` hängen, laufen unter Linux mit, wo die App dort denselben Weg nimmt; Ausnahmen mit Grund unter „Comments“
- [ ] `npm run test:e2e` unter Linux: alle Stufen dreimal hintereinander grün, ohne bestehende Fälle für macOS und Windows zu ändern

## Comments

- 7. Dezember 2026, Stufe `fake` unter Linux (X11, GNOME): Ursache von fünf der sieben roten Fälle war `tests/fakes/platform.ts`, das außerhalb von Windows `darwin` meldete. Der Hauptprozess baute darum das Menü für macOS, die Oberfläche lief mit den Regeln für Linux. Jetzt meldet der Ersatz `linux`; Menü, Sprache, Kürzel in den Tooltips, Datei suchen (`Ctrl+P`) und „Im Dateimanager zeigen“ prüfen je System. Mit `linux` endet die App mit dem letzten Fenster wie unter Windows; der Fall „fragt beim Schließen des Fensters …“ nimmt dort den Weg von Windows.
- „zeigt das Terminal erst, wenn sein Bild steht …“ ist unter Linux grün. Kein Fehler der App: Der ChromeDriver schickt „ü“ je nach Tastaturbelegung als „[“, der Fall tippt dort ohne Umlaut. Ob das die Ursache von `testarchitektur/62` unter Windows ist, ist nicht geprüft.
- „merkt sich Größe und Lage des Fensters …“ (nicht in der Liste oben, aber unter Linux rot): GNOME schiebt das Fenster unter seine Leiste (y 30 → 64); die App merkt und setzt genau diese Lage. Der Fall vergleicht jetzt mit der Lage, die das Fenster wirklich hatte.
- „protokolliert Fehler der Oberfläche … (Feinschliff 19)“ ist unter Linux grün. Ursache: `core_pattern` gibt jeden Absturz an `systemd-coredump` weiter; der Renderer schreibt erst seinen Speicher in diese Pipe (Sekunden bis über eine Minute), erst danach meldet Electron `render-process-gone`. Auch ein kleines Electron-Programm ohne Minimap und ohne ChromeDriver zeigt das. Unter Linux beendet der Fall den Renderer darum mit `SIGKILL` (Grund `killed`, sofort); die App behandelt jedes Ende außer `clean-exit` gleich. Ein echter Absturz unter Linux zeigt „Neu laden“ also erst nach dem Core-Dump. Der Gesamtlauf `fake` braucht keinen Ausschluss mehr: 128 bestanden.
- Offen: Kriterium 3 (Fälle an `isWindows` für Tasten und Zwischenablage) und Kriterium 4 (alle Stufen dreimal, Stufe `real` nicht gelaufen).
- Review 8. Dezember 2026: Kriterium 3 weiter offen. In `tests/e2e/minimap.e2e.mjs` hängen die Fälle zu Strg+V (Text, Bild und Dateien), Rechtsklick-Einfügen und den Kürzeln im Vollbild-Terminal weiter an `isWindows ? test : test.skip`, obwohl Linux dieselbe Tastenbehandlung nimmt (`terminal-keys.ts`). Kriterium 4 (dreimal alle Stufen unter Linux) ist nicht belegt.
