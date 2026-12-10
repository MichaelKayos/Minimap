---
stage: verify
---

# 42: Shell öffnen: „Neues Terminal“ startet eine Shell als Kachel

**What to build:** Der Knopf „Neues Terminal“ in der Karte „Neue Session“ öffnet eine Shell im Wurzelordner der Umgebung als Kachel im Raster, mit Fokus in der Shell und dem Zustand *offen* als Wort.

**Type:** task

**Blocked by:** 41, 35, app-rahmen/39

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidungen 2, 4, 5, 6, 8, 12, 13, 16.

## Entwurf

- Karte: `src/renderer/src/components/sessions/NewSessionCard.vue`, dritter Knopf in `.new-actions`, ohne `:disabled="!!startup.sessionBlock"`.
- Die Shell läuft wie die Terminals der Sessions über den PTY-Port (unter Windows im PTY-Helfer) und gehört dem Fenster-Bereich (`WindowScope`).
- Shell: Windows `pwsh`, wenn auf dem `PATH`, sonst `powershell`; Unix `$SHELL` als Login-Shell (`-l`). Umgebung bereinigt wie für `claude` (`terminal/06`), ohne Claude-Zusätze.
- Eine Shell ist keine `Session`: eigener Typ im Renderer-Store, damit Status-Zähler, Filter, Benachrichtigungen, Kosten und der Canvas sie nicht sehen.

## Abnahmekriterien

- [x] „Neues Terminal“ steht als ruhiger Knopf in der Karte und ist auch an, solange Claude Code nicht bereit oder nicht installiert ist.
- [x] Ein Klick öffnet eine Shell-Kachel im Raster (hinter den Sessions, nach Reihenfolge der Erstellung), so wie eine neue Session sich öffnet; die Schreibmarke steht sofort in der Shell, ohne Start-Schritte.
- [x] Die Shell startet im Wurzelordner der Umgebung mit der festen Shell je System als absolutem Pfad, mit den Rückfällen aus Entscheidung 5 (Test für die Wahl der Shell, auch `$SHELL` leer oder `/bin/false`).
- [x] Die Umgebung ist auf allen Systemen bereinigt wie in Entscheidung 13: ohne `ELECTRON_*`, `VSCODE_*`, `CLAUDECODE`, fremde Terminal-Kennungen; mit `TERM`, `COLORTERM` und Locale-Rückfall wie bei den Sessions (Test je System).
- [x] Die Ausgabe einer Shell unter Last (`yes`, große Datei ausgeben) lässt Fenster und andere Kacheln bedienbar; gemessen und im Ticket vermerkt, bei Bedarf mit Bestätigung der Ausgabe (100 000 / 5 000 Zeichen, siehe Research Nr. 5 und `terminal/21`).
- [ ] Mit 20 Kacheln, darunter Shells, bleibt macOS unter der Grenze der WebGL-Kontexte (E2E, ADR 0003).
- [x] Die Kachel zeigt den Zustand *offen* als Wort und keinen Ort; sie ist sichtbar als Terminal gekennzeichnet, nicht als Session.
- [x] Shells erscheinen in keinem Status-Zähler, Filter, keiner Benachrichtigung, keinen Kosten und nicht auf dem Canvas (Test).
- [x] Die Shell öffnet wie in Entscheidung 22: in einem neuen Feld neben dem aktiven, ein leeres aktives Feld füllt sie, ohne Anordnung im Vollbild. Sie steht in höchstens einem Feld.
- [x] Die Kopfzeile des Feldes zeigt Terminal-Zeichen, Titel, *offen* als Wort, Shell und Startordner (Entscheidung 21).
- [x] Das leere Feld bietet „Neues Terminal“.
- [x] Steht die Shell in einem Feld, trägt ihre Kachel „in der Anordnung“.
- [x] Texte auf Deutsch und Englisch („Neues Terminal“ / „New terminal“, „offen“ / „open“).
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell. `terminal/25` ist Voraussetzung, weil eine Shell mit Dev-Server sonst beim Schließen Waisen hinterlässt.
- 2026-12-10: `terminal/25` blockiert dieses Ticket nicht mehr, nur noch 43: Erst das Schließen braucht das Beenden des ganzen Baums.
- 2026-12-10, Triage: Gebaut auf PR 20 (Stand `1edd67c4`, mit 35 und app-rahmen/39) im Zweig `feature/terminal-42-shell-oeffnen`. Alle Kriterien sind hier baubar; das Kriterium zu macOS prüft die E2E-Matrix der CI (`electron-e2e.yml`), nicht der lokale Lauf unter Windows. Bremse der Ausgabe nur, wenn die Messung sie verlangt; die Zielwerte entscheidet `terminal/21`. Neuladen beendet die Shell bis Ticket 48 (Fenster-Bereich).
- 2026-12-10, entschieden in der Triage: Shell-Kacheln stehen als eigener Block hinter allen Sessions, untereinander nach Erstellung (Entscheidung 12). Locale-Rückfall wie bei den Sessions, `LC_CTYPE=UTF-8` bzw. `C.UTF-8` (Entscheidung 13).
- 2026-12-10, Messung der Last (Windows 11, Fake-Shell im echten ConPTY-Helfer, DOM-Renderer, E2E `tests/e2e/fake/28-shell-oeffnen.e2e.mjs`, Ausgabe `MESSUNG42`):
  - 5 MB auf einmal (`flut`): fertig nach 0,56 s; längste Aufgabe im Fenster 0 ms; Ereignisschleife des Hauptprozesses höchstens 24 ms (p99 23 ms); 104 IPC-Nachrichten; Echo Median 3 ms.
  - Ausgabe ohne Ende (`endlos`, wie `yes`), Echo einer zweiten Shell alle 200 ms, Speicher alle 2 s. Ohne Flusskontrolle, 60 s: Echo Median 14 ms, p95 23 ms; Hauptprozess flach (RSS 136 → 138 MB, Heap 15–18 MB), Ereignisschleife höchstens 30 ms; das Fenster wuchs von 132 auf 335 MB (flach ab etwa 45 s); ^C zeigte sich erst nach 4,3 s (nach 15 s Flut 1,7 s). Der Rückstau lag also hinter dem Hauptprozess, in der Leitung zum Fenster und in xterm.
  - Darum Flusskontrolle wie VS Code (Research Nr. 5): Das Fenster bestätigt gezeichnete Zeichen (`shell.ack`, in Stücken von 5 000), der Hauptprozess hält die PTY über 100 000 unbestätigten Zeichen an und liest unter 5 000 weiter (`src/shared/terminal/output-flow.ts`, `pause`/`resume` im PTY-Port, in beiden Adaptern und im Helfer). Sessions unverändert. Gebündelt war die Ausgabe schon (Bündler der Adapter, 104 bzw. ~110–195 Nachrichten je s).
  - Mit Flusskontrolle, 60 s: ^C nach 0,14 s; Fenster 135 → 250 MB, flach ab etwa 15 s; Hauptprozess flach (RSS 131–144 MB); Echo Median 13 ms, p95 36 ms, höchstens 69 ms; Ereignisschleife höchstens 78 ms (p99 36 ms); 112 Datennachrichten je s. Neu: viele kurze lange Aufgaben im Fenster (163 über 50 ms, längste 70 ms), weil xterm jetzt laufend zeichnet, statt hinterherzuhängen.
  - Die E2E prüft lose Grenzen: Echo p95 < 1 s, keine Aufgabe > 1 s, Ereignisschleife < 500 ms, Hauptprozess + < 300 MB, Fenster + < 300 MB, ^C < 2 s. Länger messen: `MINIMAP_E2E_SHELL_SECONDS=60`. Zielwerte bleiben bei `terminal/21`.
