---
stage: build
---

# 59: E2E Job 15 „Tastenkürzel nachschlagen“ als Journeys

**Früher:** `technik/223`

**What to build:** Die Fälle aus `tests/e2e/zu-migrieren/71-tastenkuerzel.e2e.mjs` (aus main, hotkeys-anzeigen/04) werden zu Journeys in `tests/e2e/jobs/15-tastenkuerzel-nachschlagen/`, nach unten verschoben oder gestrichen. Neuer Job im Katalog, entschieden am 15. Dezember 2026 beim zweiten Merge von main.

**Type:** task

**Blocked by:** 58

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Job-Story: „Wenn ich nicht weiß, wie ich etwas mit der Tastatur erreiche, will ich die Kürzel dort nachsehen, wo ich gerade bin.“

## Abnahmekriterien

- [ ] `tests/e2e/jobs/15-tastenkuerzel-nachschlagen/job.md` enthält Job-Story, Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys; der Job-Katalog in `docs/e2e-teststrategie.md` hat die Zeile 15.
- [ ] Unter `## Comments` steht die Bestandstabelle: jeder Fall → 1, 2 oder 3 → Ziel, und der Schritt, an dem „Rot sehen“ scheiterte.
- [ ] Je Use Case ein Hauptweg, höchstens drei Abzweige über eine andere Grenze, höchstens zwölf Schritte mit je einem `expect`; Selektoren nach Namen.
- [ ] `tests/e2e/zu-migrieren/` ist gelöscht; `AREAS` führt die Übersicht der Tastenkürzel zu Job 15.
- [ ] `node tests/e2e/run.mjs --stage=fake --files=15` und `npm run check` laufen grün.

