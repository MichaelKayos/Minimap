---
stage: verify
---

# 85: „ConPTY-Helfer: verschluckte Fehler: resize“ lässt „Shell übersteht das Neuladen“ scheitern

**What to build:** Unter Windows protokolliert der ConPTY-Helfer beim Neuladen einer Shell `verschluckte Fehler: resize 1` als Fehler; die Prüfung unerwarteter Fehler (testarchitektur/75) lässt `shell-uebersteht-das-neuladen.e2e.mjs` darum scheitern.

**Type:** bug

**Status:** needs-triage

## Was passiert

Unter Windows protokolliert der ConPTY-Helfer beim Neuladen einer Shell `verschluckte Fehler: resize 1` als Fehler; die Prüfung unerwarteter Fehler (testarchitektur/75) lässt `shell-uebersteht-das-neuladen.e2e.mjs` darum scheitern.

Nachtlauf vom 2026-12-19 (GitHub-Issue [#127](https://github.com/MichaelKayos/Minimap/issues/127)):

- [Lauf 50454544829](https://github.com/MichaelKayos/Minimap/actions/runs/50454544829), „Windows / Electron (3/3)“: `✘ 37 jobs/11-eine-shell-nutzen/shell-uebersteht-das-neuladen.e2e.mjs:44:5 › … Die benannte Shell läuft durch das Neuladen weiter, ohne Rückfrage und ohne Lücke in der Ausgabe`, Fehler `[main] ConPTY-Helfer: verschluckte Fehler: resize 1`; einzeln mit Trace wiederholt ebenfalls rot.
- Der Text kommt aus dem Helfer (`src/main/adapters/node-pty/win32/host.ts`, `pty.ts`).

## Was passieren sollte

Ein `resize` auf eine ConPTY, die gerade neu angebunden wird, ist kein Fehler im Protokoll, oder der Helfer verschluckt ihn nicht, sondern das Neuladen ruft `resize` erst auf, wenn die Shell bereit ist. Ein echter Fehler des Helfers bleibt ein Fehler.

## Abnahmekriterien

- [x] Ein Test reproduziert den Fehler beim `resize` während des Neuladens und läuft nach der Änderung grün.
  - Prüfung: standard · Unit-Test am Adapter `node-pty/win32` · manual
- [x] `shell-uebersteht-das-neuladen.e2e.mjs` läuft unter Windows grün, ohne neue Ausnahme in der Fehlerprüfung.
  - Prüfung: critical · Link auf den grünen Lauf unter `## Comments` · manual

## Comments

- 2026-12-19: Umgesetzt in `src/main/adapters/node-pty/win32/host.ts`: Ein gescheitertes `resize` zählt nicht mehr als verschluckter Fehler. node-pty wirft es unter Windows nur für eine schon beendete ConPTY (`Cannot resize a pty that has already exited`), und dabei geht nichts verloren; verlorene `write`, `kill` und andere zählen weiter. Unit-Test in `host.test.ts` (30/30 grün). Der E2E-Lauf unter Windows steht aus (CI).
- 2026-12-20: CI grün in [PR #264, Lauf 50518762872](https://github.com/MichaelKayos/Minimap/actions/runs/50518762872); der Test steht jetzt in `socket-errors.test.ts` (max-lines von `host.test.ts`). Der E2E-Lauf unter Windows ist in der CI übersprungen worden; lokal unter Windows auf `5ff8708a3` gebaut: `shell-uebersteht-das-neuladen.e2e.mjs` grün (33,4 s), ohne Fehler in der Fehlerprüfung.
- 2026-12-20: In der CI unter Windows grün: Electron E2E von Hand auf `main` mit `systeme: alle`, [Lauf 50564005922](https://github.com/MichaelKayos/Minimap/actions/runs/50564005922), alle drei Teile von „Windows / Electron“ grün, darin `shell-uebersteht-das-neuladen.e2e.mjs`, ohne Fehler in der Fehlerprüfung.
- 2026-12-19, Windows, Gruppe fake, scheitert immer (5 von 5), [Lauf 50462009922, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922): Error: electron.launch: Process failed to launch! ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/127#issuecomment-7866756152))
- 2026-12-19, Ticket: `testarchitektur/85`. ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/127#issuecomment-7869237067))
- 2026-12-20, Windows, Gruppe fake, wackelt (4 von 5), [Lauf 50599901219, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50599901219): Error: Unerwartete Fehler im Protokoll (testarchitektur/75). Behebe sie, oder erwarte einen gewollten Fehler mit expectMainError/expectRendererError aus tests/e2e/support/logged-errors.mjs: ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/127#issuecomment-7886568602))
