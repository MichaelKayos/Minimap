---
stage: verify
---

# 64: Plattformfälle aus den Journeys in Unit-, Komponenten- und PTY-Tests

**Früher:** `technik/233`

**What to build:** Die Journeys unter `tests/e2e/jobs/` und `tests/e2e/eigenschaften/` haben keine Weichen nach dem System mehr (`isMac`, `isWindows`, `process.platform`). Was nur unter einem System gilt, prüft ein Unit-, Komponenten- oder PTY-Test, der im Job „Plattform“ (infrastructure/22) unter macOS und Windows läuft:

- Nur Windows: Kürzel aus dem Terminal, der Windows-Fall in „Session öffnen und tippen“ und in „Wenn das Anhängen scheitert“, Einfügen aus der Zwischenablage, die Beenden-Frage, das Quoting von Pfaden für die Shell.
- Nur macOS: WebGL in 20 Kacheln, F1 über das Menü, Cmd+C.
- Tastenbelegung je System (Cmd oder Strg): ein Unit-Test der Kürzeltabelle.
- ConPTY-Start (`real/start`) und die Pixelprüfungen der Browser-Ansicht bleiben in der Stufe `real` und laufen im nächtlichen Lauf unter Windows.

Blockiert durch: 41–60 auf `main` (Pull Request MichaelKayos/Minimap#architecture/39). Spec: `.scratch/infrastructure/specs/ci-plattformen.md` (Entscheidung infrastructure/01), ADR 0023.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Unter `tests/e2e/jobs/` und `tests/e2e/eigenschaften/` prüft kein Fall mehr das System; die Journeys laufen unter Linux ohne übersprungene Fälle.
- [x] Jeder entfernte Plattformfall hat einen Unit-, Komponenten- oder PTY-Test, der unter seinem System im Job „Plattform“ läuft; das Ticket nennt je Fall den neuen Test.
- [x] `docs/e2e-teststrategie.md` und `.claude/skills/testing/SKILL.md` sagen, wo Plattformverhalten geprüft wird.
- [x] Die Mindestzahlen in `tests/e2e/run.mjs` passen zu den Linux-Zahlen.

## Comments

### Umsetzung (Branch `feature/plattformfaelle`)

Die Journeys fragen das System nicht mehr ab; die ESLint-Regel `e2e/no-platform-checks` (`scripts/lib/eslint-e2e.mjs`, Tests `tests/lint/e2e-plattform.test.ts`) verbietet `isMac`, `isWindows`, `process.platform` und `platform` aus `node:os` unter `jobs/` und `eigenschaften/`. Was der Testtreiber je System wissen muss (Kürzeltaste, Kopieren im Terminal, F1 oder Menü, Beenden-Frage, Quoting, Installationsbefehl, Ordnerschlüssel), steht in `tests/e2e/support/system.mjs` und `support/folders.mjs`; so laufen dieselben Journeys nachts auch unter macOS und Windows.

Neuer Test je entferntem Fall (alle mit eingesetzter System-ID, laufen also im Plattform-Job unter macOS und Windows und unter Linux):

| Entfernter Fall | Test |
|---|---|
| Kürzel aus dem Terminal (Windows) | `tests/unit/renderer/src/components/terminal/TerminalPane.keys.test.ts` |
| Session öffnen und tippen, Windows-Fall (Strg+V, Umschalt+Enter, Rechtsklick, Mausmodus) | `tests/unit/renderer/src/components/terminal/TerminalPane.paste.test.ts` |
| Wenn das Anhängen scheitert, Windows-Fall (Helfer stürzt ab, jede Kachel hängt neu an) | `tests/unit/renderer/src/components/frame/EnvironmentTerminals.test.ts` |
| Aus der Zwischenablage einfügen (Bild als Alt+V, Dateien als Pfade) | `TerminalPane.paste.test.ts`, dazu `terminal/clipboard-paste.test.ts`, `terminal/terminal-keys.test.ts` |
| Beenden-Frage (Windows fragt auch bei ruhender Session mit offenem Terminal) | `tests/unit/main/quit/stop-from-window.test.ts`, Block „Beenden-Frage bei offenem Terminal je System“ |
| Quoting von Pfaden für die Shell | `tests/unit/renderer/src/terminal/shell-drop.test.ts`, `tests/unit/shared/terminal/shell-quote.test.ts` |
| Installationsbefehl für Claude Code | `tests/unit/main/adapters/platform/{win32,linux,darwin}.test.ts` |
| Ordnerschlüssel (Jobs 07, 08) | `tests/unit/shared/path-containment.test.ts`, `tests/unit/main/git/path-rules.test.ts`, `tests/unit/main/autopilot/watcher.test.ts` |
| Gesperrte Datei (Job 04) | `tests/unit/main/adapters/node-files/platform-reasons.test.ts` |
| Cmd oder Strg (Jobs 04, 10) | bestehend: `explorer-navigation.test.ts`, `FileExplorer.selection.test.ts`, `shared/commands.test.ts`, `commands.search-keys.test.ts`, `app-search-keys.test.ts` |
| Cmd+C und F1 über das Menü (macOS) | bestehend: `terminal-keys.test.ts` (kein Handler unter macOS, F1 zum Menü), `menu-template.test.ts` |
| WebGL in 20 Kacheln (macOS) | `terminal-look.test.ts` (Zeichner je System); der Fall „Zwanzig PTYs behalten dieselbe Spaltenzahl“ läuft jetzt auf allen Systemen |
| Höchstens zwei Anpassungen je Kachel (Windows) | `terminal-sizing.test.ts` |

`minimumPassed.fake` ist 130 (145 Fälle). Prüfung: npm run check 14043 Tests grün, zwei Zeitüberschreitungen unter Last (`tests/lint/reichweite-der-shells.test.ts`, `tests/unit/main/workflow/workflow.test.ts`, beide unberührt und einzeln grün); volle E2E parallel unter Windows grün (fake 145 / 0 übersprungen, real 31, sprache 2, englisch 1), quality:change ohne neuen Befund. Offen für die Prüfung: macOS lief lokal nicht (raster-zwanzig-kacheln mit WebGL, erstes-fenster ≥ 670); 63 verliert mit `kuerzel-aus-dem-terminal` seine Nachstellung; `dateien-loeschen` wackelte bei Writer 3 einmal unter Last (Mehrfachauswahl verloren), im vollen Lauf grün.
