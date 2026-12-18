# 10: fallow berichtend einführen

**Früher:** `codebase-quality/03`

**What to build:** fallow prüft toten Code, Duplikate und Komplexität über `npm run quality`, lokal und in CI, zunächst nur berichtend; der erste Bericht liegt unter `research/fallow/`.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] `fallow` ist als `devDependency` exakt gepinnt (ohne `^`) installiert; kein neuer Eintrag in `allowScripts` ohne Begründung.
- [x] Eine fallow-Konfiguration im Repo kennt die Einstiegspunkte von Main, Preload und Renderer, die Vue-Dateien, Tests, Skripte und die E2E-Konfigurationen.
- [x] `npm run quality` führt alle Analysen aus: ungenutzte Dateien, Exporte, Typen und Abhängigkeiten, Duplikate, Komplexität/Health.
- [x] `npm run check` und `checks.yml` (eigener Schritt) führen `quality` aus, ohne bei Befunden abzubrechen.
- [x] Läuft unter Windows und macOS (lokal oder in CI geprüft).
- [x] Der erste vollständige Bericht liegt unter `.scratch/quality/research/fallow/` als Grundlage für Ticket 05.

## Comments

Entscheidungen dazu stehen in `../spec.md` („Umfang“, „Einführung“, „Grenzen“). Blockierend wird fallow erst in Ticket 06.

### Umsetzung

Gebaut von einem Subagenten (Sonnet), unabhängig geprüft von einem zweiten (Opus), danach hier nachgebessert.

- `fallow` 3.54.0 exakt gepinnt; die Plattformpakete (`@fallow-cli/*`, darunter darwin-arm64/x64 und win32-x64) stehen in der Lock-Datei, keine Install-Skripte. Telemetrie ist aus (Standard), nichts schaltet sie ein.
- `.fallowrc.jsonc`: Einstiege, die fallow nicht selbst erkennt (Preload, Renderer-`main.ts` hinter `index.html`, Skripte, E2E-Läufer/-Specs/-Builds, die als Kindprozess gestarteten Fake-CLIs). Vor der Konfiguration meldete fallow 96 „ungenutzte“ Dateien, danach 0. Fünf Pakete stehen in `ignoreDependencies`, weil wdio und eslint-plugin-import sie nur über einen Namen laden. Ausgabeordner schließt fallow über `.gitignore` aus. `scripts/scratch-migration/areas.mjs` ist bewusst kein Einstieg (Bibliothek). Schwellen auf fallow-Standard, keine Baseline.
- `scripts/quality.mjs` macht fallow berichtend: Exit 1 (Befunde) wird 0, Exit 2 (Konfigurations- oder CLI-Fehler) bleibt. Vorher prüft es mit `fallow --version`, ob das Binärpaket da ist und die Signatur stimmt; der npm-Starter von fallow endet in diesen Fällen sonst ebenfalls mit 1 und würde als Befund durchgehen (Befund aus dem Review). Geprüft: normaler Lauf 0, fehlendes Binärpaket 2, kaputte JSONC 2, unbekannter Schlüssel 2, unbekannte Option 2.
- `npm run check` endet mit `npm run quality`; `checks.yml` hat einen eigenen Schritt nach `npm test`, Job-Name und Kopfkommentar nennen fallow.
- README (de/en) und `docs/electron-testing.md` nennen oxlint und fallow bei `npm run check` und CI.
- Bericht: `../research/fallow/bericht-2026-12-07.md` (+ `.json`): 188 Befunde zu totem Code (49 Exporte, 108 Typ-Exporte, 4 Store-Mitglieder, 15 doppelte Exporte, 12 gebündelte devDependencies), 53 Klon-Gruppen (1,9 % der Zeilen), 227 Funktionen über den Komplexitätsschwellen, Wartbarkeit 89,6. Der Review hat 18 Befunde zu totem Code stichprobenartig nachgeprüft: alle echt. Die 12 „devDependencies in Produktion“ sind Absicht (Vite bündelt die Oberfläche) und gehören in Ticket 05.
- `npm run quality` braucht lokal etwa 3 s.
- Schönheitsfehler: fallow schreibt am Ende „Failed: dead-code …“; das Skript hängt darum einen Hinweis an, dass der Lauf nur berichtet.
- CI („Prüfungen“, Push-Lauf für `bb722eb`) unter macOS und Windows grün; `npm run quality` lief unter macOS mit denselben Zahlen wie lokal (227 über Schwelle, Wartbarkeit 89,6). macOS nur in CI geprüft, nicht lokal.
- Nicht geprüft: ob das Rust-Binary selbst Netzwerkaufrufe macht.

### Review (2026-12-07)

Unabhängig geprüft (Subagent, Opus), jedes Kriterium nachgestellt: Pin und Plattformpakete, 181 Einstiege und alle 69 `.vue`-Dateien erkannt, kein versionierter Code außerhalb der Analyse, jeder eigene Einstieg wird wirklich ausgeführt, Exit 0 bei Befunden und 2 bei kaputter JSONC, unbekanntem Schlüssel, fehlender Konfiguration und unbekannter Option, `npm run check` grün, Zahlen des Berichts stimmen mit einem frischen Lauf überein.

- Nachgebessert: Der Hinweis „nur berichtend“ geht jetzt auf stderr, damit `npm run --silent quality -- --format markdown > datei` sauber bleibt. In README und `docs/electron-testing.md` stehen die übersprungenen Tests nicht mehr „am Ende“ (danach kommt fallow).
- Kleine Abweichung im Bericht: 7 891 statt 7 892 Funktionen, 54 626 statt 54 643 Zeilen; der Bericht entstand vor der letzten Fassung von `scripts/quality.mjs`. Die Befundzahlen sind gleich.
- CI: macOS grün für `bb722eb`. Spätere Läufe brachen unter macOS ab, weil kein Runner den Job annahm („not acquired by Runner“); Windows war grün. Kein Fehler im Code.
- Nicht Teil des Tickets: README und `docs/electron-testing.md` sagen weiter „CI läuft nicht“, obwohl die Läufe auf diesem Branch laufen. Das gehört zu `infrastructure/03`.

