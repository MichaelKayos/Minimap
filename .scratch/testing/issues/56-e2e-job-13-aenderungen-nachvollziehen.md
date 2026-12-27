---
stage: build
---

# 56: E2E Job 13 „Änderungen nachvollziehen“ als Journeys

**Früher:** `technik/220`

**What to build:** Der Fall aus `tests/e2e/zu-migrieren/47-git-leiste.e2e.mjs` (aus main, git/06) wird zu Journeys in `tests/e2e/jobs/13-aenderungen-nachvollziehen/`, nach unten verschoben oder gestrichen. Neuer Job im Katalog, entschieden am 14. Dezember 2026 beim Merge von main.

**Type:** task

**Blocked by:** 54

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story: „Wenn Agenten etwas geändert haben, will ich sehen, was sich geändert hat und von wem, damit ich es prüfen kann.“

## Abnahmekriterien

- [x] `tests/e2e/jobs/13-aenderungen-nachvollziehen/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys; der Job-Katalog in `docs/e2e-teststrategie.md` hat die Zeile 13.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der Datei → 1, 2 oder 3 → Ziel.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`; Selektoren nach Namen.
- [x] Für jede Journey ist „Rot sehen“ gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] `tests/e2e/zu-migrieren/47-git-leiste.e2e.mjs` ist gelöscht; `AREAS` in `scripts/lib/e2e-affected.mjs` führt die Git-Leiste zum Job 13.
- [ ] `MINIMAP_E2E_GREP='Änderungen nachvollziehen' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments
- 2026-12-14 (Writer): Bestand von `tests/e2e/zu-migrieren/47-git-leiste.e2e.mjs` (ein Fall „öffnet die Git-Leiste über die Statusleiste, zeigt Verlauf, Details und Diff im Feld“), je Prüfblock eine Zeile. 1 = Journey, 2 = nach unten, 3 = streichen.

  | Prüfblock im Fall | Weg | Ziel | Rot sehen: scheiternder Schritt |
  | --- | --- | --- | --- |
  | Statusleiste nennt `main`, Leiste zu | 1 | `jobs/13-aenderungen-nachvollziehen/git-leiste-oeffnen.e2e.mjs`, Journey „Die Git-Leiste nennt die geänderte Datei, den Upstream und den Verlauf von main“, Schritt 1 | – |
  | Klick auf Branch und Zustand öffnet die Leiste, `aria-expanded` | 1 | dieselbe Journey, Schritt 2 | `@click="gitBar.toggle()"` in `EnvironmentStatusBar.vue` entfernt → scheitert an Schritt 2 „Branch und Zustand in der Statusleiste anklicken“ |
  | „Geändert“ nennt `notiz.md`, Kopf nennt `origin/main`, Verlauf hat zwei Commits | 1 | dieselbe Journey, Schritte 3–5 (git über IPC); die Darstellung prüft `tests/unit/renderer/src/components/git-bar/GitBar.test.ts:94` | (s. o.) |
  | Klick auf den Commit zeigt „Mit Legende.“ | 1 | `commit-pruefen.e2e.mjs`, Journey „Nachricht, Autor und Diff eines Commits stehen da, Esc und ✕ führen zur Ansicht davor“, Schritte 2–3, dazu Autor (Job-Story „von wem“) | – |
  | Klick auf die Datei zeigt den Diff, zwei Zeilen hinzugefügt, `alt` entfernt | 1 | dieselbe Journey, Schritte 4–5 (`git show` über IPC); Marken und Nummern prüft `GitDiffPane.test.ts:29` | – |
  | Esc schließt das Overlay | 1 | dieselbe Journey, Schritt 6 (Fenster und Fokus) | `closeOverlay` in `use-overlay-escape.ts` entfernt → scheitert an Schritt 6 „Esc“ |
  | Ein weiterer Klick zeigt den Diff wieder | 1 | `commit-pruefen.e2e.mjs`, Schritt 7 (Klick auf eine Datei ruft `showOverlay`: `GitBar.test.ts:122`) | – |
  | ✕ („Feld schließen“) schließt das Overlay | 1 | `commit-pruefen.e2e.mjs`, Schritt 8; die Logik prüfen `tests/unit/renderer/src/stores/view.overlay.test.ts:19` und `tests/unit/renderer/src/frame/main-view.overlay.test.ts:57`, den Klick auf den Knopf eines Overlays prüft kein Komponententest | – |
  | Branch-Menü liegt ganz im Fenster, schließt auf zweiten Klick | 1 | `git-leiste-oeffnen.e2e.mjs`, Hauptweg, Schritte 6–8 (Lage im echten Fenster, happy-dom misst nicht); gemessen mit `boundingBox()` am Menü „Branch-Menü“ statt `querySelector` | – |
  | Menü `git-bar-toggle` schließt die Leiste | 1 | `git-leiste-oeffnen.e2e.mjs`, Abzweig „Das Menü „Git-Leiste“ öffnet und schließt die Leiste“ (Menü des Hauptprozesses) | Befehl `git-bar-toggle` in `EnvironmentView.vue` auf `undefined` → scheitert an Schritt 2 „„Git-Leiste“ im Menü wählen“ |

  Use Cases in `job.md`: 1 „Sehen, was sich geändert hat“ (Hauptweg + 1 Abzweig), 2 „Einen Commit prüfen“ (Hauptweg). Neu gegenüber dem Fall: `afterEach` setzt `gitBar` in den Einstellungen zurück, weil die Leiste „offen“ je Ordner im geteilten Profil merkt; der Abzweig prüft in Schritt 1, dass die Leiste zu ist. `shared.mjs`, `driver.mjs`, `run.mjs` unverändert. `minimumPassed.fake` nicht nachgezogen (+3 Journeys; `zu-migrieren/` zählte nicht mit): Sache des Orchestrators. Nichts gestrichen: Die zwei Kandidaten (zweiter Klick, ✕) blieben als Schritte 7–8, weil kein Komponententest den Klick auf „Feld schließen“ eines Overlays deckt.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
