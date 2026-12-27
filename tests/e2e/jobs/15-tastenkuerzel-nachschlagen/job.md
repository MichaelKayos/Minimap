# Job 15: Tastenkürzel nachschlagen

> Wenn ich nicht weiß, wie ich etwas mit der Tastatur erreiche, will ich die Kürzel dort nachsehen, wo ich gerade bin.

`describe` je Use Case: `Tastenkürzel nachschlagen › <Use Case>`. Bestand und Herkunft der Fälle: testing/59, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit ihren Sessions.

`ausgangslage.mjs` lässt auf Wunsch der Journey die beendete Session „Startseite entwerfen“ im Hintergrund laufen (`runInBackground`, vor `openProject()`), am nachgebauten `claude attach`, das jede Eingabe in seine Mitschrift schreibt. `afterEach` schreibt `agents.json` aus der Quelle zurück.

Ersatzteile: `claude attach` ist nachgebaut. Echt sind Fenster, Fokus, IPC, das Menü des Hauptprozesses und die Taste F1 im Fenster.

## 1. Die Übersicht öffnen, wo ich gerade bin

Datei: `uebersicht-oeffnen.e2e.mjs`

- **Auslöser:** `?` außerhalb von Eingaben; Cmd+/ (macOS) bzw. F1 (Windows, Linux), auch aus dem Terminal einer Session; „Hilfe → Tastenkürzel“ im Menü.
- **Ergebnis:** Der Dialog „Tastenkürzel“ nennt die Kürzel, die im Fenster gelten, und der Filter hat den Fokus; Esc leert den Filter, dann schließt es; das Kürzel schaltet die Übersicht um. Im Terminal bleibt `?` ein Zeichen für claude, und vom Kürzel kommt dort nichts an.
- **Grenzen:** Fenster und Fokus (Dialog mit `showModal()`), Menü des Hauptprozesses. Abzweig: PTY (Mitschrift von `attach`) und die echte Taste F1 durch xterm.js zum Menü.

Was darunter liegt: die Bereiche je Fensterart und System (`tests/unit/shared/key-overview.test.ts`, `tests/unit/renderer/src/App.test.ts`), Tasten im Dialog (`tests/unit/renderer/src/menus/key-overview-keys.node.test.ts`, `KeyOverviewDialog.test.ts`), kein Öffnen über einem anderen Dialog (`tests/unit/renderer/src/stores/dialogs.key-overview.node.test.ts`, `App.test.ts`), F1 aus dem Terminal zum Menü (`tests/unit/renderer/src/terminal/terminal-keys.node.test.ts`), der Eintrag im Menü (`tests/unit/main/adapters/electron/menu-template.test.ts`).

### Journey: Die Übersicht nennt die Kürzel im Raster, „Hilfe → Tastenkürzel“ öffnet und das Kürzel schließt sie

1. Umgebung Nordlicht öffnen → das Raster „Sessions“, keine Übersicht.
2. `?` → der Dialog „Tastenkürzel“, der Filter „Kürzel suchen“ hat den Fokus.
3. → die Bereiche „Allgemein“ und „Raster“.
4. `?` noch einmal → „?“ steht im Filter, die Übersicht bleibt offen.
5. Esc → der Filter ist leer, die Übersicht bleibt offen.
6. Esc → die Übersicht ist zu.
7. „Hilfe → Tastenkürzel“ im Menü → die Übersicht ist offen.
8. Cmd+/ bzw. F1 (der Eintrag im Menü) → die Übersicht ist zu.

### Journey (Abzweig): Aus dem Terminal schaltet das Kürzel die Übersicht um, `?` und alles Weitere bekommt claude

1. Umgebung Nordlicht öffnen, die Session läuft im Hintergrund, Kachel öffnen → das Terminal hat den Fokus, das erste Bild steht.
2. `?` → `?` kommt bei claude an, keine Übersicht.
3. Das Kürzel (`toggleKeyOverview`: F1, unter macOS der Eintrag im Menü für Cmd+/) → die Übersicht, der Filter hat den Fokus.
4. Das Kürzel noch einmal → die Übersicht ist zu, der Fokus wieder im Terminal.
5. `x` tippen → bei claude kam nach dem `?` nur das `x` an, nichts von F1.
