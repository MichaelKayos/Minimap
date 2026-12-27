---
stage: verify
---
# 89: Unter Windows meldet der Wächter `EPERM … lstat` beim Löschen als Fehler

**What to build:** Unter Windows protokolliert der Dateiwächter `Beobachten von …\.scratch: EPERM: operation not permitted, lstat '…\.scratch\…\issues\01…'` und `Beobachten der Umgebung …` als Fehler, wenn ein Fall Tickets unter `.scratch` löscht oder ersetzt. Die Prüfung unerwarteter Fehler (testarchitektur/75) lässt dann einen sonst grünen Fall scheitern.

**Type:** bug

**Status:** needs-triage

## Was passiert

- [Flake-Lauf 50567717335](https://github.com/MichaelKayos/Minimap/actions/runs/50567717335) auf `main`, „Flakes (windows)“, Durchgang 2 von 3: `jobs/07-backlog-steuern/backlog-ueberblicken.e2e.mjs` › „Die Tickets aus .scratch stehen in ihren Spalten, und „Nur offene“ …“ mit beiden Zeilen; die anderen Durchgänge grün.
- [Lauf 50573270538](https://github.com/MichaelKayos/Minimap/actions/runs/50573270538) (von Hand, `systeme=alle`, Zweig von PR #265), „Windows / Electron (2/3)“: `jobs/07-backlog-steuern/kosten-ueberblicken.e2e.mjs:89:5` › „Die Kosten des Ordners stehen nach Feature und Session da …“, dieselben Zeilen für `.scratch\beta-aendern\issues\01…`.

Verdacht: Unter Windows bleibt eine Datei, die gelöscht wird, solange noch ein Griff offen ist, kurz im Zustand „Löschen ausstehend“; `lstat` antwortet dann mit `EPERM` statt `ENOENT`. chokidar meldet das als `error`, `src/main/adapters/chokidar/file-watcher.ts` reicht es als `{ kind: 'error' }` weiter, und `watch-folder.ts` sowie `environment-watch.ts` schreiben es als Fehler ins Protokoll. Der Wächter hängt sich danach neu an; verloren geht also nichts.

## Was passieren sollte

Ein `EPERM` von `lstat` auf einem Pfad unter der beobachteten Wurzel unter Windows gilt wie ein verschwundener Eintrag: neu prüfen (`touched` oder `rescan`), höchstens `info` im Protokoll. Andere Fehler des Wächters bleiben Fehler.

## Abnahmekriterien

- [x] Ein Unit-Test am Adapter zeigt: Ein `EPERM` mit `syscall: 'lstat'` unter Windows wird zu `rescan` (oder `touched`), nicht zu `error`; ein anderer Fehler bleibt `error`.
  - Prüfung: standard · Unit-Test `tests/unit/main/adapters/chokidar/` · manual
- [x] Unter Windows laufen `backlog-ueberblicken` und `kosten-ueberblicken` im Flake-Lauf ohne diese Zeilen.
  - Prüfung: critical · Link auf den Flake-Lauf unter `## Comments` · manual
- [x] Keine neue Ausnahme in der Fehlerprüfung, keine Quarantäne.
  - Prüfung: standard · Diff von `tests/e2e` · manual

## Comments

- 2026-12-20: Umgesetzt: `chokidarFileWatcher` nimmt `platform` (Vorgabe `process.platform`); ein Fehler mit `code: 'EPERM'` und `syscall: 'lstat'` unter `win32` meldet kein `error` mehr, der Wächter hängt wie bei jedem Fehler nach `checkMs` neu an und meldet `rescan`. Zwei Fälle in `tests/unit/main/adapters/chokidar/file-watcher-timers.test.ts` (vorher rot: `error` statt nur `ready`). Lokal unter Windows `backlog-ueberblicken` und `kosten-ueberblicken` dreimal grün, ohne `EPERM`; der Fehler zeigte sich lokal aber auch vorher nicht, darum bleibt das zweite Kriterium offen bis zum Flake-Lauf.
- 2026-12-20: [Flake-Lauf 50576977092](https://github.com/MichaelKayos/Minimap/actions/runs/50576977092) (Zweig von PR #265, `6b39ee284`, je drei Durchgänge): unter Windows `backlog-ueberblicken` und `kosten-ueberblicken` in allen Durchgängen grün, kein `EPERM … lstat` im Protokoll. Alle Kriterien erfüllt, in die Prüfspalte.
