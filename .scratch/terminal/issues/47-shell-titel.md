---
stage: verify
---

# 47: Shell: Titel aus der Titel-Sequenz

**What to build:** Setzt die Shell oder ein Programm darin einen Titel (OSC 0/2), zeigt die Kachel ihn; sonst heißt sie „Terminal“ plus Ordnername. Darunter steht klein der Startordner.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidungen 11 und 19.

## Abnahmekriterien

- [x] Ohne Titel-Sequenz: „Terminal · <Ordnername>“ / „Terminal · <folder name>“.
- [x] Ein Titel, der nur der Pfad einer `.exe` ist, gilt als leer (Windows, Test).
- [x] Mit OSC 0 oder OSC 2: Der gesetzte Titel ersetzt ihn, in Kachel und in der Gruppe „Terminals“ (sobald 45 da ist); ein leerer Titel fällt auf den Standard zurück.
- [x] Der Startordner steht relativ zur Umgebung unter dem Titel.
- [x] Gleiche Titel bekommen ab der zweiten Shell eine Nummer („Terminal · src (2)“); die Nummer bleibt, solange die Shell den Titel trägt, eine neue nimmt die kleinste freie (Entscheidung 19, Test).
- [x] Sehr lange oder schnell wechselnde Titel lassen die Kachel nicht springen (gekürzt, höchstens ein Wechsel je Bild).
- [x] Test für die Wahl des Titels.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
- 2026-12-10, Triage: Gebaut auf dem Stand von 42 (`b42bbdc9`) zusammen mit 45 und 46. Geprüft unter Windows 11 mit node-pty und ConPTY: `powershell.exe` 5.1 setzt beim Start OSC 0 mit dem vollen Pfad (`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`) und ändert ihn bei `cd` nicht; `cmd.exe` ebenso. `pwsh` ist auf dem Rechner nicht installiert, also ungeprüft. Darum gilt jeder Titel als leer, der nur ein absoluter Windows-Pfad auf `.exe` ist (Groß- und Kleinschreibung egal), nicht nur der Pfad der gestarteten Shell.
- 2026-12-10, Triage: Die Nummer (Entscheidung 19) hängt an einem sprachneutralen Schlüssel für das, was der Titel zeigt: den gesetzten Titel oder den gezeigten Ordnernamen (der letzte Teil des Ordners aus „Terminal hier öffnen“, in der Wurzel der Name der Umgebung). So zählen `src` und `lib/src` als gleich, eine Shell bekommt vor der Antwort des Hauptprozesses keine zweite Nummer, und ein Wechsel der Sprache nummeriert nicht neu. Ändert eine Shell ihren Titel, gibt sie ihre Nummer frei. Titel werden von Steuerzeichen befreit, auf 200 Zeichen gekürzt und höchstens einmal je Bild übernommen. Unter dem Titel steht der Startordner als „<Umgebung>/<Ordner>“ wie im Clickdummy.
- 2026-12-10, Politur der Shell: Die Nummer übersteht jetzt das Neuladen des Fensters. Die Oberfläche meldet jede neue Nummer einer Shell mit `shell.numbered {shellId, number}` (`src/shared/contract/shell.ts`); der Hauptprozess hält sie bei der Shell (`shellInfo.number` in `src/main/terminal/terminals.ts`) und gibt sie mit `shell.kept` als `number` zurück, dazu den letzten Titel aus dem Puffer (`title`). Ohne den Titel stünde eine Shell mit eigenem Titel bis zur Ankunft ihres Puffers unter dem Ordner-Schlüssel und verlöre die Nummer. `restore()` in `src/renderer/src/stores/shells.ts` setzt beides; `seedNumbers` (`shell-title.ts`) gibt die alte Nummer nicht, wenn eine Shell dieser Seite sie für denselben Titel schon trägt. Tests: drei gleiche Shells, die erste geschlossen, nach dem Neuladen (2) und (3), mit und ohne Titel (`tests/unit/renderer/src/stores/shells.test.ts`).
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Alle Kriterien erfüllt. Ein OSC-Titel in der Gruppe „Terminals“ ist nur über die gemeinsame Quelle (`shells.titleOf`) gesichert, nicht eigens getestet.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.
