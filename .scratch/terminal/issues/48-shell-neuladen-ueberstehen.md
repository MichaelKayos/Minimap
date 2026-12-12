---
stage: verify
---

# 48: Shell übersteht das Neuladen des Fensters

**What to build:** Lädt das Fenster neu, laufen seine Shells weiter: Der Hauptprozess hält sie und einen Puffer der letzten Ausgabe, der Renderer verbindet sich danach wieder und zeigt Kachel, Feld und Ausgabe wie zuvor.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 3. Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 6, Nr. 14 (VS Code: wiederverbinden mit Frist, Serialize-Addon).

## Abnahmekriterien

- [x] Nach dem Neuladen des Fensters stehen alle Shells wieder da, mit Titel, Zustand, Ordner und der letzten Ausgabe (Puffer im Hauptprozess: der letzte Bildschirm plus 1000 Zeilen je Shell, höchstens rund 1 MiB je Shell).
- [x] Ein Programm, das in der Shell läuft (`npm run dev`), läuft durch das Neuladen weiter; seine Ausgabe während des Neuladens geht nicht verloren, soweit der Puffer reicht.
- [x] Verbindet sich der Renderer nicht binnen 60 s wieder, endet die Shell wie beim Schließen des Fensters (Entscheidung 15).
- [x] Ein Neustart der App beendet die Shells weiterhin; es gibt kein Fortsetzen.
- [x] Felder und Anordnung zeigen die Shells nach dem Neuladen wie vorher.
- [x] Tests mit Fake-PTY für Wiederverbinden und Frist; E2E für Neuladen mit laufender Shell.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-10, entschieden: Puffer letzter Bildschirm plus 1000 Zeilen, höchstens rund 1 MiB je Shell. Dieses Ticket kommt vor der Freigabe der Shell; bis dahin gibt es keine Übergangs-Rückfrage beim Neuladen (Plan, Entscheidung 9).
- 2026-12-10, Triage: Alle Kriterien sind auf `b42bbdc9` (42) baubar. Neuladen erkennt der Fenster-Bereich an `did-navigate` auf einem noch lebenden Bereich (`WindowScope.reloading`); Schließen und Absturz beenden die Shells wie bisher. Nach einem Absturz mit anschließendem Neuladen ist der Bereich schon zu Ende: Die Shells sind dann beendet (wie bei Schließen), nur das gewollte Neuladen hält sie.
- 2026-12-10, Triage: Puffer roh im Hauptprozess (`src/main/terminal/shell-replay.ts`), kein Serialize-Zusatz: Der bräuchte `@xterm/headless` und `@xterm/addon-serialize` im Hauptprozess und je Shell ein zweites Terminal. Höchstens 512 Ki Zeichen (rund 1 MiB in UTF-16) und höchstens 1000 Zeilen plus die Zeilen des Bildschirms; geschnitten wird an einem Zeilenanfang, xterm.js (`scrollback` 1000) macht daraus den letzten Bildschirm plus 1000 Zeilen. Der letzte Titel (OSC 0/2) steht vorn noch einmal (für 47). Grenze: Fällt eine Betriebsart vorn ab (etwa der zweite Bildschirm eines Vollbild-Programms wie `vim`), fehlt sie beim Wiederherstellen.
- 2026-12-10, Triage: Ohne Fenster liest die PTY weiter, die Flusskontrolle beginnt von vorn (`reset`), Ausgabe über die Grenze verdrängt die älteste: Ein Dev-Server bleibt nie hängen. Die neue Seite bekommt den Puffer über `shell.data` und bestätigt ihn wie jede Ausgabe.
- 2026-12-10, Triage: Wiederverbinden ohne neuen Weg im Terminal: Die neue Seite holt die Liste (`shell.kept`: Nummer, Shell, Ordner, beendet), ihre Terminals rufen `shell.open` mit derselben Nummer wie nach jedem Laden; der Hauptprozess öffnet dann die laufende Shell wieder (Größe, Puffer) statt einer neuen. Neue Nummern zählen nach den alten weiter (Format `1`, `2` bleibt). Endet eine Shell ohne Fenster von selbst, kommt ihr Ende nach dem Puffer; mit Code 0 fällt sie weg (Entscheidung 10). Eine mit Code ungleich 0 beendete Shell bleibt im Hauptprozess, bis das Fenster sie vergisst (`shell.forget`, für das „Schließen“ aus 43) oder schließt.
- 2026-12-10, Triage: Felder: Die gemerkte Anordnung (`layouts.json`) merkt jetzt auch Felder mit Shells (Nummer); beim Laden bleibt ein solches Feld nur, wenn das Fenster die Shell noch hat, nach einem Neustart fällt es weg. Die Anordnung kommt nach dem Neuladen wie bisher für Sessions hinter dem Raster zurück („Anordnung öffnen“), nicht vorn; das ist das Verhalten von heute und bleibt.
- 2026-12-10, Triage: Die E2E-Fälle verwenden das Fenster der Umgebung über ein Neuladen weiter. Ein Fenster mit Shells wird jetzt nicht weiterverwendet (`tests/e2e/fake/support/nordlicht.mjs`), sonst stünden die Shells eines Falls im nächsten.
- 2026-12-10, Triage: Als Wiederverbinden gilt `shell.open` der neuen Seite, nicht schon `shell.kept`: Jede Shell der Liste hat ihr Terminal in der Ablage von `EnvironmentView.vue` (ohne Bedingung), das sie gleich nach dem Laden der Schrift öffnet. Bis dahin läuft die Frist weiter.
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Alle Kriterien erfüllt. Ein echter Neustart der App ist nicht als Test im Hauptprozess nachgestellt; dass nichts fortgesetzt wird, folgt daraus, dass Shells nur im Speicher des Hauptprozesses liegen (Anordnung: `layout-memory.test.ts`).
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.

- 2026-12-11, technisches Grilling: Die bestehende Reload-Zusage ist Abnahmereferenz für [terminal/65](65-replay-und-live-ausgabe-ordnen.md) und [app-rahmen/55](../../app-rahmen/issues/55-letzte-gueltige-anordnung-bei-io-fehlern-erhalten.md). Nach den Änderungen den rechtzeitigen Reload und den Fristablauf getrennt prüfen. Bestehende Puffergrenzen und Kaltstart-Semantik gelten weiter.

- 2026-12-11, Integration: Timergrenzen bei 59 und 61 s, Replay vor Live-Ausgabe bzw. Exit, Scope-Wechsel und der Reload unter angehaltener Shell-Ausgabe wurden geprüft. Im Windows-x64-Paket blieben Shell-ID, PID und Startzeit beim rechtzeitigen Reload gleich (Messdetails in terminal/57).

- 2026-12-11, Wiederholung im unveränderten Windows-x64-Paket von `4b0781fb`: Nach Reload war Shell-ID 1 innerhalb von 1,883 s wieder sichtbar. Elternprozess 34192 und abgekoppeltes Kind 48012 hatten vor und nach dem Reload dieselben PIDs und Startzeiten. Messprotokoll in [terminal/57](57-prozessbaum-von-hand-pruefen.md).
