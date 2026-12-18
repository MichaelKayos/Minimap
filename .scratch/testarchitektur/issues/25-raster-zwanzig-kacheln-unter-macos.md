# 25: Raster mit zwanzig Kacheln wackelt unter macOS-CI

**Früher:** `testing/68`, davor `technik/238`

**What to build:** Die Eigenschaft `tests/e2e/eigenschaften/raster-zwanzig-kacheln.e2e.mjs` scheitert auf den macOS-Runnern von GitHub wiederholt: eine Kachel verliert ihren WebGL-Kontext, oder der Hauptprozess hängt bei zwanzig Sessions. Ursache finden (WebGL-Kontexte je Fenster, GPU des virtuellen Runners, Zeichner-Fallback nach ADR 0003) und die Fälle unter macOS wieder einschalten.

**Type:** bug

**Status:** needs-triage

Bezug: [docs/e2e-teststrategie.md](../../../docs/e2e-teststrategie.md) (Quarantäne), [233](../../testing/issues/64-plattformfaelle-aus-den-journeys.md) (lief lokal unter macOS nicht), `release-workflow/06` (blockierte die erste Beta).

## Fehlerbild

Alle Fehler am 2026-12-16, unter macOS (`macos-15`, arm64), Fake-Stufe in drei Teilen:

| Lauf | Job | Fall | Meldung |
| --- | --- | --- | --- |
| 49782938888 (Pakete, Beta), Versuch 2 | macOS / Electron (1/3) | `:180` Zwanzig PTYs behalten nach einer Größenänderung dieselbe Spaltenzahl | „Eine Kachel hat ihren WebGL-Kontext verloren.“ (36 bestanden, 1 rot) |
| 49782938888 (Pakete, Beta), Versuch 3 | macOS / Electron (1/3) | `:180` dieselbe | dieselbe (36 bestanden, 1 rot) |
| 49775653998 (Electron E2E, `codex/git-parity-wave-4`) | macOS / Electron (1/3) | `:135` Zwanzig Sessions: der Hauptprozess hängt nicht … | – |

Dazu einmal in einem PR-Lauf von PR #81 (System nicht mehr belegt), dort beim Neustart grün. Ein späterer macOS-Lauf von `codex/git-parity-wave-4` (49793659269) war grün: der Fehler kommt oft, nicht immer. Ein Flake-Lauf (`flakes.yml`) mit Ergebnis lag noch nicht vor.

## Abnahmekriterien

- [ ] Ursache benannt und behoben oder als Grenze des Runners belegt.
- [ ] `test.describe.fixme` der Datei entfernt; der Flake-Lauf ist unter macOS zweimal mit der Vorgabe 5 grün.

## Comments

- 2026-12-16, angelegt und die drei Fälle der Datei auf **allen** Systemen in `test.describe.fixme` (Quarantäne nach `docs/e2e-teststrategie.md`; die Regel `e2e/no-platform-checks` erlaubt keine Abfrage nur für macOS, Entscheidung des Nutzers). Solange prüft kein System die zwanzig Kacheln. Mindestzahl `fake: 130` bleibt erfüllt (145 Fälle, 3 übersprungen).

- 16.12.2026 · PR #84 aktiviert die drei Rasterfälle wieder. Die Kontextgrenze war im [macOS-Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/49769384321/job/153335913638) sichtbar. Der DOM-Zeichner mit Menlo und angepasster Vorschau zeigte [81 Spalten bei 1244 × 800 und gleiche PTY-Größen nach dem Verbreitern](https://github.com/MichaelKayos/Minimap/actions/runs/49785110022/job/153382960735). Siehe [ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md). Der gesonderte mehrfache Flake-Lauf bleibt offen.