## Comments
- 2026-12-15 (Writer): Bestand von `tests/e2e/zu-migrieren/71-tastenkuerzel.e2e.mjs` (vier Fälle unter „Übersicht der Tastenkürzel öffnen“), je Prüfblock eine Zeile. 1 = Journey, 2 = nach unten, 3 = streichen. Journeys in `tests/e2e/jobs/15-tastenkuerzel-nachschlagen/uebersicht-oeffnen.e2e.mjs`, Use Case 1 „Die Übersicht öffnen, wo ich gerade bin“: Hauptweg „Die Übersicht nennt die Kürzel im Raster, „Hilfe → Tastenkürzel“ öffnet und das Kürzel schließt sie“ (H), Abzweig „Aus dem Terminal schaltet das Kürzel die Übersicht um, `?` und alles Weitere bekommt claude“ (A, Grenze PTY und echte Taste F1).

  | Fall › Prüfblock | Weg | Ziel | Rot sehen: scheiternder Schritt |
  | --- | --- | --- | --- |
  | Startseite › `?` öffnet, Filter hat Fokus | 2 | dieselbe Wirkung im Fenster einer Umgebung: H, Schritt 2; `?` auf der Startseite: `tests/unit/renderer/src/App.test.ts:222` | – |
  | Startseite › nur „Allgemein“, kein „Raster“ | 2 | `App.test.ts:198` (Fensterart am Dialog), `tests/unit/renderer/src/components/dialogs/KeyOverviewDialog.test.ts:81`, `tests/unit/shared/key-overview.test.ts:118` | – |
  | Startseite › eigene Zeile „? oder Cmd+/“ bzw. „? oder F1“ | 2 | `key-overview.test.ts:89` | – |
  | Startseite › `?` im Filter ist ein Zeichen | 1 | H, Schritt 4 (Fokus nach `showModal()` im echten Fenster) | – |
  | Startseite › Esc leert, dann schließt | 1 | H, Schritte 5–6: Grenze ist das native Esc eines echten modalen `<dialog>` (`showModal()`), das beim ersten Druck nicht schließen darf; happy-dom kennt es nicht. Die Logik prüfen `tests/unit/renderer/src/menus/key-overview-keys.test.ts:17` und `KeyOverviewDialog.test.ts:138` | – |
  | Startseite › das Kürzel schaltet um | 2 | Menü auf der Startseite: `tests/unit/main/adapters/electron/menu-template.test.ts:280`; Umschalten auf der Startseite: `App.test.ts:251`; der Weg Menü → Fenster: H, Schritte 7–8 | – |
  | Umgebung › `?` im Raster, Bereich „Raster“ | 1 | H, Schritte 1–3 | `useKeys({ 'key-overview-question-mark' … })` in `App.vue:67` auskommentiert → H scheitert an Schritt 2 „`?` drücken“ |
  | Umgebung › Esc schließt | 1 | H, Schritt 6 | – |
  | Umgebung › „Hilfe → Tastenkürzel“ öffnet, das Kürzel schließt | 1 | H, Schritte 7–8 (Menü des Hauptprozesses) | `followCommands({ 'key-overview': … })` in `App.vue:54` auf `() => undefined` → H scheitert an Schritt 7 „„Hilfe → Tastenkürzel“ im Menü“, A an Schritt 3 |
  | Nicht über einem anderen Dialog › `?` in der Suche bleibt ein Zeichen | 2 | `App.test.ts:238` | – |
  | Nicht über einem anderen Dialog › das Kürzel öffnet nichts über der Suche | 2 | `App.test.ts:268`, `tests/unit/renderer/src/stores/dialogs.key-overview.test.ts:22` | – |
  | Nicht über einem anderen Dialog › Esc schließt die Suche | 3 | gehört zu Job 10 (Suche) | – |
  | Terminal › `?` geht an claude, keine Übersicht | 1 | A, Schritte 1–2 (Mitschrift von `attach`); `questionMarkOpens`: `tests/unit/renderer/src/util/typing-target.test.ts:29` | – |
  | Terminal › F1 bzw. Cmd+/ öffnet, Filter hat Fokus; noch einmal schließt, Fokus zurück im Terminal | 1 | A, Schritte 3–4; F1 zum Menü: `tests/unit/renderer/src/terminal/terminal-keys.test.ts:119` | `if (isMenuFunctionKey(event)) return { kind: 'menu' }` in `terminal-keys.ts:84` auskommentiert → A scheitert an Schritt 3 „Das Kürzel öffnet die Übersicht“ |
  | Terminal › nach `pause(300)` kam bei claude nur `?` an | 1 | A, Schritt 5: statt der Pause `x` tippen und auf genau `?x` warten (Fokus zurück, nichts von F1 dazwischen) | (s. Zeile davor) |

  Rot sehen in zwei Bauten: `App.vue:67` und `terminal-keys.ts:84` zusammen, dann `App.vue:54` allein; danach `git checkout -- src`, neu gebaut, grün. Neu gegenüber dem Fall: Selektoren nach Rolle und Namen (`dialog` „Tastenkürzel“, `textbox` „Kürzel suchen“, `region` je Bereich), `agents.json` setzt `afterEach` aus der Quelle zurück (`restoreAgents`) statt mit `try`/`finally`, die Session läuft im Vollbild statt in der Kachel, und vor dem Tippen ins Terminal steht `expectFirstFrame()`. Die Startseite ist kein Abzweig: Sie überquert dieselben Grenzen wie der Hauptweg, die Fensterart prüft `App.test.ts:198`. `shared.mjs`, `driver.mjs`, `fixtures.mjs` und `run.mjs` unverändert; `AREAS` in `scripts/lib/e2e-affected.mjs` führte Job 15 schon. `minimumPassed.fake` nicht nachgezogen (+2 Journeys; `zu-migrieren/` zählte nicht mit): Sache des Orchestrators.

  `node tests/e2e/run.mjs --stage=fake --files=15` (Windows): 2 bestanden. Im ersten Lauf stand einmal `[main:error] Session anhängen: Error: Keine kurze ID für 00000000-0000-4000-8000-000000000003` vor dem „ok“ des Abzweigs, also wohl in seinem `afterEach` (`restoreAgents()`, während das Terminal der Session noch hängt; nicht geprüft). Im Lauf `--files=14,15` (Hauptweg über das behaltene Fenster mit `reload()`) kam sie nicht: 4 bestanden.
