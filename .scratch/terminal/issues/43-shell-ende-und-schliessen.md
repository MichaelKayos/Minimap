---
stage: verify
---

# 43: Shell: Ende nach `exit` und Schließen der Kachel

**What to build:** Endet die Shell mit Code 0, verschwindet ihre Kachel; mit einem anderen Code bleibt sie mit *beendet (Code n)*, „Schließen“ und „Neu öffnen“ stehen. Wer eine offene Shell-Kachel schließt, wird gefragt, und danach lebt kein Prozess aus ihr mehr.

**Type:** task

**Blocked by:** 25, 42, 49, app-rahmen/38, app-rahmen/41

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidungen 3, 8, 10, 15, 21.

## Abnahmekriterien

- [x] `exit` mit Code 0 entfernt die Kachel.
- [x] Ein anderer Code lässt die Kachel mit „beendet (Code n)“ stehen, ein Signal mit „beendet (Signal n)“; die letzte Ausgabe bleibt lesbar.
- [x] Endet die Shell nicht von selbst, zeigt sie stattdessen „von Minimap beendet“, „Verbindung verloren“ oder „Start gescheitert“, ohne Code (Entscheidung 8, Test je Fall).
- [ ] „Schließen“ entfernt eine beendete Kachel, „Neu öffnen“ startet im selben Ordner eine neue Shell an derselben Stelle.
- [x] Schließen einer *offenen* Shell fragt nur, wenn in ihr gerade ein Programm läuft (Ticket 49): „„npm run dev“ läuft noch. Schließen?“; ohne Zustimmung bleibt sie. Eine Shell ohne laufendes Programm schließt ohne Rückfrage.
- [ ] Nach dem Schließen lebt kein Prozess aus der Shell mehr, auch kein Kind wie `npm run dev` und kein Hintergrund-Job: Windows über ein Job-Objekt je Shell, Unix SIGHUP an die Shell, dann SIGKILL an alle Prozesse ihrer Sitzung (Entscheidung 15; Test mit Fake-PTY; von Hand auf Windows und macOS geprüft, im Ticket vermerkt). Solange das Job-Objekt fehlt, steht im Ticket, was unter Windows überleben kann.
- [ ] Unter Unix wartet die App beim Beenden bis 3 s auf das Ende der Shells.
- [x] ✕ in der Kopfzeile einer Shell und `Strg+Umschalt+W` / `⌘⇧W` schließen die Shell wie die Kachel (Rückfrage, solange offen) und damit ihr Feld, auch ohne Teilung; bei Sessions und leeren Feldern bleibt es „Feld schließen“ (Entscheidung 21).
- [x] Endet die Shell mit Code 0, verschwindet auch ihr Feld; mit anderem Code zeigt die Kopfzeile „beendet (Code n)“ und vorn „Neu öffnen“.
- [x] Texte auf Deutsch und Englisch.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
- 2026-12-10: Job-Objekt unter Windows aus einem eigenen kleinen N-API-Addon im PTY-Helfer (Prebuild nur für win-x64), kein Patch an node-pty (Plan, Entscheidung 15).
- 2026-12-10, Triage: Alle Kriterien sind auf `f82c67d2` (Integration von 42, 25, 45 bis 49 und 56, vormals 50) baubar. Der Zustand kommt aus dem Ende, das der Port meldet (`PtyExit`), als reine Funktion `shellEndOf` in `src/renderer/src/terminal/shell-facts.ts`, in dieser Reihenfolge: `host-lost` → „Verbindung verloren“; `open-failed`, `start-timeout`, eine Absage beim Öffnen (`no-folder`, `no-environment`) und ein gescheitertes `shell.open` → „Start gescheitert“; `killed` → „von Minimap beendet“ (vor dem Signal: Ein Ende nach SIGHUP durch die App heißt nicht „Signal 1“); ein Ende vor der ersten Ausgabe mit Code ungleich 0 → „Start gescheitert“ (dieselbe Regel wie der Hinweis im Terminal, `terminalNotice`); dann Signal, dann Code. Code 0 (gezählt wie im Hauptprozess, `exitCodeOfPty`) entfernt Kachel und Feld.
- 2026-12-10, Triage: „von Minimap beendet“ erreicht heute kein lebendes Fenster: Eine Shell, die die App beendet (Schließen, Fenster zu, Frist nach dem Neuladen, Beenden der App), meldet ihr Ende niemandem (`finishShell` in `terminal-lifecycle.ts`). Das Wort steht trotzdem in der Zuordnung, mit Test, für jedes künftige Ende mit `killed`.
- 2026-12-10, Triage: Schließen ist ein eigenes Ereignis `shell-close` im Lebenszyklus (Nachricht `shell.close`): Eine offene Shell endet wie beim Schließen des Fensters (`hangup`, nach 3 s `force`), eine beendete fällt heraus wie mit `shell.forget`. So bleibt auch eine Shell, die gerade vor dem Schließen von selbst endete, nach dem Neuladen nicht stehen. Die Kachel geht sofort, ohne auf das Ende zu warten.
- 2026-12-10, Triage: Dass danach kein Prozess lebt, trägt terminal/25 (ADR 0018, Zusage am PTY-Port: spätestens 1 s nach dem ersten Beenden durch die App; Tests `fixtures/pty/conformance-cases.json` mit `needs: processes`, `tests/unit/main/adapters/node-pty/unix.test.ts`, `session-groups.test.ts`, `win32/host.test.ts`, `job-object.test.ts`, `job-object.pty.test.ts`). Hier geprüft wird nur, dass Schließen dieses Beenden auslöst (Fake-PTY). Was überleben kann (ADR 0018, „Ausgenommen“): unter Unix, wer die Sitzung verlässt (`setsid`, Doppel-Fork); unter Windows, wer mit `CREATE_BREAKAWAY_FROM_JOB` startet, was die Shell in ihren ersten rund 250 ms startet (bevor die Beta von node-pty die PID nennt), und alles, wenn das Addon fehlt oder nicht lädt (`main.log` nennt es). Die Prüfung von Hand auf Windows und macOS ist `terminal/57`; hier nicht von Hand geprüft.
- 2026-12-10, Triage: Beenden unter Unix wartet seit terminal/25 auf die Terminals (`waitsForExitsOnQuit`), aber bis 5 s (`QUIT_WAIT_MS` in `compose.ts`, gilt auch für Windows), nicht bis 3 s wie im Plan. Nicht geändert, an den Orchestrator gemeldet.
- 2026-12-10, Triage: Die Rückfrage hat nur den Titel, keinen erklärenden Satz (Entscheidung 20), Knöpfe „Terminal schließen“ und „Abbrechen“, vorgewählt „Abbrechen“ wie im Clickdummy. Den Namen nimmt sie, wie terminal/49 ihn liefert (unter Windows nur der Dateiname, etwa „node.exe“). Ohne Namen (nicht feststellbar, oder kein Name bekannt): „Ein Programm läuft noch. Schließen?“.
- 2026-12-10, Triage: Die Kachel bekommt wie im Clickdummy ein ✕ „Terminal schließen“ und, wenn beendet, unten „Schließen“ und „Neu öffnen“. Im Feld steht das ✕ einer Shell immer, auch ohne Teilung, und heißt „Terminal schließen“. Der Eintrag „Feld schließen“ im ⋯-Menü bleibt, was er ist: Er schließt nur das Feld (bei Teilung), die Shell bleibt als Kachel; Entscheidung 21 nennt nur ✕ und das Kürzel.
- 2026-12-10, Triage: „Neu öffnen“ vergibt eine neue Nummer und vergisst die alte im Hauptprozess; die neue Shell steht an derselben Stelle im Raster und im selben Feld (auch in der Anordnung hinter dem Raster) und startet im selben Ordner (`startIn` aus „Terminal hier öffnen“, sonst die Wurzel).
- 2026-12-10, Politur der Shell: Auf der Kachel einer beendeten Shell taten ✕ und „Schließen“ dasselbe. Es bleibt ✕ neben dem Titel („Terminal schließen“, offen wie beendet) und „Neu öffnen“ unten rechts; der Text `shellClose.closeEnded` entfällt.
- 2026-12-10, Politur der Shell: `QUIT_WAIT_MS` (5 s, `src/main/app/compose.ts`) bleibt. Es stammt aus architecture/89, älter als die Shell, und begrenzt das Warten auf alle Terminals beim Beenden (`pendingTerminalExits` in `terminals.ts`: `attach` der Sessions, Start-Terminals und Shells), nicht nur auf Shells. Die „bis 3 s“ in Entscheidung 15 des Plans meinen die Shells; sie zu einer eigenen Frist zu machen, hieße eine zweite Wartezeit nur für Shells. Offen für den Nutzer: Plan auf 5 s angleichen oder eine eigene Frist für Shells.
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Offen:
  - „Schließen“ entfernt eine beendete Kachel: Das Verhalten steht (✕ „Terminal schließen“ entfernt sie, „Neu öffnen“ an derselben Stelle, E2E 26), aber einen eigenen Knopf „Schließen“ gibt es seit der Politur nicht mehr. Ob das so gilt, entscheidet die Prüfung.
  - Kein Prozess überlebt: Hier geprüft ist nur, dass Schließen das Beenden auslöst (Fake-PTY, `terminals.test.ts`), den Baum tragen die Tests von terminal/25. Die Prüfung von Hand unter Windows und macOS ist `terminal/57`; ohne Addon im Paket (CI-Bau: `terminal/58`) endet unter Windows nur, was an der Konsole hängt.
  - „bis 3 s“ beim Beenden unter Unix: Unix wartet jetzt, aber bis 5 s (`QUIT_WAIT_MS` in `src/main/app/compose.ts`, für alle Terminals). Entscheidung des Nutzers steht aus (Plan auf 5 s angleichen oder eigene Frist für Shells).
  - ⌘⇧W unter macOS nicht ausgeführt, nur über den gemeinsamen Befehl getestet.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.