- 2026-12-10, Nachbesserung nach dem Review (Flusskontrolle und Wahl der Shell):
  - Beenden einer angehaltenen PTY unter Windows: Der Helfer liest erst weiter und ruft `kill` der PTY nach der nächsten Ausgabe, höchstens nach 250 ms (`DRAIN_LIMIT_MS` in `win32/host.ts`); nach dem verlangten Ende hält nichts mehr an (Helfer, Handle, Fake-PTY). Gegenprobe mit node-pty 1.2.0-beta.19 und dem mitgelieferten ConPTY 1.25 unter Node (Skript, nicht im Repo): `kill` kehrte in jedem Fall nach 1–2 ms zurück, aber ein angehaltenes Terminal meldete sein Ende nie (10 s); weiterlesen und dann `kill` endete nach 65–85 ms. Hängen des Helfers selbst ließ sich hier nicht nachstellen; die Schleife der Konformität bildet es nach.
  - Verborgenes Fenster: bestätigt beim Empfang, solange xterm höchstens 5 Mio. Zeichen im Rückstand hat; darüber wieder nach dem Zeichnen, damit der Speicher begrenzt bleibt (xterm verwirft ab 50 MB). `backgroundThrottling` bleibt an.
  - Öffnet das Fenster eine laufende Shell erneut, beginnt die Flusskontrolle neu (`shell-reopened`).
  - Ordner für pwsh zählen nur absolut mit Laufwerk; UNC-Pfade gelten als fremd (Lesart von „absolute drive or UNC-free“).
- 2026-12-10, Integration mit PR 20: Der E2E-Fall heißt jetzt `28-shell-oeffnen.e2e.mjs` (PR 20 vergab 23 an `23-app-schema.e2e.mjs`).
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Offen: das Kriterium zu macOS und 20 Kacheln (WebGL-Grenze). Der E2E-Fall steht in `05-raster-und-terminal.e2e.mjs` (zwanzig Kacheln, darunter Shells), prüft die Grenze aber nur unter macOS; das läuft nur in der CI-Matrix (`electron-e2e.yml`, macos-15), hier nicht. Die Last ist nur unter Windows mit der Fake-Shell gemessen.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.
