# 90: „ConPTY-Helfer: verschluckte Fehler: socket“ lässt „Wenn das Anhängen scheitert“ wackeln

**What to build:** Unter Windows protokolliert der ConPTY-Helfer `verschluckte Fehler: socket 1` als Fehler, und die Prüfung unerwarteter Fehler (testarchitektur/75) lässt einen Fall von Job 03 scheitern. Geschwister von [85](85-conpty-helfer-verschluckt-resize-fehler.md) (dort `resize`).

**Type:** bug

**Status:** needs-triage

## Was passiert

- [Flake-Lauf 50576977092](https://github.com/MichaelKayos/Minimap/actions/runs/50576977092) (Zweig von PR #265, `6b39ee284`, je drei Durchgänge), „Flakes (windows)“, einer von drei Durchgängen: `jobs/03-mit-einer-session-arbeiten/wenn-das-anhaengen-scheitert.e2e.mjs:27:5` › „Kachel und Vollbild nennen den Grund; „Erneut versuchen“ hängt neu an“, Fehler `[main] ConPTY-Helfer: verschluckte Fehler: socket 1`. Die anderen Durchgänge grün, unter Linux und macOS grün.
- Der Text kommt aus `src/main/adapters/node-pty/win32/pty.ts`.

## Was passieren sollte

Ein Fehler am Socket einer ConPTY, deren Anhängen der Fall absichtlich scheitern lässt oder die gerade neu angebunden wird, ist kein Fehler im Protokoll. Ein echter Fehler des Helfers bleibt ein Fehler.

## Abnahmekriterien

- [ ] Ein Unit-Test am Adapter `node-pty/win32` reproduziert den Socket-Fehler beim gescheiterten oder erneuten Anhängen und läuft nach der Änderung grün.
- [ ] `wenn-das-anhaengen-scheitert.e2e.mjs` läuft im Flake-Lauf unter Windows in allen Durchgängen grün.
- [ ] Keine neue Ausnahme in der Fehlerprüfung, keine Quarantäne.

## Comments
- 2026-12-23: Derselbe Text auch in `shell-uebersteht-das-neuladen.e2e.mjs` (E2E-Nachtlauf 51275308653, Issue #127). Dort schickte das Aufräumen `^C` und `exit` an eine Shell, die noch startete; lokal nachgestellt mit „Terminal-Start gescheitert: Code -1073741510“. Der Socket-Fehler selbst trat lokal nicht auf; wahrscheinlich traf `exit` die schon beendete Shell. Die Journey wartet jetzt auf die neue Shell (testarchitektur/98). Der Fall in Job 03 bleibt offen.
